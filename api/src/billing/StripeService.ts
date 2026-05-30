// ============================================================
//   NeuraFix v1.0 — StripeService.ts
//   Global payment — Cards, PayPal, SEPA, etc.
//   Subscription + One-time top-up
// ============================================================

import Stripe from 'stripe';
import { PLAN_PRICING, CREDIT_TOPUP } from './GeoPricing';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-06-20',
});

// Stripe Price IDs — store in DB or env in production
const STRIPE_PRICE_MAP: Record<string, string> = {
  starter:    process.env.STRIPE_PRICE_STARTER    || '',
  builder:    process.env.STRIPE_PRICE_BUILDER    || '',
  ai_builder: process.env.STRIPE_PRICE_AI_BUILDER || '',
  business:   process.env.STRIPE_PRICE_BUSINESS   || '',
  enterprise: process.env.STRIPE_PRICE_ENTERPRISE || '',
};

export class StripeService {

  // ── Create or Get Customer ────────────────────────────────
  async getOrCreateCustomer(params: {
    userId: string;
    email: string;
    name: string;
    existingCustomerId?: string;
  }): Promise<string> {
    if (params.existingCustomerId) {
      return params.existingCustomerId;
    }

    const customer = await stripe.customers.create({
      email: params.email,
      name: params.name,
      metadata: { neurafix_user_id: params.userId },
    });

    return customer.id;
  }

  // ── Create Subscription (monthly plan) ───────────────────
  async createSubscription(params: {
    customerId: string;
    planId: string;
    trialDays?: number;
  }) {
    // Create or get price dynamically if not pre-configured
    let priceId = STRIPE_PRICE_MAP[params.planId];

    if (!priceId) {
      const plan = PLAN_PRICING[params.planId];
      if (!plan) throw new Error(`Invalid plan: ${params.planId}`);

      const price = await stripe.prices.create({
        currency: 'usd',
        unit_amount: plan.usd * 100,
        recurring: { interval: 'month' },
        product_data: {
          name: `NeuraFix ${plan.label} Plan`,
          metadata: { neurafix_plan: params.planId },
        },
      });
      priceId = price.id;
    }

    const subscription = await stripe.subscriptions.create({
      customer: params.customerId,
      items: [{ price: priceId }],
      trial_period_days: params.trialDays,
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
      metadata: { neurafix_plan: params.planId },
    });

    return subscription;
  }

  // ── Create Payment Intent (credit top-up) ────────────────
  async createPaymentIntent(params: {
    amount: number;         // USD dollars (e.g., 10 for $10)
    customerId: string;
    metadata?: Record<string, string>;
  }) {
    const intent = await stripe.paymentIntents.create({
      amount: params.amount * 100,
      currency: 'usd',
      customer: params.customerId,
      automatic_payment_methods: { enabled: true },
      metadata: params.metadata || {},
    });

    return intent;
  }

  // ── Create Checkout Session (simpler flow) ────────────────
  async createCheckoutSession(params: {
    customerId: string;
    planId: string;
    successUrl: string;
    cancelUrl: string;
    userId: string;
  }) {
    const plan = PLAN_PRICING[params.planId];
    if (!plan) throw new Error('Invalid plan');

    const session = await stripe.checkout.sessions.create({
      customer: params.customerId,
      mode: 'subscription',
      line_items: [{
        price_data: {
          currency: 'usd',
          unit_amount: plan.usd * 100,
          recurring: { interval: 'month' },
          product_data: { name: `NeuraFix ${plan.label}` },
        },
        quantity: 1,
      }],
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      metadata: { neurafix_user_id: params.userId, plan: params.planId },
      allow_promotion_codes: true,
    });

    return session;
  }

  // ── Cancel Subscription ───────────────────────────────────
  async cancelSubscription(subscriptionId: string, atPeriodEnd = true) {
    return await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: atPeriodEnd,
    });
  }

  // ── Verify Webhook ────────────────────────────────────────
  verifyWebhook(body: Buffer, signature: string): Stripe.Event {
    return stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  }

  // ── Get Customer Portal URL ───────────────────────────────
  async getPortalUrl(customerId: string, returnUrl: string): Promise<string> {
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });
    return session.url;
  }
}

export const stripeService = new StripeService();
