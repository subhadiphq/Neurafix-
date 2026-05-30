'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';

const ROLE_BADGE: Record<string, string> = {
  owner:  'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  admin:  'bg-brand-500/20 text-brand-400 border-brand-500/30',
  member: 'bg-slate-700 text-slate-300 border-slate-600',
  viewer: 'bg-slate-800 text-slate-500 border-slate-700',
};

export default function TeamPage() {
  const router   = useRouter();
  const supabase = getSupabaseClient();
  const [workspace, setWorkspace] = useState<any>(null);
  const [members,   setMembers]   = useState<any[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole,  setInviteRole]  = useState('member');
  const [inviting,  setInviting]  = useState(false);
  const [inviteUrl, setInviteUrl] = useState('');
  const [myRole,    setMyRole]    = useState('');
  const [session,   setSession]   = useState<any>(null);
  const [userId,    setUserId]    = useState('');
  const [sharedProjects, setSharedProjects] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }
      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);
      setUserId(user.id);

      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const headers = { Authorization: `Bearer ${sess?.access_token}` };

      const [wsRes, projRes] = await Promise.all([
        fetch(`${apiBase}/api/team/workspace`, { headers }),
        fetch(`${apiBase}/api/team/shared-projects`, { headers }),
      ]);

      const wsData   = await wsRes.json();
      const projData = await projRes.json();

      setWorkspace(wsData.workspace);
      setMembers(wsData.members || []);
      setSharedProjects(projData.projects || []);

      const me = (wsData.members || []).find((m: any) => m.user_id === user.id);
      setMyRole(me?.role || '');
      setLoading(false);
    }
    load();
  }, []);

  const handleInvite = async () => {
    if (!inviteEmail.trim()) { toast.error('Enter an email'); return; }
    setInviting(true);
    try {
      const res  = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/team/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const data = await res.json();
      if (data.success) {
        setInviteUrl(data.invite_url);
        setInviteEmail('');
        toast.success(`Invite created for ${inviteEmail}`);
      } else toast.error(data.error);
    } catch (e: any) { toast.error(e.message); }
    finally { setInviting(false); }
  };

  const handleRemove = async (memberId: string) => {
    if (!confirm('Remove this member?')) return;
    await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/team/members/${memberId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
    setMembers(prev => prev.filter(m => m.user_id !== memberId));
    toast.success('Member removed');
  };

  if (loading) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="w-10 h-10 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">👥 Team</h1>
            <p className="text-slate-400 mt-1">{workspace?.name || 'Your Workspace'}</p>
          </div>
          {workspace && (
            <div className="bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-400">
              <span className="text-white font-medium">{members.length}</span> members
            </div>
          )}
        </div>

        {/* Invite form */}
        {['owner', 'admin'].includes(myRole) && (
          <div className="card">
            <h2 className="text-white font-semibold mb-4">📧 Invite Member</h2>
            <div className="flex gap-3">
              <input value={inviteEmail} onChange={e => setInviteEmail(e.target.value)}
                placeholder="colleague@company.com" className="input-field flex-1"
                onKeyDown={e => e.key === 'Enter' && handleInvite()} />
              <select value={inviteRole} onChange={e => setInviteRole(e.target.value)}
                className="input-field w-32">
                <option value="admin">Admin</option>
                <option value="member">Member</option>
                <option value="viewer">Viewer</option>
              </select>
              <button onClick={handleInvite} disabled={inviting} className="btn-primary px-5 disabled:opacity-40">
                {inviting ? '...' : 'Invite'}
              </button>
            </div>
            {inviteUrl && (
              <div className="mt-3 flex items-center gap-2 bg-slate-800/60 border border-slate-700 rounded-xl p-3">
                <span className="text-green-400 text-xs font-mono flex-1 truncate">{inviteUrl}</span>
                <button onClick={() => { navigator.clipboard.writeText(inviteUrl); toast.success('Copied!'); }}
                  className="text-brand-400 text-xs font-semibold flex-shrink-0 hover:text-brand-300">Copy</button>
              </div>
            )}
            <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
              {[
                { role: 'Admin',  desc: 'Can invite, build, manage projects' },
                { role: 'Member', desc: 'Can build and view all projects' },
                { role: 'Viewer', desc: 'Read-only access to projects' },
              ].map(r => (
                <div key={r.role} className="bg-slate-800/40 px-3 py-2 rounded-lg">
                  <p className="text-white font-semibold">{r.role}</p>
                  <p className="text-slate-500 mt-0.5">{r.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Members list */}
        <div className="card">
          <h2 className="text-white font-semibold mb-4">Members ({members.length})</h2>
          <div className="space-y-2">
            {members.map((m: any) => {
              const profile = m.profiles || {};
              const isMe = m.user_id === userId;
              return (
                <div key={m.user_id} className="flex items-center gap-3 px-4 py-3 bg-slate-800/40 rounded-xl">
                  <div className="w-9 h-9 bg-brand-500/30 rounded-full flex items-center justify-center flex-shrink-0">
                    {profile.avatar_url
                      ? <img src={profile.avatar_url} className="w-9 h-9 rounded-full" alt="" />
                      : <span className="text-brand-300 font-bold text-sm">{(profile.full_name || profile.email || 'U')[0].toUpperCase()}</span>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium">{profile.full_name || 'User'} {isMe && <span className="text-slate-500 text-xs">(you)</span>}</p>
                    <p className="text-slate-500 text-xs truncate">{profile.email}</p>
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${ROLE_BADGE[m.role] || ROLE_BADGE.member}`}>
                    {m.role}
                  </span>
                  {['owner', 'admin'].includes(myRole) && !isMe && m.role !== 'owner' && (
                    <button onClick={() => handleRemove(m.user_id)}
                      className="text-slate-600 hover:text-red-400 text-xs transition-colors ml-1">Remove</button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Shared projects */}
        {sharedProjects.length > 0 && (
          <div className="card">
            <h2 className="text-white font-semibold mb-4">🗂️ Workspace Projects ({sharedProjects.length})</h2>
            <div className="space-y-2">
              {sharedProjects.map((p: any) => (
                <div key={p.id} onClick={() => router.push(`/dashboard/projects/${p.id}`)}
                  className="flex items-center gap-3 px-4 py-3 bg-slate-800/40 hover:bg-slate-800 rounded-xl cursor-pointer transition-all">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${p.status === 'completed' ? 'bg-green-400' : 'bg-yellow-400 animate-pulse'}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium">{p.name}</p>
                    <p className="text-slate-500 text-xs">by {p.profiles?.full_name || 'teammate'} · {new Date(p.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                  </div>
                  <span className="text-slate-600 text-xs capitalize">{p.project_type}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
