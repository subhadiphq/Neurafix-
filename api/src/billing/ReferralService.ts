// ============================================================
//   NeuraFix v1.0 — ReferralService.ts
//   Referral System — v5.0 Plan অনুযায়ী
//
//   Referral link দিয়ে নতুন user signup → referrer +50 credits
//   Referred user-এর first payment → referrer +100 credits
// ============================================================

import { supabaseAdmin } from '../lib/supabase';
import { tokenBudget } from '../engine/TokenBudgetManager';

const REFERRAL_SIGNUP_BONUS  = 50;   // নতুন user signup করলে
const REFERRAL_PAYMENT_BONUS = 100;  // referred user প্রথমবার payment করলে

export class ReferralService {

  // ── Generate unique referral link ─────────────────────────
  async getReferralCode(userId: string): Promise<string> {
    const { data: profile } = await supabaseAdmin
      .from('profiles').select('referral_code').eq('id', userId).single();
    return profile?.referral_code || '';
  }

  // ── Apply referral code on signup ─────────────────────────
  async applyReferralCode(newUserId: string, referralCode: string): Promise<{
    success: boolean;
    referrerName?: string;
    message: string;
  }> {
    if (!referralCode) return { success: false, message: 'No referral code provided' };

    // Find referrer
    const { data: referrer } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, plan')
      .eq('referral_code', referralCode.toUpperCase())
      .single();

    if (!referrer) return { success: false, message: 'Invalid referral code' };
    if (referrer.id === newUserId) return { success: false, message: 'Cannot refer yourself' };

    // Check if already used a referral
    const { data: newUser } = await supabaseAdmin
      .from('profiles').select('referred_by').eq('id', newUserId).single();

    if (newUser?.referred_by) return { success: false, message: 'Referral code already applied' };

    // Link new user to referrer
    await supabaseAdmin
      .from('profiles')
      .update({ referred_by: referrer.id, updated_at: new Date().toISOString() })
      .eq('id', newUserId);

    // Award +50 credits to referrer
    await tokenBudget.addCredits(
      referrer.id,
      REFERRAL_SIGNUP_BONUS,
      'referral',
      `Referral Signup Bonus: New user joined via your link`
    );

    // Notify referrer
    await supabaseAdmin.from('notifications').insert({
      user_id:  referrer.id,
      type:     'referral_bonus',
      title:    '🎉 Referral Bonus! +50 Credits',
      message:  `Someone just signed up using your referral link! You earned ${REFERRAL_SIGNUP_BONUS} credits.`,
      metadata: { bonus: REFERRAL_SIGNUP_BONUS, type: 'signup' },
    });

    console.log(`[Referral] ${referrer.id} earned +${REFERRAL_SIGNUP_BONUS} credits from signup`);

    return {
      success:      true,
      referrerName: referrer.full_name || 'A friend',
      message:      `Referral applied! You and ${referrer.full_name || 'your friend'} both get benefits.`,
    };
  }

  // ── Award payment bonus when referred user pays ────────────
  // Call this from payment webhook (Stripe/Razorpay webhook handler)
  async onReferredUserPayment(paidUserId: string): Promise<void> {
    const { data: paidUser } = await supabaseAdmin
      .from('profiles')
      .select('referred_by, full_name')
      .eq('id', paidUserId)
      .single();

    if (!paidUser?.referred_by) return;

    // Check if first payment bonus already given
    const { data: existing } = await supabaseAdmin
      .from('credit_transactions')
      .select('id')
      .eq('user_id', paidUser.referred_by)
      .eq('description', `Referral Payment Bonus: ${paidUserId}`)
      .single();

    if (existing) return; // Already awarded

    // Award +100 credits to referrer
    await tokenBudget.addCredits(
      paidUser.referred_by,
      REFERRAL_PAYMENT_BONUS,
      'referral',
      `Referral Payment Bonus: ${paidUserId}`
    );

    // Notify referrer
    await supabaseAdmin.from('notifications').insert({
      user_id:  paidUser.referred_by,
      type:     'referral_bonus',
      title:    '💰 Referral Payment Bonus! +100 Credits',
      message:  `Someone you referred just made their first payment! You earned ${REFERRAL_PAYMENT_BONUS} bonus credits.`,
      metadata: { bonus: REFERRAL_PAYMENT_BONUS, type: 'first_payment' },
    });

    console.log(`[Referral] ${paidUser.referred_by} earned +${REFERRAL_PAYMENT_BONUS} credits from first payment`);
  }

  // ── Get referral stats ────────────────────────────────────
  async getReferralStats(userId: string): Promise<{
    referral_code: string;
    total_referred: number;
    total_credits_earned: number;
    referred_users: Array<{ joined: string; paid: boolean }>;
  }> {
    const { data: profile } = await supabaseAdmin
      .from('profiles').select('referral_code').eq('id', userId).single();

    const { data: referred, count } = await supabaseAdmin
      .from('profiles')
      .select('created_at, plan', { count: 'exact' })
      .eq('referred_by', userId);

    const { data: bonuses } = await supabaseAdmin
      .from('credit_transactions')
      .select('amount')
      .eq('user_id', userId)
      .eq('transaction_type', 'referral');

    const totalEarned = bonuses?.reduce((sum, b) => sum + b.amount, 0) || 0;

    return {
      referral_code:        profile?.referral_code || '',
      total_referred:       count || 0,
      total_credits_earned: totalEarned,
      referred_users: (referred || []).map(u => ({
        joined: u.created_at,
        paid:   u.plan !== 'free',
      })),
    };
  }
}

export const referralService = new ReferralService();
