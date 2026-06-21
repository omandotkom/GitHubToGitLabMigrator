export interface RepoConfig {
  githubOwner: string;
  githubRepo: string;
  gitlabProjectId: number | null;
  gitlabPath: string | null;
  branches: number;
  lastGitHubCommit: string | null;
  lastSyncTime: string | null;
  status: 'pending' | 'synced' | 'syncing' | 'error' | 'up-to-date';
  errorMessage: string | null;
}

export interface AppConfig {
  github: {
    token: string;
    username: string;
  };
  gitlab: {
    token: string;
    url: string;
    namespace: string;
  };
  repos: RepoConfig[];
  settings: {
    visibility: 'private' | 'public' | 'internal';
  };
}

export interface GitHubRepo {
  name: string;
  full_name: string;
  default_branch: string;
  clone_url: string;
  ssh_url: string;
  private: boolean;
  pushed_at: string;
  updated_at: string;
}

export interface GitHubBranch {
  name: string;
  commit: {
    sha: string;
  };
  protected: boolean;
}

export interface GitLabProject {
  id: number;
  name: string;
  path: string;
  path_with_namespace: string;
  http_url_to_repo: string;
  web_url: string;
  visibility: string;
}

export interface SyncResult {
  repo: string;
  status: 'synced' | 'up-to-date' | 'error';
  message?: string;
  branches?: number;
  commit?: string;
}
