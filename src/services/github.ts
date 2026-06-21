import axios, { AxiosInstance } from 'axios';
import { GitHubRepo, GitHubBranch } from '../types';

export class GitHubService {
  private client: AxiosInstance;

  constructor(token: string) {
    this.client = axios.create({
      baseURL: 'https://api.github.com',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
  }

  async listRepos(page = 1, perPage = 100): Promise<GitHubRepo[]> {
    const allRepos: GitHubRepo[] = [];
    let currentPage = page;

    while (true) {
      const response = await this.client.get<GitHubRepo[]>('/user/repos', {
        params: {
          visibility: 'all',
          affiliation: 'owner',
          sort: 'full_name',
          per_page: perPage,
          page: currentPage,
        },
      });

      allRepos.push(...response.data);

      const linkHeader = response.headers['link'] as string | undefined;
      if (linkHeader && linkHeader.includes('rel="next"')) {
        currentPage++;
      } else {
        break;
      }
    }

    return allRepos;
  }

  async getBranches(owner: string, repo: string): Promise<GitHubBranch[]> {
    const allBranches: GitHubBranch[] = [];
    let page = 1;

    while (true) {
      const response = await this.client.get<GitHubBranch[]>(
        `/repos/${owner}/${repo}/branches`,
        {
          params: { per_page: 100, page },
        }
      );

      allBranches.push(...response.data);

      const linkHeader = response.headers['link'] as string | undefined;
      if (linkHeader && linkHeader.includes('rel="next"')) {
        page++;
      } else {
        break;
      }
    }

    return allBranches;
  }

  async getLatestCommitSha(owner: string, repo: string, branch: string): Promise<string> {
    const response = await this.client.get(
      `/repos/${owner}/${repo}/git/ref/heads/${branch}`
    );
    return response.data.object.sha;
  }

  async getRepoInfo(owner: string, repo: string): Promise<GitHubRepo> {
    const response = await this.client.get<GitHubRepo>(`/repos/${owner}/${repo}`);
    return response.data;
  }
}
