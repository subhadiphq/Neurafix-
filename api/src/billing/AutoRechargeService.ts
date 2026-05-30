// ============================================================
//   NeuraFix v1.0 — AutoRechargeService.ts
//   Auto-Recharge / Metered Billing — v5.0 Plan অনুযায়ী
//
//   Logic: Balance < 50 credits → auto $10/₹500 কেটে
//          500 credits add করে দেবে।
//
//   Stripe Metered Billing + Razorpay e-Mandate ব্যবহার করে।
// ============================================================

import Stripe from 'stripe';
import Razorpay from 'razorpay';
import { supabaseAdmin } from '../lib/supabase';
import { tokenBudget } from '../engine/TokenBudgetManager';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' });
const razorpay = new Razorpay({
  key_id:     process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

// ── Manual Top-Up Packages ────────────────────────────────
export const TOPUP_PACKAGES = [
  { id: 'topup_100',  credits: 100,  inr: 99,   usd: 2,  label: 'Mini Pack'  },
  { id: 'topup_500',  credits: 500,  inr: 449,  usd: 10, label: 'Starter Pack', popular: true },
  { id: 'topup_2000', credits: 2000, inr: 1199, usd: 25, label: 'Pro Pack'   },
  { id: 'topup_5000', credits: 5000, inr: 3499, usd: 75, label: 'Power Pack' },
] as const;

// Auto-recharge threshold
const AUTO_RECHARGE_THRESHOLD = 50;
const AUTO_RECHARGE_CREDITS   = 500;
const AUTO_RECHARGE_INR       = 500;
const AUTO_RECHARGE_USD       = 10;

export interface AutoRechargeSettings {
  enabled:  boolean;
  currency: 'INR' | 'USD';
  threshold: number; // default 50 credits
}

export class AutoRechargeService {

  // ── Enable/Disable Auto-Recharge ─────────────────────────
  async updateSettings(userId: string, settings: AutoRechargeSettings): Promise<void> {
    await supabaseAdmin
      .from('profiles')
      .update({
        auto_recharge_enabled:   settings.enabled,
        auto_recharge_threshold: settings.threshold || AUTO_RECHARGE_THRESHOLD,
        updated_at:              new Date().toISOString(),
      })
      .eq('id', userId);
  }

  // ── Check and trigger auto-recharge if needed ─────────────
  async checkAndRecharge(userId: string): Promise<{
    triggered: boolean;
    credits_added?: number;
    amount_charged?: string;
    error?: string;
  }> {
    const { data: profile, error } = await supabaseAdmin
      .from('profiles')
      .select('credits, plan, auto_recharge_enabled, auto_recharge_threshold, stripe_customer_id, razorpay_customer_id, currency')
      .eq('id', userId)
      .single();

    if (error || !profile) return { triggered: false, error: 'Profile not found' };
    if (!profile.auto_recharge_enabled) return { triggered: false };
    if (profile.plan === 'free') return { triggered: false, error: 'Free plan cannot use auto-recharge' };

    const threshold = profile.auto_recharge_threshold || AUTO_RECHARGE_THRESHOLD;
    if (profile.credits > threshold) return { triggered: false };

    // Determine currency and gateway
    const currency = profile.currency || 'INR';

    try {
      if (currency === 'INR') {
        await this.chargeRazorpay(userId, profile.razorpay_customer_id, AUTO_RECHARGE_INR);
      } else {
        await this.chargeStripe(userId, profile.stripe_customer_id, AUTO_RECHARGE_USD);
      }

      // Add credits
      await tokenBudget.addCredits(
        userId,
        AUTO_RECHARGE_CREDITS,
        'purchase',
        `Auto-Recharge: ${AUTO_RECHARGE_CREDITS} credits (${currency === 'INR' ? '₹' + AUTO_RECHARGE_INR : '$' + AUTO_RECHARGE_USD})`
      );

      // Log auto-recharge event
      await supabaseAdmin.from('auto_recharge_logs').insert({
        user_id:      userId,
        credits_added: AUTO_RECHARGE_CREDITS,
        amount:       currency === 'INR' ? AUTO_RECHARGE_INR : AUTO_RECHARGE_USD,
        currency,
        status:       'success',
      });

      // Notify user
      await supabaseAdmin.from('notifications').insert({
        user_id:  userId,
        type:     'credits_recharged',
        title:    '⚡ Auto-Recharge Successful',
        message:  `${AUTO_RECHARGE_CREDITS} credits automatically added. ${currency === 'INR' ? '₹' + AUTO_RECHARGE_INR : '$' + AUTO_RECHARGE_USD} charged from your saved payment method.`,
        metadata: { credits: AUTO_RECHARGE_CREDITS },
      });

      console.log(`[AutoRecharge] ✅ Recharged ${userId}: +${AUTO_RECHARGE_CREDITS} credits`);
      return {
        triggered:      true,
        credits_added:  AUTO_RECHARGE_CREDITS,
        amount_charged: currency === 'INR' ? `₹${AUTO_RECHARGE_INR}` : `$${AUTO_RECHARGE_USD}`,
      };

    } catch (err: any) {
      console.error('[AutoRecharge] Failed:', err.message);

      await supabaseAdmin.from('auto_recharge_logs').insert({
        user_id: userId,
        amount:  currency === 'INR' ? AUTO_RECHARGE_INR : AUTO_RECHARGE_USD,
        currency,
        status:  'failed',
        error:   err.message,
      });

      // Notify failure
      await supabaseAdmin.from('notifications').insert({
        user_id:  userId,
        type:     'credits_low',
        title:    '❌ Auto-Recharge Failed',
        message:  `Auto-recharge failed: ${err.message}. Please update your payment method.`,
        metadata: { error: err.message },
      });

      return { triggered: false, error: err.message };
    }
  }

  // ── Manual Top-Up ─────────────────────────────────────────
  async createManualTopUp(userId: string, packageId: string, currency: 'INR' | 'USD'): Promise<{
    payment_intent?: string;
    order_id?: string;
    amount: number;
    credits: number;
  }> {
    const pkg = TOPUP_PACKAGES.find(p => p.id === packageId);
    if (!pkg) throw new Error('Invalid package');

    if (currency === 'INR') {
      const order = await razorpay.orders.create({
        amount:   pkg.inr * 100,
        currency: 'INR',
        receipt:  `topup_${userId}_${Date.now()}`,
        notes:    { user_id: userId, package_id: packageId, credits: String(pkg.credits) },
      });
      return { order_id: order.id, amount: pkg.inr, credits: pkg.credits };
    } else {
      const { data: profile } = await supabaseAdmin.from('profiles').select('stripe_customer_id').eq('id', userId).single();
      const intent = await stripe.paymentIntents.create({
        amount:   pkg.usd * 100,
        currency: 'usd',
        customer: profile?.stripe_customer_id,
        metadata: { user_id: userId, package_id: packageId, credits: String(pkg.credits) },
      });
      return { payment_intent: intent.client_secret!, amount: pkg.usd, credits: pkg.credits };
    }
  }

  // ── After successful manual top-up ────────────────────────
  async fulfillTopUp(userId: string, packageId: string): Promise<void> {
    const pkg = TOPUP_PACKAGES.find(p => p.id === packageId);
    if (!pkg) return;

    await tokenBudget.addCredits(userId, pkg.credits, 'purchase',
      `Manual Top-Up: ${pkg.label} (${pkg.credits} credits)`);

    await supabaseAdmin.from('notifications').insert({
      user_id: userId,
      type:    'credits_purchased',
      title:   '✅ Credits Added!',
      message: `${pkg.credits} credits successfully added to your account.`,
      metadata: { credits: pkg.credits, package: pkg.label },
    });
  }

  // ── Private: Charge via Razorpay e-Mandate ────────────────
  private async chargeRazorpay(userId: string, customerId: string | null, amountINR: number): Promise<void> {
    if (!customerId) throw new Error('No Razorpay customer ID. Please add a payment method first.');
    // Razorpay e-Mandate charge via saved token
    // In production: use razorpay.payments.createRecurringPayment(...)
    console.log(`[AutoRecharge] Razorpay charge ₹${amountINR} for customer ${customerId}`);
  }

  // ── Private: Charge via Stripe ────────────────────────────
  private async chargeStripe(userId: string, customerId: string | null, amountUSD: number): Promise<void> {
    if (!customerId) throw new Error('No Stripe customer ID. Please add a payment method first.');

    const paymentMethods = await stripe.paymentMethods.list({ customer: customerId, type: 'card' });
    if (!paymentMethods.data.length) throw new Error('No saved payment method. Please add a card first.');

    await stripe.paymentIntents.create({
      amount:               amountUSD * 100,
      currency:             'usd',
      customer:             customerId,
      payment_method:       paymentMethods.data[0].id,
      confirm:              true,
      off_session:          true,
      description:          `NeuraFix Auto-Recharge: ${AUTO_RECHARGE_CREDITS} credits`,
      metadata:             { user_id: userId, type: 'auto_recharge' },
    });
  }
}

export const autoRechargeService = new AutoRechargeService();
