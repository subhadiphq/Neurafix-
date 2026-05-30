// ============================================================
//   NeuraFix v1.0 — RazorpayService.ts
//   Indian payment — UPI, Cards, NetBanking, Wallets
//   Subscription + One-time top-up দুটোই handle করে
// ============================================================

import axios from 'axios';
import crypto from 'crypto';
import { PLAN_PRICING, CREDIT_TOPUP } from './GeoPricing';

const RAZORPAY_KEY_ID     = process.env.RAZORPAY_KEY_ID!;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET!;
const BASE_URL            = 'https://api.razorpay.com/v1';

// Base64 auth header
const authHeader = () => ({
  Authorization: `Basic ${Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64')}`,
  'Content-Type': 'application/json',
});

export class RazorpayService {

  // ── Create Order (one-time payment / credit top-up) ──────
  async createOrder(params: {
    amount: number;        // INR
    receipt: string;
    notes?: Record<string, string>;
  }) {
    const res = await axios.post(`${BASE_URL}/orders`, {
      amount: params.amount * 100, // paise
      currency: 'INR',
      receipt: params.receipt,
      notes: params.notes || {},
    }, { headers: authHeader() });

    return res.data;
  }

  // ── Create Subscription (monthly plan) ───────────────────
  async createSubscription(params: {
    planId: string;         // NeuraFix plan ID
    userId: string;
    userEmail: string;
    userName: string;
    totalCount?: number;    // months, default 12
  }) {
    // First create Razorpay plan if not exists
    const planPrice = PLAN_PRICING[params.planId];
    if (!planPrice) throw new Error(`Invalid plan: ${params.planId}`);

    // Create subscription
    const res = await axios.post(`${BASE_URL}/subscriptions`, {
      plan_id: await this.ensurePlan(params.planId, planPrice.inr),
      total_count: params.totalCount || 12,
      quantity: 1,
      customer_notify: 1,
      notes: {
        user_id: params.userId,
        neurafix_plan: params.planId,
      },
    }, { headers: authHeader() });

    return res.data;
  }

  // ── Ensure Razorpay plan exists ───────────────────────────
  private async ensurePlan(planId: string, amountINR: number): Promise<string> {
    // In production, store plan IDs in DB. For now, create dynamically.
    try {
      const res = await axios.post(`${BASE_URL}/plans`, {
        period: 'monthly',
        interval: 1,
        item: {
          name: `NeuraFix ${planId.charAt(0).toUpperCase() + planId.slice(1)} Plan`,
          amount: amountINR * 100,
          currency: 'INR',
          description: `NeuraFix ${planId} monthly subscription`,
        },
        notes: { neurafix_plan: planId },
      }, { headers: authHeader() });
      return res.data.id;
    } catch (e: any) {
      throw new Error(`Razorpay plan creation failed: ${e.message}`);
    }
  }

  // ── Verify Payment Signature ──────────────────────────────
  verifyPaymentSignature(params: {
    orderId: string;
    paymentId: string;
    signature: string;
  }): boolean {
    const text = `${params.orderId}|${params.paymentId}`;
    const expectedSig = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(text)
      .digest('hex');
    return expectedSig === params.signature;
  }

  // ── Verify Subscription Signature ────────────────────────
  verifySubscriptionSignature(params: {
    subscriptionId: string;
    paymentId: string;
    signature: string;
  }): boolean {
    const text = `${params.paymentId}|${params.subscriptionId}`;
    const expectedSig = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(text)
      .digest('hex');
    return expectedSig === params.signature;
  }

  // ── Verify Webhook Signature ──────────────────────────────
  verifyWebhook(body: string, signature: string): boolean {
    const expectedSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
      .update(body)
      .digest('hex');
    return expectedSig === signature;
  }

  // ── Fetch Payment Details ─────────────────────────────────
  async getPayment(paymentId: string) {
    const res = await axios.get(`${BASE_URL}/payments/${paymentId}`, {
      headers: authHeader(),
    });
    return res.data;
  }

  // ── Cancel Subscription ───────────────────────────────────
  async cancelSubscription(subscriptionId: string, cancelAtEnd = true) {
    const res = await axios.post(
      `${BASE_URL}/subscriptions/${subscriptionId}/cancel`,
      { cancel_at_cycle_end: cancelAtEnd ? 1 : 0 },
      { headers: authHeader() }
    );
    return res.data;
  }
}

export const razorpayService = new RazorpayService();
