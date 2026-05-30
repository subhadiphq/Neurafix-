'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseClient } from '@/lib/supabase';
import toast from 'react-hot-toast';

export default function AdminPage() {
  const router   = useRouter();
  const supabase = getSupabaseClient();
  const [stats,   setStats]   = useState<any>(null);
  const [users,   setUsers]   = useState<any[]>([]);
  const [revenue, setRevenue] = useState<any>(null);
  const [tab,     setTab]     = useState<'overview' | 'users' | 'revenue'>('overview');
  const [loading, setLoading] = useState(true);
  const [search,  setSearch]  = useState('');
  const [session, setSession] = useState<any>(null);
  const [broadcast, setBroadcast] = useState({ title: '', message: '' });
  const [sending, setSending] = useState(false);

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }
      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);
      const headers = { Authorization: `Bearer ${sess?.access_token}` };

      const [statsRes, usersRes, revenueRes] = await Promise.all([
        fetch(`${apiBase}/api/admin/stats`, { headers }),
        fetch(`${apiBase}/api/admin/users`, { headers }),
        fetch(`${apiBase}/api/admin/revenue`, { headers }),
      ]);

      if (statsRes.status === 403) { router.push('/dashboard'); return; }

      setStats(await statsRes.json());
      setUsers((await usersRes.json()).users || []);
      setRevenue(await revenueRes.json());
      setLoading(false);
    }
    load();
  }, []);

  const handleGrantCredits = async (userId: string, amount: number) => {
    const res = await fetch(`${apiBase}/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ credits: amount }),
    });
    if ((await res.json()).success) toast.success('Credits granted!');
  };

  const handleBroadcast = async () => {
    if (!broadcast.title || !broadcast.message) return;
    setSending(true);
    const res = await fetch(`${apiBase}/api/admin/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify(broadcast),
    });
    const data = await res.json();
    if (data.success) { toast.success(`Sent to ${data.sent_to} users`); setBroadcast({ title: '', message: '' }); }
    setSending(false);
  };

  if (loading) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="w-10 h-10 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const filteredUsers = users.filter(u =>
    !search || u.email?.toLowerCase().includes(search.toLowerCase()) || u.full_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-red-500/20 border border-red-500/30 rounded-xl flex items-center justify-center text-xl">🛡️</div>
          <div>
            <h1 className="text-3xl font-bold text-white">Admin Dashboard</h1>
            <p className="text-slate-500 text-sm">Platform management — internal use only</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {(['overview', 'users', 'revenue'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-5 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab === t ? 'bg-brand-500 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}>
              {t}
            </button>
          ))}
        </div>

        {/* Overview */}
        {tab === 'overview' && stats && (
          <div className="space-y-6">
            <div className="grid grid-cols-4 gap-4">
              {[
                { label: 'Total Users',   value: stats.users?.total,        icon: '👤', color: 'text-blue-400' },
                { label: 'Active Today',  value: stats.users?.active_today, icon: '⚡', color: 'text-green-400' },
                { label: 'Total Projects',value: stats.projects?.total,     icon: '🚀', color: 'text-purple-400' },
                { label: 'Revenue (INR)', value: `₹${(stats.revenue?.total_inr || 0).toLocaleString('en-IN')}`, icon: '💰', color: 'text-yellow-400' },
              ].map(s => (
                <div key={s.label} className="card text-center">
                  <p className="text-3xl mb-2">{s.icon}</p>
                  <p className={`text-2xl font-bold ${s.color}`}>{s.value || 0}</p>
                  <p className="text-slate-500 text-xs mt-1">{s.label}</p>
                </div>
              ))}
            </div>

            {/* Plan distribution */}
            {stats.plans && (
              <div className="card">
                <h3 className="text-white font-semibold mb-4">📊 Plan Distribution</h3>
                <div className="grid grid-cols-5 gap-3">
                  {Object.entries(stats.plans).map(([plan, count]: [string, any]) => (
                    <div key={plan} className="bg-slate-800/60 rounded-xl p-3 text-center">
                      <p className="text-white font-bold text-xl">{count}</p>
                      <p className="text-slate-500 text-xs capitalize mt-1">{plan}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Broadcast */}
            <div className="card">
              <h3 className="text-white font-semibold mb-4">📢 Broadcast Notification</h3>
              <div className="space-y-3">
                <input value={broadcast.title} onChange={e => setBroadcast(b => ({ ...b, title: e.target.value }))}
                  placeholder="Title" className="input-field w-full" />
                <textarea value={broadcast.message} onChange={e => setBroadcast(b => ({ ...b, message: e.target.value }))}
                  placeholder="Message to all users..." rows={2} className="input-field w-full resize-none" />
                <button onClick={handleBroadcast} disabled={sending || !broadcast.title || !broadcast.message}
                  className="btn-primary px-6 py-2 disabled:opacity-40">
                  {sending ? 'Sending...' : `📢 Send to ${stats.users?.total || 0} users`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Users */}
        {tab === 'users' && (
          <div className="space-y-4">
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search by email or name..." className="input-field w-full max-w-md" />
            <div className="card overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-slate-500 text-xs border-b border-slate-800">
                    <th className="text-left py-3 px-2">User</th>
                    <th className="text-left py-3 px-2">Plan</th>
                    <th className="text-right py-3 px-2">Credits</th>
                    <th className="text-left py-3 px-2">Joined</th>
                    <th className="py-3 px-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.slice(0, 50).map(u => (
                    <tr key={u.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="py-3 px-2">
                        <p className="text-white font-medium">{u.full_name || 'No name'}</p>
                        <p className="text-slate-500 text-xs">{u.email}</p>
                      </td>
                      <td className="py-3 px-2">
                        <span className="text-xs bg-brand-500/20 text-brand-300 px-2 py-0.5 rounded-full capitalize">{u.plan}</span>
                        {u.is_admin && <span className="ml-1 text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full">admin</span>}
                      </td>
                      <td className="py-3 px-2 text-right text-yellow-400 font-semibold">{u.credits}</td>
                      <td className="py-3 px-2 text-slate-500 text-xs">{new Date(u.created_at).toLocaleDateString('en-IN')}</td>
                      <td className="py-3 px-2">
                        <div className="flex justify-center gap-2">
                          <button onClick={() => handleGrantCredits(u.id, u.credits + 100)}
                            className="text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 px-2 py-1 rounded-lg">+100 ⚡</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Revenue */}
        {tab === 'revenue' && revenue && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-4">
              <div className="card text-center">
                <p className="text-3xl font-bold text-green-400">₹{(revenue.total || 0).toLocaleString('en-IN')}</p>
                <p className="text-slate-500 text-sm mt-1">Total Revenue</p>
              </div>
              {Object.entries(revenue.by_gateway || {}).map(([gw, amt]: [string, any]) => (
                <div key={gw} className="card text-center">
                  <p className="text-2xl font-bold text-white">₹{amt.toLocaleString('en-IN')}</p>
                  <p className="text-slate-500 text-sm mt-1 capitalize">{gw}</p>
                </div>
              ))}
            </div>
            <div className="card">
              <h3 className="text-white font-semibold mb-4">Recent Payments</h3>
              <div className="space-y-2">
                {(revenue.recent || []).slice(0, 15).map((p: any, i: number) => (
                  <div key={i} className="flex items-center justify-between px-4 py-2.5 bg-slate-800/40 rounded-xl text-sm">
                    <span className="text-slate-400 capitalize">{p.plan}</span>
                    <span className="text-green-400 font-semibold">₹{Number(p.amount).toLocaleString('en-IN')}</span>
                    <span className="text-slate-600 text-xs">{new Date(p.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
