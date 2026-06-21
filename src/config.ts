import * as fs from 'fs';
import * as path from 'path';
import { AppConfig, RepoConfig } from './types';

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');

const defaultConfig: AppConfig = {
  github: {
    token: '',
    username: '',
  },
  gitlab: {
    token: '',
    url: 'https://gitlab.com',
    namespace: '',
  },
  repos: [],
  settings: {
    visibility: 'private',
  },
};

export function loadConfig(): AppConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      return { ...defaultConfig, ...parsed };
    }
  } catch (err) {
    console.error('Failed to load config, using defaults:', err);
  }
  return { ...defaultConfig };
}

export function saveConfig(config: AppConfig): void {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
}

export function updateConfig(partial: Partial<AppConfig>): AppConfig {
  const config = loadConfig();
  const merged = {
    ...config,
    ...partial,
    github: { ...config.github, ...partial.github },
    gitlab: { ...config.gitlab, ...partial.gitlab },
    settings: { ...config.settings, ...partial.settings },
  };
  saveConfig(merged);
  return merged;
}

export function addRepoToConfig(repo: RepoConfig): AppConfig {
  const config = loadConfig();
  const existing = config.repos.find(
    (r) => r.githubOwner === repo.githubOwner && r.githubRepo === repo.githubRepo
  );
  if (!existing) {
    config.repos.push(repo);
  }
  saveConfig(config);
  return config;
}

export function updateRepoInConfig(
  owner: string,
  repoName: string,
  partial: Partial<RepoConfig>
): AppConfig {
  const config = loadConfig();
  const idx = config.repos.findIndex(
    (r) => r.githubOwner === owner && r.githubRepo === repoName
  );
  if (idx !== -1) {
    config.repos[idx] = { ...config.repos[idx], ...partial };
  }
  saveConfig(config);
  return config;
}

export function getRepoFromConfig(owner: string, repoName: string): RepoConfig | undefined {
  const config = loadConfig();
  return config.repos.find(
    (r) => r.githubOwner === owner && r.githubRepo === repoName
  );
}

export function isConfigured(): boolean {
  const config = loadConfig();
  return !!(config.github.token && config.github.username && config.gitlab.token && config.gitlab.namespace);
}
