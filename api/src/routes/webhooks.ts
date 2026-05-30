// ============================================================
//   NeuraFix v1.0 — webhooks.ts route
//   GitHub push → auto-trigger evolution agent
//   Stripe + Razorpay webhooks already in billing.ts
// ============================================================

import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { supabaseAdmin } from '../lib/supabase';
import { productEvolutionAgent } from '../agents/enterprise/ProductEvolutionAgent';
import { tokenBudget } from '../engine/TokenBudgetManager';
import { referralService } from '../billing/ReferralService';
import { autoRechargeService } from '../billing/AutoRechargeService';

const router = Router();

function verifyGitHubSignature(payload: Buffer, signature: string, secret: string): boolean {
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(payload).digest('hex')}`;
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

// POST /api/webhooks/github — GitHub push event
router.post('/github', async (req: Request, res: Response) => {
  const signature = req.headers['x-hub-signature-256'] as string;
  const event     = req.headers['x-github-event'] as string;

  if (!signature || !process.env.GITHUB_WEBHOOK_SECRET) {
    return res.status(401).json({ error: 'Missing signature' });
  }

  const isValid = verifyGitHubSignature(req.body, signature, process.env.GITHUB_WEBHOOK_SECRET);
  if (!isValid) return res.status(401).json({ error: 'Invalid signature' });

  const payload = JSON.parse(req.body.toString());

  // Only act on push to main/master
  if (event === 'push' && (payload.ref === 'refs/heads/main' || payload.ref === 'refs/heads/master')) {
    const repoName   = payload.repository?.full_name;
    const pusher     = payload.pusher?.name;
    const commitMsg  = payload.head_commit?.message || '';
    const commitUrl  = payload.head_commit?.url;

    // Find linked project by repo name
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('id, user_id, name')
      .eq('github_repo', repoName)
      .single();

    if (project) {
      // Log GitHub event
      await supabaseAdmin.from('notifications').insert({
        user_id:  project.user_id,
        type:     'info',
        title:    `🔀 GitHub push to ${repoName}`,
        message:  `${pusher} pushed: "${commitMsg.slice(0, 80)}"`,
        metadata: { commit_url: commitUrl, repo: repoName },
      });

      // If commit message contains "neurafix: <feature>", auto-evolve
      const evolveMatch = commitMsg.match(/neurafix:\s*(.+)/i);
      if (evolveMatch) {
        const feature = evolveMatch[1].trim();
        const check = await tokenBudget.hasCredits(project.user_id, 5);

        if (check.allowed) {
          productEvolutionAgent.evolve({
            projectId:     project.id,
            userId:        project.user_id,
            projectName:   project.name,
            featurePrompt: feature,
          }).then(r => tokenBudget.deductCredits(project.user_id, r.creditsUsed, `GitHub auto-evolve: ${feature}`, project.id))
            .catch(console.error);
        }
      }
    }
  }

  res.json({ received: true });
});

// POST /api/webhooks/vercel — Vercel deployment status
router.post('/vercel', async (req: Request, res: Response) => {
  const { type, payload: vPayload } = req.body;

  if (type === 'deployment.ready') {
    const url       = vPayload?.url;
    const projectId = vPayload?.meta?.neurafix_project_id;

    if (projectId && url) {
      await supabaseAdmin.from('projects')
        .update({ deployment_url: `https://${url}`, status: 'completed' })
        .eq('id', projectId);

      const { data: project } = await supabaseAdmin
        .from('projects').select('user_id, name').eq('id', projectId).single();

      if (project) {
        await supabaseAdmin.from('notifications').insert({
          user_id:  project.user_id,
          type:     'build_complete',
          title:    `🚀 ${project.name} deployed!`,
          message:  `Live at https://${url}`,
          metadata: { url: `https://${url}`, project_id: projectId },
        });
      }
    }
  }

  res.json({ ok: true });
});


// ── POST /api/webhooks/stripe — Stripe payment events ────
router.post('/stripe', async (req: Request, res: Response) => {
  const sig     = req.headers['stripe-signature'] as string;
  const secret  = process.env.STRIPE_WEBHOOK_SECRET!;

  let event: any;
  try {
    const Stripe = require('stripe');
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-09-30.acacia' });
    event = stripe.webhooks.constructEvent(req.body, sig, secret);
  } catch (err: any) {
    return res.status(400).json({ error: `Webhook error: ${err.message}` });
  }

  if (event.type === 'invoice.payment_succeeded') {
    const invoice    = event.data.object;
    const customerId = invoice.customer;
    const { data: profile } = await supabaseAdmin
      .from('profiles').select('id, plan').eq('stripe_customer_id', customerId).single();

    if (profile) {
      // Award referral payment bonus to referrer
      await referralService.onReferredUserPayment(profile.id);

      // Check auto-recharge if credits low
      await autoRechargeService.checkAndRecharge(profile.id);
    }
  }

  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object;
    await supabaseAdmin.from('subscriptions')
      .update({ status: 'cancelled' })
      .eq('stripe_subscription_id', sub.id);
  }

  res.json({ received: true });
});

// ── POST /api/webhooks/razorpay — Razorpay payment events ─
router.post('/razorpay', async (req: Request, res: Response) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET!;
  const signature     = req.headers['x-razorpay-signature'] as string;
  const crypto        = require('crypto');

  // FIX BUG-4: req.body is raw Buffer — use .toString() for HMAC, not JSON.stringify(Buffer)
  const rawBody = (req.body as Buffer).toString('utf8');
  const expectedSig = crypto.createHmac('sha256', webhookSecret)
    .update(rawBody).digest('hex');

  if (signature !== expectedSig) {
    return res.status(400).json({ error: 'Invalid signature' });
  }

  const { event, payload } = JSON.parse(rawBody);

  if (event === 'payment.captured') {
    const notes   = payload.payment?.entity?.notes || {};
    const userId  = notes.user_id;
    if (userId) {
      await referralService.onReferredUserPayment(userId);
      await autoRechargeService.checkAndRecharge(userId);
    }
  }

  res.json({ received: true });
});

export default router;
