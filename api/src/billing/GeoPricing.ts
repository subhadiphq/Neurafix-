// ============================================================
//   NeuraFix v1.0 — GeoPricing.ts
//   User-এর location detect করে INR বা USD show করে।
//   Indian users → Razorpay (INR)
//   Global users → Stripe (USD)
// ============================================================

export type Currency = 'INR' | 'USD';
export type PaymentGateway = 'razorpay' | 'stripe';

export interface PlanPrice {
  inr: number;
  usd: number;
  inr_display: string;
  usd_display: string;
  credits: number;
  label: string;
  description: string;
  features: string[];
  popular?: boolean;
}

// ── Plan Pricing Table ────────────────────────────────────
export const PLAN_PRICING: Record<string, PlanPrice> = {
  free: {
    inr: 0, usd: 0,
    inr_display: '₹0', usd_display: '$0',
    credits: 20,
    label: 'Free',
    description: 'Try NeuraFix — 20 credits every day',
    features: [
      '20 credits/day (midnight reset)',
      'Frontend Agent only',
      'Max 3 projects/month',
      'Preview deploy only',
      'GPT-4o-mini model',
      'Community support',
    ],
  },
  starter: {
    inr: 399, usd: 9,
    inr_display: '₹399/mo', usd_display: '$9/mo',
    credits: 500,
    label: 'Starter',
    description: 'For landing pages and static sites',
    features: [
      '500 credits/month',
      'Frontend + Backend Agents',
      'Max 10 projects/month',
      'Vercel deploy',
      'Email support',
      'GST invoice',
    ],
  },
  builder: {
    inr: 1499, usd: 39,
    inr_display: '₹1,499/mo', usd_display: '$39/mo',
    credits: 2000,
    label: 'Builder',
    description: 'Full-stack apps and SaaS platforms',
    popular: true,
    features: [
      '2,000 credits/month',
      'All core agents (7)',
      'Self-Healing Loop (5x retry)',
      'Voice-Driven IDE',
      'Razorpay + UPI integration',
      'AWS + Vercel deploy',
      'Priority email support',
    ],
  },
  ai_builder: {
    inr: 3999, usd: 99,
    inr_display: '₹3,999/mo', usd_display: '$99/mo',
    credits: 6000,
    label: 'AI Builder',
    description: 'RAG, Vector DB, advanced AI apps',
    features: [
      '6,000 credits/month',
      'All agents + RAG builder',
      'Vector DB integration',
      'Advanced Self-Healing',
      'Full Indian integration suite',
      'Docker sandbox',
      'Chat support',
    ],
  },
  business: {
    inr: 9999, usd: 199,
    inr_display: '₹9,999/mo', usd_display: '$199/mo',
    credits: 15000,
    label: 'Business',
    description: 'Teams and growing businesses',
    features: [
      '15,000 credits/month',
      'All 15+ agents',
      'Figma → Full-Stack',
      'Post-Deploy Monitoring Agent',
      'Cloud FinOps Agent',
      'Team collaboration (5 seats)',
      'Kubernetes deploy',
      'Dedicated Slack support',
    ],
  },
  enterprise: {
    inr: 50000, usd: 999,
    inr_display: '₹50,000+/mo', usd_display: '$999+/mo',
    credits: -1,
    label: 'Enterprise',
    description: 'Custom for large organizations',
    features: [
      'Unlimited credits (custom)',
      'All 25 agents',
      'Private LLM deployment',
      'On-premise (Ollama/vLLM)',
      'Product Evolution Engine',
      'Legacy Code Migration',
      'Unlimited seats',
      'Custom SLA + Dedicated engineer',
    ],
  },
};

// Credit Top-Up packages
export const CREDIT_TOPUP: Array<{
  credits: number; inr: number; usd: number;
  inr_display: string; usd_display: string; popular?: boolean;
}> = [
  { credits: 100,  inr: 99,   usd: 2,  inr_display: '₹99',   usd_display: '$2' },
  { credits: 500,  inr: 449,  usd: 10, inr_display: '₹449',  usd_display: '$10', popular: true },
  { credits: 1500, inr: 1199, usd: 25, inr_display: '₹1,199', usd_display: '$25' },
  { credits: 5000, inr: 3499, usd: 75, inr_display: '₹3,499', usd_display: '$75' },
];

// ── Geo Detection ─────────────────────────────────────────
export class GeoPricing {
  // Detect user currency from IP/timezone
  static detectCurrency(req: any): Currency {
    // Check Cloudflare header (if using CF)
    const cfCountry = req.headers['cf-ipcountry'];
    if (cfCountry) {
      return cfCountry === 'IN' ? 'INR' : 'USD';
    }

    // Check Accept-Language for India
    const lang = req.headers['accept-language'] || '';
    if (lang.includes('hi') || lang.includes('bn') || lang.includes('te')) {
      return 'INR';
    }

    // Check timezone header if sent from client
    const timezone = req.headers['x-timezone'] || '';
    if (timezone.includes('Asia/Kolkata') || timezone.includes('Asia/Calcutta')) {
      return 'INR';
    }

    return 'USD'; // Default to USD for global
  }

  static getGateway(currency: Currency): PaymentGateway {
    return currency === 'INR' ? 'razorpay' : 'stripe';
  }

  static getPrice(planId: string, currency: Currency): number {
    const plan = PLAN_PRICING[planId];
    if (!plan) return 0;
    return currency === 'INR' ? plan.inr : plan.usd;
  }

  static formatPrice(amount: number, currency: Currency): string {
    if (currency === 'INR') {
      return `₹${amount.toLocaleString('en-IN')}`;
    }
    return `$${amount}`;
  }

  // Convert amount to gateway-specific units
  // Razorpay: paise (₹1 = 100 paise)
  // Stripe: cents ($1 = 100 cents)
  static toGatewayAmount(amount: number): number {
    return amount * 100;
  }
}
