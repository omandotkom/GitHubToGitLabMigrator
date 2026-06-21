import { Router, Request, Response } from 'express';
import { loadConfig, isConfigured } from '../config';
import { GitHubService } from '../services/github';

const router = Router();

router.get('/repos', async (_req: Request, res: Response) => {
  try {
    if (!isConfigured()) {
      return res.status(400).json({ error: 'Not configured. Please set GitHub and GitLab tokens.' });
    }

    const config = loadConfig();
    const github = new GitHubService(config.github.token);
    const repos = await github.listRepos();

    return res.json(repos.map((r) => ({
      name: r.name,
      fullName: r.full_name,
      defaultBranch: r.default_branch,
      private: r.private,
      pushedAt: r.pushed_at,
    })));
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
