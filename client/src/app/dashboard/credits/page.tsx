'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';

interface TopUp { credits: number; price: number; price_display: string; popular?: boolean; }
interface Transaction { id: string; transaction_type: string; amount: number; balance_after: number; description: string; created_at: string; }

declare global { interface Window { Razorpay: any; } }

export default function CreditsPage() {
  const router  = useRouter();
  const supabase = getSupabaseClient();
  const [profile, setProfile]         = useState<any>(null);
  const [topups, setTopups]           = useState<TopUp[]>([]);
  const [history, setHistory]         = useState<Transaction[]>([]);
  const [currency, setCurrency]       = useState<'INR' | 'USD'>('INR');
  const [loading, setLoading]         = useState(true);
  const [buying, setBuying]           = useState<number | null>(null);
  const [activeTab, setActiveTab]     = useState<'buy' | 'history'>('buy');

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }

      const [profRes, topupRes, histRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/billing/topups`, {
          headers: { 'x-timezone': Intl.DateTimeFormat().resolvedOptions().timeZone },
        }).then(r => r.json()),
        supabase.from('credit_transactions').select('*').eq('user_id', user.id)
          .order('created_at', { ascending: false }).limit(30),
      ]);

      setProfile(profRes.data);
      setTopups(topupRes.topups || []);
      setCurrency(topupRes.currency || 'INR');
      setHistory(histRes.data || []);
      setLoading(false);
    }
    load();
  }, []);

  const handleTopUp = async (topup: TopUp) => {
    if (currency !== 'INR') {
      toast('Enter your card details to top up in USD.', { icon: '💳' });
      return;
    }

    setBuying(topup.credits);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    try {
      if (!window.Razorpay) {
        await loadScript('https://checkout.razorpay.com/v1/checkout.js');
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/billing/razorpay/create-order`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ credits: topup.credits, amount_inr: topup.price }),
        }
      );
      const data = await res.json();
      if (data.error) { toast.error(data.error); setBuying(null); return; }

      const rzp = new window.Razorpay({
        key:         data.key_id,
        order_id:    data.order_id,
        amount:      data.amount,
        currency:    'INR',
        name:        'NeuraFix',
        description: `${topup.credits} Credits Top-Up`,
        theme:       { color: '#1F4E8A' },
        prefill:     { email: profile?.email, name: profile?.full_name },
        handler: async (response: any) => {
          const vRes = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/billing/razorpay/verify`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
              body: JSON.stringify({
                ...response,
                type: 'topup',
                credits: topup.credits,
                amount_inr: topup.price,
              }),
            }
          );
          const vData = await vRes.json();
          if (vData.success) {
            toast.success(`⚡ ${topup.credits} credits added!`);
            // Refresh balance
            const { data: updated } = await supabase.from('profiles').select('credits').eq('id', profile.id).single();
            setProfile((p: any) => ({ ...p, credits: updated?.credits || p.credits }));
          } else {
            toast.error('Verification failed');
          }
          setBuying(null);
        },
      });
      rzp.open();
    } catch (err: any) {
      toast.error(err.message);
      setBuying(null);
    }
  };

  const copyReferral = () => {
    navigator.clipboard.writeText(`${window.location.origin}/auth/signup?ref=${profile?.referral_code}`);
    toast.success('Referral link copied! +50 credits per signup 🎉');
  };

  if (loading) return (
    <div className="min-h-screen bg-gray-950 ml-64 flex items-center justify-center">
      <div className="w-12 h-12 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const TXN_ICON: Record<string, string> = {
    spent: '⚡', earned: '✨', bonus: '🎁', referral: '👥',
    share: '📢', purchase: '💳', reset: '🔄', refund: '↩️',
  };
  const TXN_COLOR: Record<string, string> = {
    spent: 'text-red-400', earned: 'text-green-400', bonus: 'text-yellow-400',
    referral: 'text-purple-400', share: 'text-blue-400', purchase: 'text-green-400',
    reset: 'text-slate-400', refund: 'text-green-400',
  };

  return (
    <div className="min-h-screen bg-gray-950 ml-64 p-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold text-white mb-8">⚡ Credits</h1>

        {/* Balance card */}
        <div className="card border-brand-500/40 bg-gradient-to-br from-brand-500/10 to-teal-500/5 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-sm mb-1">Available Credits</p>
              <p className="text-5xl font-extrabold text-white">{profile?.credits?.toLocaleString()}</p>
              <p className="text-slate-500 text-sm mt-2">
                {profile?.plan === 'free'
                  ? '20 free credits resets every midnight'
                  : `${profile?.plan?.toUpperCase()} Plan · Used: ${profile?.total_credits_used?.toLocaleString()} total`}
              </p>
            </div>
            <div className="text-6xl opacity-20">⚡</div>
          </div>
        </div>

        {/* Referral + Share bonuses */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="card border-purple-500/20 bg-purple-500/5">
            <div className="flex items-start gap-3">
              <span className="text-2xl">👥</span>
              <div className="flex-1">
                <p className="text-white font-semibold text-sm">Refer a Friend</p>
                <p className="text-slate-400 text-xs mt-1">+50 credits per signup</p>
                <button onClick={copyReferral}
                  className="mt-3 w-full bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all">
                  Copy Referral Link
                </button>
              </div>
            </div>
          </div>
          <div className="card border-blue-500/20 bg-blue-500/5">
            <div className="flex items-start gap-3">
              <span className="text-2xl">📢</span>
              <div className="flex-1">
                <p className="text-white font-semibold text-sm">Share a Project</p>
                <p className="text-slate-400 text-xs mt-1">+10 credits per share</p>
                <p className="text-slate-600 text-xs mt-3">Share any completed project on social media to earn credits.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {(['buy', 'history'] as const).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
                activeTab === tab ? 'bg-brand-500 text-white' : 'text-slate-400 bg-slate-800 hover:text-white'}`}>
              {tab === 'buy' ? '💳 Buy Credits' : '📊 History'}
            </button>
          ))}
        </div>

        {/* Buy credits */}
        {activeTab === 'buy' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <p className="text-slate-400 text-sm">Pay-as-you-go top-up packages</p>
              <div className="flex bg-slate-800 rounded-lg p-0.5">
                {(['INR', 'USD'] as const).map(c => (
                  <button key={c} onClick={() => setCurrency(c)}
                    className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${
                      currency === c ? 'bg-brand-500 text-white' : 'text-slate-400'}`}>
                    {c === 'INR' ? '🇮🇳 INR' : '🌍 USD'}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {topups.map(topup => (
                <div key={topup.credits}
                  className={`card relative flex flex-col items-center text-center transition-all hover:border-brand-500/60 ${
                    topup.popular ? 'border-brand-500/50 bg-brand-500/5' : ''}`}>
                  {topup.popular && (
                    <span className="absolute -top-3 bg-brand-500 text-white text-xs font-bold px-3 py-0.5 rounded-full">BEST VALUE</span>
                  )}
                  <p className="text-3xl font-extrabold text-white mb-1">
                    {topup.credits >= 1000 ? `${topup.credits / 1000}K` : topup.credits}
                  </p>
                  <p className="text-slate-400 text-sm mb-3">credits</p>
                  <p className="text-brand-300 font-bold text-xl mb-4">
                    {currency === 'INR' ? `₹${topup.price}` : `$${topup.price}`}
                  </p>
                  <button
                    disabled={buying === topup.credits}
                    onClick={() => handleTopUp(topup)}
                    className="btn-primary w-full text-sm py-2 disabled:opacity-50">
                    {buying === topup.credits ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />
                        Processing...
                      </span>
                    ) : 'Buy Now'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Credit history */}
        {activeTab === 'history' && (
          <div className="card">
            <h3 className="text-white font-bold mb-4">Transaction History</h3>
            {history.length === 0 ? (
              <p className="text-slate-500 text-center py-8">No transactions yet.</p>
            ) : (
              <div className="space-y-2">
                {history.map(tx => (
                  <div key={tx.id} className="flex items-center justify-between px-4 py-3 bg-slate-800/40 rounded-xl">
                    <div className="flex items-center gap-3">
                      <span className="text-lg">{TXN_ICON[tx.transaction_type] || '💫'}</span>
                      <div>
                        <p className="text-slate-300 text-sm">{tx.description || tx.transaction_type}</p>
                        <p className="text-slate-600 text-xs">{new Date(tx.created_at).toLocaleString('en-IN')}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`font-bold text-sm ${TXN_COLOR[tx.transaction_type]}`}>
                        {tx.transaction_type === 'spent' ? '-' : '+'}{tx.amount}
                      </p>
                      <p className="text-slate-600 text-xs">Balance: {tx.balance_after}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src; script.onload = () => resolve(); script.onerror = reject;
    document.head.appendChild(script);
  });
}
