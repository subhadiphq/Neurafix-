'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseClient } from '@/lib/supabase';

const NOTIF_ICON: Record<string, string> = {
  build_complete: '✅', build_failed: '❌', payment_success: '💳',
  credits_low: '⚡', heal_triggered: '🔧', share_bonus: '📢',
  referral: '👥', welcome: '🎉', info: '💡',
};

export default function NotificationsPage() {
  const router  = useRouter();
  const supabase = getSupabaseClient();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }

      const { data } = await supabase.from('notifications')
        .select('*').eq('user_id', user.id)
        .order('created_at', { ascending: false }).limit(50);

      setNotifications(data || []);
      setLoading(false);

      // Mark all as read
      await supabase.from('notifications')
        .update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
    }
    load();
  }, []);

  if (loading) return (
    <div className="min-h-screen bg-gray-950 p-8 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-white mb-6">🔔 Notifications</h1>

        {notifications.length === 0 ? (
          <div className="card text-center py-12">
            <p className="text-4xl mb-3">🔔</p>
            <p className="text-slate-500">No notifications yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {notifications.map(n => (
              <div key={n.id}
                className={`flex gap-4 px-5 py-4 rounded-xl border transition-all ${
                  !n.is_read
                    ? 'bg-brand-500/5 border-brand-500/20'
                    : 'bg-slate-900/40 border-slate-800'
                }`}>
                <span className="text-2xl flex-shrink-0">{NOTIF_ICON[n.type] || '💡'}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-sm">{n.title}</p>
                  <p className="text-slate-400 text-sm mt-0.5">{n.message}</p>
                  <p className="text-slate-600 text-xs mt-2">
                    {new Date(n.created_at).toLocaleString('en-IN', {
                      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                    })}
                  </p>
                </div>
                {!n.is_read && (
                  <div className="w-2 h-2 bg-brand-500 rounded-full flex-shrink-0 mt-2" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
