<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/your-org/neurafix/main/docs/assets/logo-dark.svg">
  <img alt="NeuraFix" src="https://raw.githubusercontent.com/your-org/neurafix/main/docs/assets/logo-light.svg" width="280">
</picture>

# NeuraFix

**Autonomous Multi-Agent AI Software Engineering Platform**

*The world's first self-healing AI engineering team — available 24/7.*

---

[![Version](https://img.shields.io/badge/version-1.0.0-0066FF?style=flat-square&logo=git)](https://github.com/your-org/neurafix/releases)
[![License](https://img.shields.io/badge/license-MIT-22C55E?style=flat-square)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14-black?style=flat-square&logo=nextdotjs)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?style=flat-square&logo=supabase)](https://supabase.com)
[![Made in India](https://img.shields.io/badge/Made%20in-India%20%F0%9F%87%AE%F0%9F%87%B3-FF9933?style=flat-square)](https://neurafix.app)

<br/>

[**Live Demo**](https://neurafix.app) · [**Documentation**](https://docs.neurafix.app) · [**Discord**](https://discord.gg/neurafix) · [**Report a Bug**](https://github.com/your-org/neurafix/issues)

<br/>

```
┌──────────────────────────────────────────────────────────────┐
│  You type:  "Build a GST-compliant SaaS with Razorpay & UPI" │
│                                                              │
│  NeuraFix:  ✦ 36 AI agents deploy simultaneously            │
│             ✦ Full-stack code generated in minutes          │
│             ✦ Self-healing loop patches errors automatically │
│             ✦ Deployed to Vercel/AWS with CI/CD configured  │
└──────────────────────────────────────────────────────────────┘
```

</div>

---

## Why NeuraFix?

Most AI coding tools are **copilots** — they help you write code faster. NeuraFix is different: it's an **autopilot**. Give it a product idea, and a coordinated team of 36 specialized AI agents will architect, build, test, fix, and deploy a production-grade application — autonomously.

| Feature | GitHub Copilot | Cursor | **NeuraFix** |
|---------|----------------|--------|-------------|
| Code completion | ✅ | ✅ | ✅ |
| Full-stack generation | ❌ | Partial | ✅ |
| Self-healing loop | ❌ | ❌ | ✅ |
| 36 specialized agents | ❌ | ❌ | ✅ |
| India-first integrations | ❌ | ❌ | ✅ (Razorpay, GST, UPI) |
| Autonomous deployment | ❌ | ❌ | ✅ |
| Agent marketplace | ❌ | ❌ | ✅ |
| A/B testing & SEO AI | ❌ | ❌ | ✅ |
| RAG / multi-tenant builder | ❌ | ❌ | ✅ |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                      NeuraFix v1.0.0 System                         │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                     Next.js 14 Frontend                      │    │
│  │  Chat UI  •  Monaco IDE  •  Agent Activity Panel  •  Voice  │    │
│  └─────────────────────────────┬───────────────────────────────┘    │
│                                │  REST + Server-Sent Events          │
│  ┌─────────────────────────────▼───────────────────────────────┐    │
│  │              Node.js + Express API (TypeScript)              │    │
│  │  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │    │
│  │  │  LLMRouter  │  │  TaskRunner  │  │  TokenBudget     │   │    │
│  │  │  4 providers│  │  Parallel    │  │  Manager         │   │    │
│  │  │  29 tasks   │  │  120s limit  │  │  Row-lock safe   │   │    │
│  │  └──────┬──────┘  └──────┬───────┘  └──────────────────┘   │    │
│  │         └───────────┬────┘                                   │    │
│  │  ┌──────────────────▼──────────────────────────────────┐    │    │
│  │  │                  36 AI Agents                         │    │    │
│  │  │  Core (14) • Advanced (12) • Enterprise (10)         │    │    │
│  │  │                                                       │    │    │
│  │  │  ┌─────────────────────────────────────────────┐     │    │    │
│  │  │  │           Self-Healing Loop ⭐               │     │    │    │
│  │  │  │  Error → Analyze → Patch → Retry (max 5×)  │     │    │    │
│  │  │  └─────────────────────────────────────────────┘     │    │    │
│  │  └───────────────────────────────────────────────────────┘    │    │
│  └─────────────────────────────┬───────────────────────────────┘    │
│                                │                                      │
│  ┌────────────┐  ┌─────────────▼──────────┐  ┌───────────────────┐  │
│  │  Supabase  │  │   Billing Engine       │  │  Sandbox Runner   │  │
│  │  Postgres  │  │  Razorpay (India)      │  │  Docker / child   │  │
│  │  Auth      │  │  Stripe (Global)       │  │  process          │  │
│  │  Realtime  │  │  Auto-recharge         │  │                   │  │
│  │  Storage   │  │  Referral system       │  │                   │  │
│  └────────────┘  └────────────────────────┘  └───────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## The 36 AI Agents

All agents are active in the unified v1.0.0 release.

<details>
<summary><strong>🧠 Core Agents (14) — Planning, Building, Healing</strong></summary>

| Agent | Role | LLM Provider |
|-------|------|-------------|
| `orchestrator` | Master brain — coordinates all other agents | Claude 3.5 Sonnet |
| `intent_analyzer` | Understands what the user *actually* wants | GPT-4o |
| `product_manager` | PRD, user stories, acceptance criteria | Claude 3.5 Sonnet |
| `architect` | System design, tech stack selection | Gemini 1.5 Pro |
| `frontend` | Next.js 14, React, Tailwind, animations | Llama 3 70B |
| `backend` | Node.js APIs, business logic, validation | Llama 3 70B |
| `database` | PostgreSQL schema, RLS policies, indexes | GPT-4o |
| `mobile` | React Native / Flutter cross-platform | Llama 3 70B |
| `indian_integration` | Razorpay, UPI, GST, Delhivery, Tally | Claude 3.5 Sonnet |
| `qa` | Unit tests, E2E, Jest, Playwright | GPT-4o Mini |
| `self_healing` ⭐ | Error → patch → retry loop (5× max) | Claude 3.5 Sonnet |
| `code_review` | Best practices, security, refactoring hints | GPT-4o |
| `security` | OWASP Top 10, SQL injection, XSS scanning | Claude 3.5 Sonnet |
| `deployment` | Vercel, AWS, GCP, Docker, CI/CD | GPT-4o |

</details>

<details>
<summary><strong>⚡ Advanced Agents (12) — Analysis, Integration, Growth</strong></summary>

| Agent | Role |
|-------|------|
| `bug_detection` | AST-based static analysis, runtime error prediction |
| `feature_planner` | AI-driven roadmap from user behavior data |
| `impact_analysis` | "What breaks if I change this file?" |
| `refactoring` | Auto-refactor legacy code to modern patterns |
| `codebase_understanding` | Full codebase RAG + knowledge graph |
| `reverse_engineering` | Legacy code → modern architecture |
| `global_integration` | Stripe, Twilio, SendGrid, AWS SDKs |
| `compliance` | GDPR, IT Act 2000, PCI-DSS, SOC2 |
| `devops` | Kubernetes, Terraform, GitHub Actions |
| `figma` | Figma designs → production React components |
| `growth` | A/B testing, SEO autopilot, conversion optimization |
| `nlp_flow` | WhatsApp bots, voice AI, conversational flows |

</details>

<details>
<summary><strong>🏢 Enterprise Agents (10) — Scale, Automate, Evolve</strong></summary>

| Agent | Role |
|-------|------|
| `legacy_migration` | COBOL/PHP/jQuery → modern full-stack |
| `cost_optimizer` | AWS FinOps — idle resource cleanup & rightsizing |
| `rag_builder` | Production RAG with pgvector + Neo4j |
| `multi_tenant` | Row-level security, tenant isolation scaffold |
| `product_evolution` | PostHog behavior → auto feature suggestions |
| `simulation` | k6 load testing, chaos engineering scripts |
| `startup_builder` | Market analysis + go-to-market strategy |
| `security_watcher` | 24/7 CVE monitoring, auto-patch deployment |
| `auto_patch` | Production error → silent fix + deploy |
| `monitoring` | Sentry, Prometheus, Grafana integration |

</details>

---

## Self-Healing Loop

The core innovation that makes NeuraFix an autopilot rather than a copilot:

```
  User Request
       │
       ▼
  ┌─────────────────┐
  │  Orchestrator   │
  │  builds task    │
  │  tree           │
  └────────┬────────┘
           │
           ▼
  ┌─────────────────┐     ✅ Success
  │  AI runs code   │──────────────────► Delivered
  │  in sandbox     │
  └────────┬────────┘
           │ ❌ Error
           ▼
  ┌─────────────────┐
  │  Self-Healing   │
  │  Agent analyzes │  retry 1 → 2 → 3 → 4 → 5
  │  stack trace    │──────────────────────────────► Auto-fixed
  │  generates patch│
  └────────┬────────┘
           │ After 5 failures
           ▼
  ┌─────────────────┐
  │ 🚨 Human Alert  │
  │ Full report     │
  └─────────────────┘
```

---

## India-First Ecosystem

NeuraFix is purpose-built for Indian developers and businesses:

```
Payments          Razorpay (UPI, Cards, EMI, Netbanking, Wallets)
                  PhonePe Business API
                  PayU integration

GST & Tax         GST invoice generation (CGST / SGST / IGST)
                  E-Way Bill API
                  IT Act 2000 compliance checks
                  TDS calculation helpers

Logistics         Delhivery (tracking, COD, returns)
                  Shiprocket multi-courier
                  Blue Dart Express

Communication     MSG91 (SMS OTP, bulk SMS, WhatsApp)
                  Gupshup WhatsApp Business API
                  Exotel IVR & call tracking

ERP / Accounting  Tally Prime direct integration
                  Zoho Books API
                  ClearTax e-filing API

Pricing           Auto-detected: India → INR via Razorpay
                                 Global → USD via Stripe
```

---

## Pricing

Auto geo-detected — India gets INR via Razorpay, global gets USD via Stripe.

| Plan | India (INR) | Global (USD) | Credits/mo | Agents |
|------|-------------|--------------|-----------|--------|
| Free | ₹0 | $0 | 50 | All 36 |
| Starter | ₹399 | $9 | 200 | All 36 |
| Builder | ₹1,499 | $39 | 1,000 | All 36 |
| Pro | ₹3,999 | $99 | 5,000 | All 36 |
| Business | ₹9,999 | $199 | 20,000 | All 36 |
| Enterprise | ₹50,000+ | $999+ | Unlimited | All 36 + Custom |

> **Auto-Recharge:** When balance drops below 50 credits, automatically charges ₹500 / $10 and adds 500 credits.

> **Referral Program:** Share your link → +10 credits. Friend signs up → +50. Friend pays → +100.

---

## Tech Stack

```
Frontend    Next.js 14 (App Router) · React 18 · TypeScript · Tailwind CSS
            Monaco Editor · Xterm.js · Framer Motion · Zustand

Backend     Node.js 18+ · Express 4 · TypeScript · Supabase (Postgres + Auth + Realtime)
            Docker sandbox (code execution) · child_process (development)

AI          LLMRouter v3 — 4 providers · 29 task types · auto-fallback
            OpenRouter · OpenAI · Anthropic · Groq

Billing     Razorpay (India) — UPI · Cards · EMI · Subscriptions · Webhooks
            Stripe (Global)  — Cards · PayPal · Checkout · Customer Portal

Enterprise  pgvector (RAG embeddings) · Neo4j (knowledge graphs)
            k6 + Locust (load testing) · PostHog (product analytics)
            Prometheus + Grafana (monitoring)
```

---

## Project Structure

```
neurafix/
│
├── api/                          # Node.js + Express + TypeScript
│   └── src/
│       ├── agents/               # 36 specialized AI agents
│       │   ├── *.ts              # 14 core agents (root level)
│       │   ├── advanced/         # CloudFinOps, Figma, Legacy, Security
│       │   ├── automation/       # AutoPatch, SecurityWatcher, Simulation
│       │   ├── enterprise/       # MultiTenant, ProductEvolution, RAGBuilder
│       │   ├── growth/           # Growth (A/B), NLPFlow (WhatsApp/Voice)
│       │   ├── indian/           # IndianIntegration (Razorpay, GST, UPI)
│       │   └── mobile/           # React Native / Flutter builder
│       ├── billing/              # GeoPricing, Razorpay, Stripe, Invoice, Marketplace
│       ├── engine/               # LLMRouter, TaskRunner, AgentRegistry, TokenBudget
│       ├── middleware/           # Auth (JWT), credit checks
│       ├── routes/               # 16 Express route files (77 endpoints)
│       ├── sandbox/              # Code execution environment
│       └── index.ts              # Server entry point
│
├── client/                       # Next.js 14 App Router frontend
│   └── src/
│       ├── app/                  # 24 pages (dashboard, auth, gallery, invite)
│       │   ├── dashboard/        # 15 dashboard pages
│       │   ├── auth/             # Login + signup
│       │   └── gallery/          # Community showcase
│       ├── components/           # Shared UI components
│       └── store/                # Zustand state management
│
├── cli/                          # NeuraFix CLI tool (npx neurafix)
│
├── supabase/
│   └── migrations/               # 14 SQL migrations (run in order)
│
├── .env.example                  # All environment variables documented
├── docker-compose.yml            # One-command local development
└── README.md                     # This file
```

---

## Quick Start

### Prerequisites
- Node.js 18+
- A [Supabase](https://supabase.com) project (free tier works)
- At least one AI key: [OpenRouter](https://openrouter.ai) (recommended)

### 1. Clone

```bash
git clone https://github.com/your-org/neurafix.git
cd neurafix
```

### 2. Install Dependencies

```bash
# Install all (root + api + client + cli)
npm run install:all
```

### 3. Configure Environment

```bash
cp .env.example .env
# Edit .env — fill in your Supabase URL, AI keys, and payment keys
```

### 4. Run Database Migrations

Open your Supabase project → **SQL Editor** → run each file in `supabase/migrations/` in numbered order (001 → 014).

### 5. Start Development

```bash
npm run dev
# API  → http://localhost:4000
# App  → http://localhost:3000
```

### Docker (Alternative)

```bash
docker-compose up
```

---

## Deployment

<details>
<summary><strong>Deploy to Vercel + Railway</strong></summary>

**Frontend (Vercel)**
```bash
cd client
vercel deploy --prod
```

**Backend (Railway)**
```bash
cd api
railway up
```

Set all environment variables from `.env.example` in each platform's dashboard.

</details>

<details>
<summary><strong>Deploy to AWS (ECS + Amplify)</strong></summary>

```bash
# Build API Docker image
docker build -t neurafix-api ./api
docker tag neurafix-api:latest <your-ecr-uri>:latest
docker push <your-ecr-uri>:latest

# Frontend on Amplify
amplify publish
```

</details>

<details>
<summary><strong>Self-hosted with Docker Compose</strong></summary>

```bash
# Production
docker-compose -f docker-compose.yml up -d

# With SSL (add your domain in nginx config)
docker-compose -f docker-compose.prod.yml up -d
```

</details>

---

## Environment Variables

See [`.env.example`](./.env.example) for the full list. Key variables:

```bash
# Supabase
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...

# AI Providers (at least one required)
OPENROUTER_API_KEY=...    # Recommended — access to all models
OPENAI_API_KEY=...
ANTHROPIC_API_KEY=...
GROQ_API_KEY=...          # Free tier, very fast

# Payments — India
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...

# Payments — Global
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# App
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

---

## API Reference

All 77 endpoints are available at `/api/*`. Key endpoints:

```
POST /api/build/start          Start an AI build (returns SSE stream)
GET  /api/build/status/:id     Build status + agent activity
POST /api/projects             Create a project
GET  /api/projects             List all projects
POST /api/advanced/figma       Figma → React components
POST /api/advanced/security    OWASP security scan
POST /api/advanced/migrate     Legacy code migration
POST /api/enterprise/rag       Build a RAG system
GET  /api/billing/plans        Available plans (auto geo-detect)
POST /api/billing/razorpay/create-subscription
GET  /api/info                 Platform status
```

Full API docs: [docs.neurafix.app/api](https://docs.neurafix.app/api)

---

## Contributing

We welcome contributions. Please read [CONTRIBUTING.md](./CONTRIBUTING.md) first.

```bash
# Fork + clone
git clone https://github.com/your-org/neurafix.git

# Create feature branch
git checkout -b feat/your-amazing-feature

# Make changes + test
cd api && npm test

# Push + open Pull Request
git push origin feat/your-amazing-feature
```

**Good first issues:** Look for [`good-first-issue`](https://github.com/your-org/neurafix/labels/good-first-issue) labels.

---

## Roadmap

- [x] 36 AI agents — all active
- [x] Self-healing loop (5× retry)
- [x] India-first billing (Razorpay + GST)
- [x] Global billing (Stripe)
- [x] Agent marketplace (70/30 split)
- [x] Figma → code pipeline
- [x] RAG builder + pgvector
- [x] Multi-tenant scaffold
- [ ] GitHub App integration
- [ ] VSCode extension
- [ ] Mobile app (iOS + Android)
- [ ] Agent fine-tuning on user codebases
- [ ] On-premise / air-gapped deployment
- [ ] NeuraFix Cloud (managed hosting)

---

## License

[MIT](./LICENSE) © 2024–2025 Subhadip Mondal

---

<div align="center">

**Built with ❤️ in India 🇮🇳**

*Ship faster. Break less. Heal automatically.*

[neurafix.app](https://neurafix.app) · [@neurafix_ai](https://twitter.com/neurafix_ai) · [Discord](https://discord.gg/neurafix)

</div>
