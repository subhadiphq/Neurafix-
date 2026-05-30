'use client';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';
import { Profile } from '@/types';

interface Plan {
  id: string; label: string; description: string;
  price: number; price_display: string; credits: number;
  features: string[]; popular: boolean;
  currency: 'INR' | 'USD'; gateway: 'razorpay' | 'stripe';
}

const PLAN_ORDER = ['free', 'starter', 'builder', 'ai_builder', 'business', 'enterprise'];
const PLAN_COLORS: Record<string, string> = {
  free: 'border-slate-700', starter: 'border-blue-500/40',
  builder: 'border-brand-500', ai_builder: 'border-purple-500/60',
  business: 'border-orange-500/60', enterprise: 'border-yellow-500/60',
};

declare global { interface Window { Razorpay: any; } }

export default function BillingPage() {
  const router      = useRouter();
  const searchParams = useSearchParams();
  const supabase    = getSupabaseClient();
  const [plans, setPlans]     = useState<Plan[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'plans' | 'history'>('plans');
  const [payments, setPayments] = useState<any[]>([]);

  useEffect(() => {
    if (searchParams.get('success')) toast.success('🎉 Payment successful! Plan upgraded.');
    if (searchParams.get('cancelled')) toast.error('Payment cancelled.');
  }, []);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }

      const [profileRes, plansRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/billing/plans`, {
          headers: { 'x-timezone': Intl.DateTimeFormat().resolvedOptions().timeZone },
        }).then(r => r.json()),
      ]);

      setProfile(profileRes.data);
      setPlans(plansRes.plans || []);
      setCurrency(plansRes.currency || 'INR');
      setLoading(false);
    }
    load();
  }, []);

  const loadPayments = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/billing/history`,
      { headers: { Authorization: `Bearer ${session.access_token}` } }
    );
    const data = await res.json();
    setPayments(data.payments || []);
  };

  const handleUpgrade = async (plan: Plan) => {
    if (plan.id === 'free' || plan.id === profile?.plan) return;
    if (plan.id === 'enterprise') {
      window.open('mailto:sales@neurafix.ai?subject=Enterprise Plan', '_blank');
      return;
    }

    setUpgrading(plan.id);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.push('/auth/login'); return; }

    try {
      if (plan.gateway === 'razorpay') {
        // Load Razorpay script
        if (!window.Razorpay) {
          await loadScript('https://checkout.razorpay.com/v1/checkout.js');
        }

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/billing/razorpay/create-subscription`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ plan_id: plan.id }),
          }
        );
        const data = await res.json();
        if (data.error) { toast.error(data.error); setUpgrading(null); return; }

        const rzp = new window.Razorpay({
          key: data.key_id,
          subscription_id: data.subscription_id,
          name: 'NeuraFix',
          description: `${plan.label} Plan — Monthly`,
          image: '/logo.png',
          prefill: { email: profile?.email || '', name: profile?.full_name || '' },
          theme: { color: '#1F4E8A' },
          handler: async (response: any) => {
            const verifyRes = await fetch(
              `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/billing/razorpay/verify`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
                body: JSON.stringify({
                  ...response,
                  type: 'subscription',
                  plan_id: plan.id,
                }),
              }
            );
            const verifyData = await verifyRes.json();
            if (verifyData.success) {
              toast.success(`🎉 Upgraded to ${plan.label}!`);
              router.refresh();
              setTimeout(() => router.push('/dashboard'), 1500);
            } else {
              toast.error('Payment verification failed');
            }
          },
        });
        rzp.open();

      } else {
        // Stripe checkout
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/billing/stripe/create-session`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ plan_id: plan.id }),
          }
        );
        const data = await res.json();
        if (data.url) window.location.href = data.url;
        else toast.error(data.error || 'Checkout failed');
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUpgrading(null);
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-gray-950 ml-64 flex items-center justify-center">
      <div className="w-12 h-12 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const sortedPlans = PLAN_ORDER.map(id => plans.find(p => p.id === id)).filter(Boolean) as Plan[];

  return (
    <div className="min-h-screen bg-gray-950 ml-64 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-white mb-3">Choose Your Plan</h1>
          <p className="text-slate-400 mb-6">Upgrade anytime. Downgrade anytime. No lock-in.</p>

          {/* Currency toggle */}
          <div className="inline-flex items-center bg-slate-800 rounded-xl p-1 gap-1">
            {(['INR', 'USD'] as const).map(c => (
              <button key={c} onClick={() => setCurrency(c)}
                className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
                  currency === c ? 'bg-brand-500 text-white' : 'text-slate-400 hover:text-white'}`}>
                {c === 'INR' ? '🇮🇳 INR' : '🌍 USD'}
              </button>
            ))}
          </div>
          {currency === 'INR' && (
            <p className="text-slate-600 text-xs mt-2">Pay with UPI, Cards, NetBanking via Razorpay</p>
          )}
        </div>

        {/* Current plan */}
        {profile && (
          <div className="card border-brand-500/30 bg-brand-500/5 mb-8 flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-sm">Current Plan</p>
              <p className="text-white font-bold text-lg">
                {profile.plan?.toUpperCase()} · ⚡ {profile.credits} credits remaining
              </p>
            </div>
            <button onClick={() => { setActiveTab('history'); loadPayments(); }}
              className="btn-secondary text-sm px-4 py-2">Payment History</button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-8">
          {(['plans', 'history'] as const).map(tab => (
            <button key={tab} onClick={() => { setActiveTab(tab); if (tab === 'history') loadPayments(); }}
              className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
                activeTab === tab ? 'bg-brand-500 text-white' : 'text-slate-400 bg-slate-800 hover:text-white'}`}>
              {tab === 'plans' ? '📋 Plans' : '🧾 Invoices'}
            </button>
          ))}
        </div>

        {/* Plans grid */}
        {activeTab === 'plans' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sortedPlans.map(plan => {
              const isCurrent  = plan.id === profile?.plan;
              const isEnterprise = plan.id === 'enterprise';
              const displayPrice = currency === 'INR'
                ? plans.find(p => p.id === plan.id)?.price_display || plan.price_display
                : plans.find(p => p.id === plan.id && p.currency === 'USD')?.price_display || plan.price_display;

              return (
                <div key={plan.id}
                  className={`card relative flex flex-col transition-all ${PLAN_COLORS[plan.id]} ${
                    plan.popular ? 'ring-2 ring-brand-500 scale-105' : ''}`}>
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <span className="bg-brand-500 text-white text-xs font-bold px-4 py-1 rounded-full">MOST POPULAR</span>
                    </div>
                  )}
                  {isCurrent && (
                    <div className="absolute -top-3 right-4">
                      <span className="bg-green-500 text-white text-xs font-bold px-3 py-1 rounded-full">CURRENT</span>
                    </div>
                  )}

                  <div className="mb-4">
                    <h3 className="text-white font-bold text-xl">{plan.label}</h3>
                    <p className="text-slate-400 text-sm mt-1">{plan.description}</p>
                  </div>

                  <div className="mb-6">
                    <span className="text-4xl font-extrabold text-white">
                      {isEnterprise ? 'Custom' : currency === 'INR'
                        ? `₹${plan.price === 0 ? '0' : plan.price.toLocaleString('en-IN')}`
                        : `$${plan.price}`}
                    </span>
                    {!isEnterprise && plan.price > 0 && (
                      <span className="text-slate-500 text-sm">/month</span>
                    )}
                    {plan.credits > 0 && (
                      <p className="text-brand-400 text-sm mt-1 font-semibold">
                        ⚡ {plan.credits === -1 ? 'Unlimited' : plan.credits.toLocaleString()} credits/month
                      </p>
                    )}
                    {plan.id === 'free' && (
                      <p className="text-slate-500 text-xs mt-1">20 credits/day • resets at midnight</p>
                    )}
                  </div>

                  <ul className="space-y-2 flex-1 mb-6">
                    {plan.features.map(f => (
                      <li key={f} className="flex items-start gap-2 text-slate-300 text-sm">
                        <span className="text-green-400 mt-0.5 flex-shrink-0">✓</span>
                        {f}
                      </li>
                    ))}
                  </ul>

                  <button
                    disabled={isCurrent || upgrading === plan.id}
                    onClick={() => handleUpgrade(plan)}
                    className={`w-full py-3 rounded-xl font-semibold text-sm transition-all ${
                      isCurrent ? 'bg-slate-700 text-slate-500 cursor-default' :
                      plan.popular ? 'btn-primary' :
                      plan.id === 'free' ? 'bg-slate-800 text-slate-400 cursor-default' :
                      'btn-secondary hover:border-brand-500'
                    } disabled:opacity-60`}>
                    {upgrading === plan.id ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Processing...
                      </span>
                    ) : isCurrent ? 'Current Plan' :
                      plan.id === 'free' ? 'Free Forever' :
                      isEnterprise ? 'Contact Sales' : `Upgrade to ${plan.label} →`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Payment History */}
        {activeTab === 'history' && (
          <div className="card">
            <h2 className="text-white font-bold text-lg mb-4">🧾 Payment History</h2>
            {payments.length === 0 ? (
              <p className="text-slate-500 text-center py-8">No payments yet.</p>
            ) : (
              <div className="space-y-3">
                {payments.map(p => (
                  <div key={p.id} className="flex items-center justify-between px-4 py-3 bg-slate-800/50 rounded-xl">
                    <div>
                      <p className="text-white text-sm font-medium">
                        {p.plan ? `${p.plan.toUpperCase()} Plan` : `+${p.credits_added} Credits`}
                      </p>
                      <p className="text-slate-500 text-xs mt-0.5">
                        {new Date(p.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        {' · '}{p.payment_method?.toUpperCase()}
                        {' · '}<span className="text-green-400">✓ {p.status}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-white font-semibold">
                        {p.currency === 'INR' ? `₹${Number(p.amount).toLocaleString('en-IN')}` : `$${p.amount}`}
                      </span>
                      <a href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/billing/invoice/${p.payment_id}`}
                        target="_blank" rel="noreferrer"
                        className="text-brand-400 hover:text-brand-300 text-xs underline">
                        Invoice
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Bottom note */}
        <p className="text-center text-slate-600 text-sm mt-10">
          🔒 Payments secured by {currency === 'INR' ? 'Razorpay' : 'Stripe'} · No card stored on NeuraFix servers · Cancel anytime
        </p>
      </div>
    </div>
  );
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = reject;
    document.head.appendChild(script);
  });
}
