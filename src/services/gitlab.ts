import axios, { AxiosInstance } from 'axios';
import { GitLabProject } from '../types';

export class GitLabService {
  private client: AxiosInstance;
  private baseUrl: string;

  constructor(token: string, gitlabUrl: string) {
    this.baseUrl = gitlabUrl;
    this.client = axios.create({
      baseURL: `${gitlabUrl}/api/v4`,
      headers: {
        'PRIVATE-TOKEN': token,
      },
    });
  }

  async listProjects(page = 1, perPage = 100): Promise<GitLabProject[]> {
    const allProjects: GitLabProject[] = [];
    let currentPage = page;

    while (true) {
      const response = await this.client.get<GitLabProject[]>('/projects', {
        params: {
          membership: true,
          owned: true,
          simple: true,
          per_page: perPage,
          page: currentPage,
        },
      });

      allProjects.push(...response.data);

      const linkHeader = response.headers['link'] as string | undefined;
      if (linkHeader && linkHeader.includes('rel="next"')) {
        currentPage++;
      } else {
        break;
      }
    }

    return allProjects;
  }

  async findProjectByName(name: string): Promise<GitLabProject | null> {
    const response = await this.client.get<GitLabProject[]>('/projects', {
      params: {
        search: name,
        membership: true,
        owned: true,
        simple: true,
        per_page: 20,
      },
    });

    const found = response.data.find(
      (p) => p.name === name || p.path === name
    );
    return found || null;
  }

  async createProject(
    name: string,
    visibility: 'private' | 'public' | 'internal' = 'private',
    namespaceId?: number
  ): Promise<GitLabProject> {
    const params: Record<string, any> = {
      name,
      visibility,
      initialize_with_readme: false,
    };

    if (namespaceId) {
      params.namespace_id = namespaceId;
    }

    const response = await this.client.post<GitLabProject>('/projects', params);
    return response.data;
  }

  async getProjectById(id: number): Promise<GitLabProject> {
    const response = await this.client.get<GitLabProject>(`/projects/${id}`);
    return response.data;
  }

  async getNamespaceId(namespace: string): Promise<number | null> {
    try {
      const response = await this.client.get('/namespaces', {
        params: { search: namespace },
      });
      const found = response.data.find(
        (n: any) => n.full_path === namespace || n.path === namespace
      );
      return found ? found.id : null;
    } catch {
      return null;
    }
  }
}
