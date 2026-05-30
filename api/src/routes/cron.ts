import { Router, Request, Response } from 'express';
import { resetFreeCredits } from '../cron/resetCredits';

const router = Router();

// GET /api/cron/reset-credits
// Vercel Cron এই route-কে রোজ midnight-এ call করবে
router.get('/reset-credits', async (req: Request, res: Response) => {
  // Security: only allow internal cron calls
  const secret = req.headers['x-cron-secret'];
  if (secret !== process.env.CRON_SECRET && process.env.NODE_ENV === 'production') {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const result = await resetFreeCredits();
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
