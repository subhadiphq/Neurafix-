# NeuraFix — Setup Guide

## Prerequisites

- Node.js 18+
- Supabase account (free tier works): https://supabase.com
- At least one AI API key (OpenRouter recommended): https://openrouter.ai

---

## Step 1 — Clone & Install

```bash
git clone https://github.com/your-org/neurafix.git
cd neurafix
npm run install:all
```

## Step 2 — Configure Environment

```bash
cp .env.example .env
# Fill in your values (see .env.example for descriptions)
```

**Minimum required for local dev:**
- `SUPABASE_URL` + `SUPABASE_ANON_KEY` + `SUPABASE_SERVICE_ROLE_KEY`
- `OPENROUTER_API_KEY` (or any one AI provider)

## Step 3 — Run Database Migrations

Open Supabase Dashboard → SQL Editor → run each file in `supabase/migrations/` in order:

```
001_profiles.sql
002_projects.sql
003_billing.sql
004_credits.sql
005_notifications.sql
006_step6_tables.sql
007_rag_vectors.sql
008_multi_tenant.sql
009_step7_tables.sql
010_step8_tables.sql
011_marketplace.sql
012_auto_recharge.sql
013_growth_tables.sql
014_automation_tables.sql
```

## Step 4 — Start Development

```bash
npm run dev
# API  → http://localhost:4000
# App  → http://localhost:3000
```

## Step 5 — Configure Payments (Optional)

**Razorpay (India):**
1. Create account at https://dashboard.razorpay.com
2. Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` to `.env`
3. Set webhook URL: `https://your-domain.com/api/billing/razorpay/webhook`

**Stripe (Global):**
1. Create account at https://stripe.com
2. Add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` to `.env`
3. Set webhook URL: `https://your-domain.com/api/billing/stripe/webhook`

---

## Step 6 — First Build

1. Open http://localhost:3000
2. Sign up with your email
3. Type: `"Build me a SaaS dashboard with Razorpay payments"`
4. Watch 36 AI agents work in parallel — architecture, frontend, backend, database, tests, deployment config
