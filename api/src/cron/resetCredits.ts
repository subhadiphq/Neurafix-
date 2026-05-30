// ============================================================
//   NeuraFix v1.0 — cron/resetCredits.ts
//   Credit Decay Logic (3-tier) — v5.0 Plan অনুযায়ী
//   Day 1–15  (The Hook):    10 credits/day
//   Day 16–20 (The Squeeze):  5 credits/day
//   Day 21+   (The Paywall):  0 credits/day
//   vercel.json: { "crons": [{ "path": "/api/cron/reset-credits", "schedule": "0 0 * * *" }] }
// ============================================================

import { supabaseAdmin } from '../lib/supabase';

export interface CreditDecayResult {
  hook_users: number;
  squeeze_users: number;
  paywall_users: number;
  total_reset: number;
}

export async function resetFreeCredits(): Promise<CreditDecayResult> {
  console.log('[Cron] Starting Credit Decay reset...');

  const { data, error } = await supabaseAdmin.rpc('reset_free_credits');
  if (error) {
    console.error('[Cron] Reset failed:', error.message);
    throw error;
  }

  const now = new Date();

  const { count: hookCount } = await supabaseAdmin
    .from('profiles').select('*', { count: 'exact', head: true })
    .eq('plan', 'free').eq('is_active', true)
    .gte('created_at', new Date(now.getTime() - 15 * 86400000).toISOString());

  const { count: squeezeCount } = await supabaseAdmin
    .from('profiles').select('*', { count: 'exact', head: true })
    .eq('plan', 'free').eq('is_active', true)
    .lt('created_at', new Date(now.getTime() - 15 * 86400000).toISOString())
    .gte('created_at', new Date(now.getTime() - 20 * 86400000).toISOString());

  const { count: paywallCount } = await supabaseAdmin
    .from('profiles').select('*', { count: 'exact', head: true })
    .eq('plan', 'free').eq('is_active', true)
    .lt('created_at', new Date(now.getTime() - 20 * 86400000).toISOString());

  const result: CreditDecayResult = {
    hook_users:    hookCount    || 0,
    squeeze_users: squeezeCount || 0,
    paywall_users: paywallCount || 0,
    total_reset:   data         || 0,
  };

  console.log(`[Cron] ✅ Hook: ${result.hook_users}(10cr), Squeeze: ${result.squeeze_users}(5cr), Paywall: ${result.paywall_users}(0cr)`);

  await notifyPaywallUsers();
  return result;
}

async function notifyPaywallUsers(): Promise<void> {
  const cutoff = new Date(Date.now() - 21 * 86400000).toISOString();
  const { data: users } = await supabaseAdmin
    .from('profiles').select('id').eq('plan', 'free').eq('is_active', true).lt('created_at', cutoff);

  if (!users || users.length === 0) return;

  const notifications = users.map(u => ({
    user_id:  u.id,
    type:     'upgrade_prompt',
    title:    '🔒 Free Credits Ended',
    message:  'আপনার free credits শেষ। Starter Plan (₹399/mo) upgrade করুন — 500 credits পান!',
    metadata: { reason: 'paywall_day_21' },
  }));

  for (let i = 0; i < notifications.length; i += 100) {
    await supabaseAdmin.from('notifications').insert(notifications.slice(i, i + 100));
  }
  console.log(`[Cron] Sent paywall notifications to ${users.length} users`);
}
