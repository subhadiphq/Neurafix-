// NeuraFix — billing.ts
// FIX #2: Added all missing imports

import { Router, Request, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';
import { GeoPricing, PLAN_PRICING, CREDIT_TOPUP } from '../billing/GeoPricing';
import { razorpayService } from '../billing/RazorpayService';
import { stripeService } from '../billing/StripeService';
import { invoiceGenerator } from '../billing/InvoiceGenerator';
import { tokenBudget } from '../engine/TokenBudgetManager';
// FIX: these 4 imports were missing — caused ReferenceError crashes on every billing call
import { autoRechargeService, TOPUP_PACKAGES } from '../billing/AutoRechargeService';
import { marketplaceService } from '../billing/MarketplaceService';
import { referralService } from '../billing/ReferralService';

const router = Router();

router.get('/plans', (req: Request, res: Response) => {
  const currency = GeoPricing.detectCurrency(req);
  const gateway  = GeoPricing.getGateway(currency);
  const plans = Object.entries(PLAN_PRICING).map(([id, plan]) => ({
    id, label: plan.label, description: plan.description,
    price: currency === 'INR' ? plan.inr : plan.usd,
    price_display: currency === 'INR' ? plan.inr_display : plan.usd_display,
    credits: plan.credits, features: plan.features, popular: plan.popular || false, currency, gateway,
  }));
  res.json({ plans, currency, gateway });
});

router.get('/topups', (req: Request, res: Response) => {
  const currency = GeoPricing.detectCurrency(req);
  const topups = CREDIT_TOPUP.map(t => ({
    ...t,
    price: currency === 'INR' ? t.inr : t.usd,
    price_display: currency === 'INR' ? t.inr_display : t.usd_display, currency,
  }));
  res.json({ topups, currency });
});

router.post('/razorpay/create-order', requireAuth, async (req: AuthRequest, res: Response) => {
  const { credits, amount_inr } = req.body;
  if (!credits || !amount_inr) return res.status(400).json({ error: 'credits and amount_inr required' });
  try {
    const order = await razorpayService.createOrder({ amount: amount_inr, receipt: `topup_${req.user!.id}_${Date.now()}`, notes: { user_id: req.user!.id, credits: String(credits), type: 'topup' } });
    res.json({ order_id: order.id, amount: order.amount, currency: 'INR', key_id: process.env.RAZORPAY_KEY_ID });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.post('/razorpay/create-subscription', requireAuth, async (req: AuthRequest, res: Response) => {
  const { plan_id } = req.body;
  if (!plan_id || plan_id === 'free') return res.status(400).json({ error: 'Valid plan_id required' });
  const { data: profile } = await supabaseAdmin.from('profiles').select('full_name, email').eq('id', req.user!.id).single();
  try {
    const sub = await razorpayService.createSubscription({ planId: plan_id, userId: req.user!.id, userEmail: profile?.email || req.user!.email, userName: profile?.full_name || 'NeuraFix User' });
    res.json({ subscription_id: sub.id, short_url: sub.short_url, key_id: process.env.RAZORPAY_KEY_ID });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.post('/razorpay/verify', requireAuth, async (req: AuthRequest, res: Response) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, razorpay_subscription_id, type, plan_id, credits } = req.body;
  let valid = type === 'subscription' && razorpay_subscription_id
    ? razorpayService.verifySubscriptionSignature({ subscriptionId: razorpay_subscription_id, paymentId: razorpay_payment_id, signature: razorpay_signature })
    : razorpayService.verifyPaymentSignature({ orderId: razorpay_order_id, paymentId: razorpay_payment_id, signature: razorpay_signature });
  if (!valid) return res.status(400).json({ error: 'Invalid payment signature' });

  const { data: profile } = await supabaseAdmin.from('profiles').select('*').eq('id', req.user!.id).single();
  if (type === 'subscription' && plan_id) {
    const planData = PLAN_PRICING[plan_id];
    await supabaseAdmin.from('profiles').update({ plan: plan_id, credits: planData.credits, updated_at: new Date().toISOString() }).eq('id', req.user!.id);
    await supabaseAdmin.from('payments').insert({ user_id: req.user!.id, amount: planData.inr, currency: 'INR', payment_method: 'razorpay', payment_id: razorpay_payment_id, status: 'success', plan: plan_id, credits_added: planData.credits });
    const { invoiceNumber } = await invoiceGenerator.generate({ userId: req.user!.id, userName: profile?.full_name || 'Customer', userEmail: profile?.email || '', planId: plan_id, amount: planData.inr, currency: 'INR', paymentId: razorpay_payment_id });
    return res.json({ success: true, plan: plan_id, credits: planData.credits, invoice: invoiceNumber });
  } else if (type === 'topup' && credits) {
    const creditsNum = parseInt(credits);
    await tokenBudget.addCredits(req.user!.id, creditsNum, 'purchase', `Top-up: +${creditsNum} credits`);
    await supabaseAdmin.from('payments').insert({ user_id: req.user!.id, amount: req.body.amount_inr || 0, currency: 'INR', payment_method: 'razorpay', payment_id: razorpay_payment_id, status: 'success', credits_added: creditsNum });
    return res.json({ success: true, credits_added: creditsNum });
  }
  res.status(400).json({ error: 'Invalid type' });
});

router.post('/stripe/create-session', requireAuth, async (req: AuthRequest, res: Response) => {
  const { plan_id } = req.body;
  if (!plan_id) return res.status(400).json({ error: 'plan_id required' });
  const { data: profile } = await supabaseAdmin.from('profiles').select('*').eq('id', req.user!.id).single();
  try {
    const customerId = await stripeService.getOrCreateCustomer({ userId: req.user!.id, email: profile?.email || req.user!.email, name: profile?.full_name || 'NeuraFix User', existingCustomerId: profile?.stripe_customer_id });
    if (!profile?.stripe_customer_id) await supabaseAdmin.from('profiles').update({ stripe_customer_id: customerId }).eq('id', req.user!.id);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const session = await stripeService.createCheckoutSession({ customerId, planId: plan_id, successUrl: `${appUrl}/dashboard/billing?success=1&plan=${plan_id}`, cancelUrl: `${appUrl}/dashboard/billing?cancelled=1`, userId: req.user!.id });
    res.json({ url: session.url });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.post('/stripe/webhook', async (req: Request, res: Response) => {
  const sigRaw = req.headers['stripe-signature']; const sig = (Array.isArray(sigRaw) ? sigRaw[0] : sigRaw) as string;
  let event: any;
  try { event = stripeService.verifyWebhook(req.body as Buffer, sig); } catch (err: any) { return res.status(400).json({ error: err.message }); }
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object; const planData = PLAN_PRICING[session.metadata?.plan];
    if (session.metadata?.neurafix_user_id && planData) {
      await supabaseAdmin.from('profiles').update({ plan: session.metadata.plan, credits: planData.credits, updated_at: new Date().toISOString() }).eq('id', session.metadata.neurafix_user_id);
      await supabaseAdmin.from('payments').insert({ user_id: session.metadata.neurafix_user_id, amount: planData.usd, currency: 'USD', payment_method: 'stripe', payment_id: session.payment_intent, status: 'success', plan: session.metadata.plan, credits_added: planData.credits });
    }
  }
  res.json({ received: true });
});

router.post('/razorpay/webhook', async (req: Request, res: Response) => {
  const sig = req.headers['x-razorpay-signature'] as string;
  if (!razorpayService.verifyWebhook(JSON.stringify(req.body), sig)) return res.status(400).json({ error: 'Invalid signature' });
  if (req.body.event === 'subscription.charged') {
    const notes = req.body.payload?.payment?.entity?.notes || {};
    if (notes.user_id && notes.neurafix_plan) {
      const planData = PLAN_PRICING[notes.neurafix_plan];
      if (planData) await supabaseAdmin.from('profiles').update({ credits: planData.credits, updated_at: new Date().toISOString() }).eq('id', notes.user_id);
    }
  }
  res.json({ status: 'ok' });
});

router.get('/history', requireAuth, async (req: AuthRequest, res: Response) => {
  const { data: payments } = await supabaseAdmin.from('payments').select('*').eq('user_id', req.user!.id).order('created_at', { ascending: false }).limit(20);
  res.json({ payments: payments || [] });
});

router.post('/cancel', requireAuth, async (req: AuthRequest, res: Response) => {
  const { subscription_id, gateway } = req.body;
  try {
    gateway === 'razorpay' ? await razorpayService.cancelSubscription(subscription_id) : await stripeService.cancelSubscription(subscription_id);
    await supabaseAdmin.from('subscriptions').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('user_id', req.user!.id).eq('status', 'active');
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.post('/auto-recharge/settings', requireAuth, async (req: AuthRequest, res: Response) => {
  const { enabled, threshold } = req.body;
  const { data: profile } = await supabaseAdmin.from('profiles').select('currency').eq('id', req.user!.id).single();
  await autoRechargeService.updateSettings(req.user!.id, { enabled: !!enabled, currency: profile?.currency || 'INR', threshold: threshold || 50 });
  res.json({ success: true });
});

router.get('/topup/packages', requireAuth, async (req: AuthRequest, res: Response) => {
  const { data: profile } = await supabaseAdmin.from('profiles').select('currency').eq('id', req.user!.id).single();
  const currency = (profile?.currency || 'INR') as 'INR' | 'USD';
  res.json({ packages: TOPUP_PACKAGES.map(p => ({ ...p, price_display: currency === 'INR' ? `₹${p.inr}` : `$${p.usd}`, price: currency === 'INR' ? p.inr : p.usd, currency })) });
});

router.post('/topup/create', requireAuth, async (req: AuthRequest, res: Response) => {
  const { package_id } = req.body;
  const { data: profile } = await supabaseAdmin.from('profiles').select('currency').eq('id', req.user!.id).single();
  try {
    const result = await autoRechargeService.createManualTopUp(req.user!.id, package_id, (profile?.currency || 'INR') as 'INR' | 'USD');
    res.json(result);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

router.get('/marketplace', requireAuth, async (req: AuthRequest, res: Response) => {
  const result = await marketplaceService.browse({ type: req.query.type as any, sortBy: (req.query.sort as any) || 'downloads', page: Number(req.query.page) || 0 });
  res.json(result);
});

router.post('/marketplace/publish', requireAuth, async (req: AuthRequest, res: Response) => {
  try { res.json({ success: true, item: await marketplaceService.publishItem(req.user!.id, req.body) }); }
  catch (err: any) { res.status(400).json({ error: err.message }); }
});

router.post('/marketplace/purchase/:itemId', requireAuth, async (req: AuthRequest, res: Response) => {
  try { res.json(await marketplaceService.purchaseItem(req.user!.id, String(req.params.itemId))); }
  catch (err: any) { res.status(400).json({ error: err.message }); }
});

router.get('/marketplace/earnings', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json(await marketplaceService.getCreatorEarnings(req.user!.id));
});

router.get('/referral', requireAuth, async (req: AuthRequest, res: Response) => {
  const stats = await referralService.getReferralStats(req.user!.id);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://neurafix.app';
  res.json({ ...stats, referral_url: `${appUrl}/auth/signup?ref=${stats.referral_code}` });
});

router.post('/referral/apply', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json(await referralService.applyReferralCode(req.user!.id, String(req.body.code || '')));
});

export default router;
