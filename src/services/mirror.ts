import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import { AppConfig, RepoConfig, SyncResult } from '../types';
import { GitHubService } from './github';
import { GitLabService } from './gitlab';
import { loadConfig, updateRepoInConfig, addRepoToConfig } from '../config';

const execFileAsync = promisify(execFile);

const TEMP_DIR = path.join(__dirname, '..', '..', 'temp');

export class MirrorEngine {
  private github: GitHubService;
  private gitlab: GitLabService;
  private config: AppConfig;

  constructor(config: AppConfig) {
    this.config = config;
    this.github = new GitHubService(config.github.token);
    this.gitlab = new GitLabService(config.gitlab.token, config.gitlab.url);
  }

  private async cleanup(repoDir: string): Promise<void> {
    try {
      await fs.rm(repoDir, { recursive: true, force: true });
    } catch (err) {
      console.warn(`Cleanup failed for ${repoDir}:`, err);
    }
  }

  private async gitCommand(args: string[], env?: Record<string, string>): Promise<{ stdout: string; stderr: string }> {
    try {
      const result = await execFileAsync('git', args, {
        timeout: 300000,
        maxBuffer: 10 * 1024 * 1024,
        env: { ...process.env, ...env },
      });
      return { stdout: result.stdout, stderr: result.stderr };
    } catch (error: any) {
      throw new Error(`Git command failed: git ${args.join(' ')}\n${error.stderr || error.message}`);
    }
  }

  async discoverRepos(): Promise<RepoConfig[]> {
    const repos = await this.github.listRepos();
    const discovered: RepoConfig[] = [];

    for (const repo of repos) {
      const [owner, repoName] = repo.full_name.split('/');
      const branches = await this.github.getBranches(owner, repoName);
      const defaultBranch = repo.default_branch || 'main';

      let lastCommit: string | null = null;
      try {
        lastCommit = await this.github.getLatestCommitSha(owner, repoName, defaultBranch);
      } catch {
        // repo might be empty
      }

      const repoConfig: RepoConfig = {
        githubOwner: owner,
        githubRepo: repoName,
        gitlabProjectId: null,
        gitlabPath: null,
        branches: branches.length,
        lastGitHubCommit: lastCommit,
        lastSyncTime: null,
        status: 'pending',
        errorMessage: null,
      };

      addRepoToConfig(repoConfig);
      discovered.push(repoConfig);
    }

    return discovered;
  }

  async checkForUpdates(owner: string, repoName: string): Promise<{ hasUpdates: boolean; latestCommit: string | null }> {
    const repo = getRepoFromConfigLocal(owner, repoName, this.config);
    if (!repo) {
      return { hasUpdates: true, latestCommit: null };
    }

    const repoInfo = await this.github.getRepoInfo(owner, repoName);
    const defaultBranch = repoInfo.default_branch || 'main';

    let latestCommit: string | null = null;
    try {
      latestCommit = await this.github.getLatestCommitSha(owner, repoName, defaultBranch);
    } catch {
      // empty repo
    }

    const hasUpdates = !repo.lastGitHubCommit || repo.lastGitHubCommit !== latestCommit;
    return { hasUpdates, latestCommit };
  }

  async syncRepo(owner: string, repoName: string): Promise<SyncResult> {
    const fullRepo = `${owner}/${repoName}`;
    const tempDir = path.join(TEMP_DIR, `${owner}__${repoName}`);

    try {
      // Step 1: Check for updates
      const { hasUpdates, latestCommit } = await this.checkForUpdates(owner, repoName);
      if (!hasUpdates) {
        updateRepoInConfig(owner, repoName, { status: 'up-to-date' });
        return { repo: fullRepo, status: 'up-to-date', message: 'Already up-to-date' };
      }

      // Mark as syncing
      updateRepoInConfig(owner, repoName, { status: 'syncing', errorMessage: null });

      // Step 2: Get branch count
      const branches = await this.github.getBranches(owner, repoName);

      // Step 3: Ensure GitLab project exists
      let gitlabProject = await this.gitlab.findProjectByName(repoName);
      if (!gitlabProject) {
        gitlabProject = await this.gitlab.createProject(
          repoName,
          this.config.settings.visibility
        );
      }

      // Step 4: Bare clone from GitHub
      await fs.mkdir(TEMP_DIR, { recursive: true });
      const githubUrl = `https://x-access-token:${this.config.github.token}@github.com/${owner}/${repoName}.git`;

      await this.gitCommand(['clone', '--mirror', githubUrl, tempDir]);

      // Step 5: Set GitLab as push target
      const gitlabHost = new URL(this.config.gitlab.url).host;
      const gitlabUrl = `https://oauth2:${this.config.gitlab.token}@${gitlabHost}/${gitlabProject.path_with_namespace}.git`;
      await this.gitCommand(['-C', tempDir, 'remote', 'set-url', '--push', 'origin', gitlabUrl]);

      // Step 6: Push mirror to GitLab
      await this.gitCommand(['-C', tempDir, 'push', '--mirror']);

      // Step 7: Cleanup
      await this.cleanup(tempDir);

      // Step 8: Update config
      const now = new Date().toISOString();
      updateRepoInConfig(owner, repoName, {
        gitlabProjectId: gitlabProject.id,
        gitlabPath: gitlabProject.path_with_namespace,
        branches: branches.length,
        lastGitHubCommit: latestCommit,
        lastSyncTime: now,
        status: 'synced',
        errorMessage: null,
      });

      return {
        repo: fullRepo,
        status: 'synced',
        message: `Synced ${branches.length} branches to ${gitlabProject.path_with_namespace}`,
        branches: branches.length,
        commit: latestCommit?.substring(0, 7) || undefined,
      };
    } catch (error: any) {
      await this.cleanup(tempDir);

      const errorMsg = error.message || 'Unknown error';
      updateRepoInConfig(owner, repoName, {
        status: 'error',
        errorMessage: errorMsg,
      });

      return {
        repo: fullRepo,
        status: 'error',
        message: errorMsg,
      };
    }
  }

  async syncAll(): Promise<SyncResult[]> {
    const results: SyncResult[] = [];
    const repos = [...this.config.repos];

    for (const repo of repos) {
      this.config = loadConfig();
      const result = await this.syncRepo(repo.githubOwner, repo.githubRepo);
      results.push(result);
    }

    return results;
  }
}

function getRepoFromConfigLocal(owner: string, repoName: string, config: AppConfig): RepoConfig | undefined {
  return config.repos.find(
    (r) => r.githubOwner === owner && r.githubRepo === repoName
  );
}
