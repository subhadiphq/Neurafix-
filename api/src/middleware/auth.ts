// NeuraFix — middleware/auth.ts
// Unified release: checkPlanLimits is now a simple credit check (no phase gating).

import { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export interface AuthRequest extends Request {
  user?: { id: string; email: string };
}

// ── requireAuth: validate JWT, attach user to request ──────────────────────
export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: missing token' });
    return;
  }

  const token = authHeader.replace('Bearer ', '');
  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    res.status(401).json({ error: 'Unauthorized: invalid token' });
    return;
  }

  req.user = { id: user.id, email: user.email ?? '' };
  next();
}

// ── checkPlanLimits: simple credit check — no phase gating in unified release ──
// All features available to all authenticated users based on credit balance only.
export async function checkPlanLimits(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('credits, plan')
    .eq('id', req.user.id)
    .single();

  if (!profile) {
    res.status(404).json({ error: 'Profile not found' });
    return;
  }

  // Minimum 1 credit required to call any agent endpoint
  if ((profile.credits ?? 0) < 1) {
    res.status(402).json({
      error: 'Insufficient credits',
      credits: profile.credits ?? 0,
      message: 'Top up your credits to continue building.',
    });
    return;
  }

  next();
}

// ── requireAdmin: restrict to admin users ──────────────────────────────────
export async function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) { res.status(401).json({ error: 'Unauthorized' }); return; }

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', req.user.id)
    .single();

  if (!profile?.is_admin) {
    res.status(403).json({ error: 'Forbidden: admin access required' });
    return;
  }
  next();
}
