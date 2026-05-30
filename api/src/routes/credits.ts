import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';

const router = Router();

// GET /api/credits/balance
router.get('/balance', requireAuth, async (req: AuthRequest, res: Response) => {
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('credits, total_credits_used, plan')
    .eq('id', req.user!.id)
    .single();

  res.json({ credits: profile?.credits || 0, total_used: profile?.total_credits_used || 0, plan: profile?.plan });
});

// GET /api/credits/history
router.get('/history', requireAuth, async (req: AuthRequest, res: Response) => {
  const { data: transactions } = await supabaseAdmin
    .from('credit_transactions')
    .select('*')
    .eq('user_id', req.user!.id)
    .order('created_at', { ascending: false })
    .limit(50);

  res.json({ transactions: transactions || [] });
});

// POST /api/credits/share-bonus — +10 credits for sharing
router.post('/share-bonus', requireAuth, async (req: AuthRequest, res: Response) => {
  const { project_id, platform } = req.body;

  // Check if already shared this project today
  const today = new Date().toISOString().split('T')[0];
  const { data: existing } = await supabaseAdmin
    .from('share_events')
    .select('id')
    .eq('user_id', req.user!.id)
    .eq('project_id', project_id)
    .gte('created_at', today)
    .single();

  if (existing) {
    return res.status(400).json({ error: 'Share bonus already claimed for this project today' });
  }

  // Log share event
  await supabaseAdmin.from('share_events').insert({
    user_id: req.user!.id,
    project_id,
    platform,
    bonus_credited: true,
    bonus_amount: 10,
  });

  // Add 10 credits
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('credits')
    .eq('id', req.user!.id)
    .single();

  const newCredits = (profile?.credits || 0) + 10;
  await supabaseAdmin
    .from('profiles')
    .update({ credits: newCredits, updated_at: new Date().toISOString() })
    .eq('id', req.user!.id);

  await supabaseAdmin.from('credit_transactions').insert({
    user_id: req.user!.id,
    transaction_type: 'share',
    amount: 10,
    balance_before: profile?.credits || 0,
    balance_after: newCredits,
    description: `Share bonus — shared on ${platform}`,
    project_id,
  });

  res.json({ success: true, credits_added: 10, new_balance: newCredits });
});

export default router;
