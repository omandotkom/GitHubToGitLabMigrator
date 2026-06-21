import { Router, Request, Response } from 'express';
import { loadConfig, updateConfig, isConfigured } from '../config';

const router = Router();

router.get('/status', (_req: Request, res: Response) => {
  try {
    const config = loadConfig();
    return res.json({
      configured: isConfigured(),
      repos: config.repos,
      settings: config.settings,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.get('/status/:owner/:repo', (req: Request, res: Response) => {
  try {
    const owner = req.params.owner as string;
    const repo = req.params.repo as string;
    const config = loadConfig();
    const found = config.repos.find(
      (r) => r.githubOwner === owner && r.githubRepo === repo
    );

    if (!found) {
      return res.status(404).json({ error: 'Repository not found in config' });
    }

    return res.json(found);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/config', (req: Request, res: Response) => {
  try {
    const { github, gitlab, settings } = req.body;
    const updated = updateConfig({
      ...(github && { github }),
      ...(gitlab && { gitlab }),
      ...(settings && { settings }),
    });

    return res.json({ message: 'Config updated', configured: isConfigured() });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
