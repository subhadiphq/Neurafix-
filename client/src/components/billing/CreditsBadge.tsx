'use client';
import { useEffect, useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase';
import Link from 'next/link';

export default function CreditsBadge() {
  const supabase = getSupabaseClient();
  const [credits, setCredits] = useState<number | null>(null);
  const [plan, setPlan]       = useState<string>('free');
  const [userId, setUserId]   = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      const { data } = await supabase
        .from('profiles').select('credits, plan').eq('id', user.id).single();
      if (data) { setCredits(data.credits); setPlan(data.plan); }
    }
    init();
  }, []);

  // Live credit updates via Realtime
  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel(`credits:${userId}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}`,
      }, (payload) => {
        setCredits(payload.new.credits);
        setPlan(payload.new.plan);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  if (credits === null) return null;

  const isLow  = credits <= 5 && plan === 'free';
  const pct    = plan === 'free' ? (credits / 20) * 100 : 100;

  return (
    <Link href="/dashboard/credits"
      className={`block px-3 py-2.5 rounded-xl border transition-all ${
        isLow
          ? 'border-red-500/40 bg-red-500/10 hover:bg-red-500/20'
          : 'border-slate-700 bg-slate-800/50 hover:border-brand-500/50'}`}>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-slate-400 font-medium">Credits</span>
        <span className={`text-xs font-bold ${isLow ? 'text-red-400' : 'text-brand-300'}`}>
          {credits}
        </span>
      </div>
      {plan === 'free' && (
        <div className="w-full bg-slate-700 rounded-full h-1.5">
          <div
            className={`h-1.5 rounded-full transition-all ${isLow ? 'bg-red-500' : 'bg-brand-500'}`}
            style={{ width: `${Math.max(pct, 3)}%` }}
          />
        </div>
      )}
      {isLow && <p className="text-red-400 text-xs mt-1">⚠️ Running low</p>}
    </Link>
  );
}
