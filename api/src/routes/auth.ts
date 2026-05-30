import { Router, Request, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';

const router = Router();

// GET /api/auth/me — current user profile
router.get('/me', requireAuth, async (req: AuthRequest, res: Response) => {
  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', req.user!.id)
    .single();

  if (error) return res.status(404).json({ error: 'Profile not found' });
  res.json({ profile });
});

// POST /api/auth/referral — apply referral code
router.post('/referral', requireAuth, async (req: AuthRequest, res: Response) => {
  const { referral_code } = req.body;
  if (!referral_code) return res.status(400).json({ error: 'Referral code required' });

  // Find referrer
  const { data: referrer } = await supabaseAdmin
    .from('profiles')
    .select('id')
    .eq('referral_code', referral_code.toUpperCase())
    .single();

  if (!referrer) return res.status(404).json({ error: 'Invalid referral code' });
  if (referrer.id === req.user!.id) return res.status(400).json({ error: 'Cannot refer yourself' });

  // Check if already referred
  const { data: existing } = await supabaseAdmin
    .from('referrals')
    .select('id')
    .eq('referred_id', req.user!.id)
    .single();

  if (existing) return res.status(400).json({ error: 'Already applied a referral' });

  // Create referral + add bonus credits
  await supabaseAdmin.from('referrals').insert({
    referrer_id: referrer.id,
    referred_id: req.user!.id,
    bonus_credited: true,
  });

  // Add +50 credits to referrer
  await supabaseAdmin.rpc('deduct_credits', {
    p_user_id: referrer.id,
    p_amount: -50, // negative = add
    p_description: `Referral bonus for inviting new user`,
  });

  // Update referred user
  await supabaseAdmin
    .from('profiles')
    .update({ referred_by: referrer.id })
    .eq('id', req.user!.id);

  res.json({ success: true, message: 'Referral applied! Your friend got +50 credits.' });
});

export default router;
