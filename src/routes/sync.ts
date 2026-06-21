import { Router, Request, Response } from 'express';
import { loadConfig, isConfigured } from '../config';
import { MirrorEngine } from '../services/mirror';

const router = Router();

router.post('/sync/:owner/:repo', async (req: Request, res: Response) => {
  try {
    if (!isConfigured()) {
      return res.status(400).json({ error: 'Not configured. Please set GitHub and GitLab tokens.' });
    }

    const owner = req.params.owner as string;
    const repo = req.params.repo as string;
    const config = loadConfig();
    const engine = new MirrorEngine(config);
    const result = await engine.syncRepo(owner, repo);

    return res.json(result);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/sync-all', async (_req: Request, res: Response) => {
  try {
    if (!isConfigured()) {
      return res.status(400).json({ error: 'Not configured. Please set GitHub and GitLab tokens.' });
    }

    const config = loadConfig();
    const engine = new MirrorEngine(config);
    const results = await engine.syncAll();

    return res.json(results);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/discover', async (_req: Request, res: Response) => {
  try {
    if (!isConfigured()) {
      return res.status(400).json({ error: 'Not configured. Please set GitHub and GitLab tokens.' });
    }

    const config = loadConfig();
    const engine = new MirrorEngine(config);
    const discovered = await engine.discoverRepos();

    return res.json({
      message: `Discovered ${discovered.length} repositories`,
      repos: discovered,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
