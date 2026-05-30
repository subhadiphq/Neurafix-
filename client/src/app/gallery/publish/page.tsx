'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseClient } from '@/lib/supabase';
import toast from 'react-hot-toast';

export default function PublishPage() {
  const router   = useRouter();
  const supabase = getSupabaseClient();

  const [projects,     setProjects]     = useState<any[]>([]);
  const [selectedId,   setSelectedId]   = useState('');
  const [description,  setDescription]  = useState('');
  const [loading,      setLoading]      = useState(false);
  const [done,         setDone]         = useState(false);
  const [session,      setSession]      = useState<any>(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }
      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);

      const { data } = await supabase
        .from('projects')
        .select('id, name, project_type, status, is_public')
        .eq('user_id', user.id)
        .eq('status', 'completed')
        .order('created_at', { ascending: false })
        .limit(30);
      setProjects(data || []);
    }
    load();
  }, []);

  const handlePublish = async () => {
    if (!selectedId) { toast.error('Select a project'); return; }
    setLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/gallery/publish/${selectedId}`,
        {
          method:  'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body:    JSON.stringify({ description }),
        }
      );
      const data = await res.json();
      if (data.success) {
        setDone(true);
        toast.success('🌟 Published! +5 bonus credits added.');
      } else {
        toast.error(data.error || 'Publish failed');
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-xl mx-auto">
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-yellow-500/20 border border-yellow-500/30 rounded-2xl flex items-center justify-center mx-auto mb-4 text-3xl">🌟</div>
          <h1 className="text-3xl font-bold text-white mb-2">Publish to Gallery</h1>
          <p className="text-slate-400">Share your project with the community and earn <strong className="text-yellow-400">+5 bonus credits</strong></p>
        </div>

        {!done ? (
          <div className="space-y-5">
            <div className="card">
              <label className="text-slate-400 text-sm font-medium block mb-2">Select Project</label>
              <div className="space-y-2">
                {projects.map(p => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all ${
                      selectedId === p.id
                        ? 'border-brand-500 bg-brand-500/10'
                        : 'border-slate-700 hover:border-slate-600'
                    }`}>
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${selectedId === p.id ? 'bg-brand-400' : 'bg-slate-600'}`} />
                    <div className="flex-1">
                      <p className="text-white text-sm font-medium">{p.name}</p>
                      <p className="text-slate-500 text-xs capitalize">{p.project_type?.replace('_', ' ')}</p>
                    </div>
                    {p.is_public && <span className="text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full">Already public</span>}
                  </button>
                ))}
                {projects.length === 0 && (
                  <p className="text-slate-600 text-sm text-center py-4">No completed projects yet. Build something first!</p>
                )}
              </div>
            </div>

            <div className="card">
              <label className="text-slate-400 text-sm font-medium block mb-2">Description (optional)</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="What does this project do? What's interesting about it?"
                rows={3}
                className="input-field w-full resize-none"
              />
            </div>

            <div className="bg-slate-800/60 border border-yellow-500/20 rounded-xl px-4 py-3 text-sm flex items-start gap-3">
              <span className="text-yellow-400 text-lg flex-shrink-0">💡</span>
              <div className="text-slate-400">
                Published projects are visible to everyone in the community gallery. They can like, view, and get inspired by your work.
              </div>
            </div>

            <button
              onClick={handlePublish}
              disabled={loading || !selectedId}
              className="btn-primary w-full py-3 disabled:opacity-40">
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Publishing...
                </span>
              ) : '🌟 Publish to Gallery (+5 Credits)'}
            </button>
          </div>
        ) : (
          <div className="card text-center space-y-6">
            <div className="w-16 h-16 bg-yellow-500/20 border border-yellow-500/30 rounded-full flex items-center justify-center mx-auto text-3xl">🌟</div>
            <div>
              <h2 className="text-white font-bold text-xl mb-2">Published Successfully!</h2>
              <p className="text-slate-400 text-sm">Your project is now live in the community gallery. <strong className="text-yellow-400">+5 credits</strong> have been added to your account.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => router.push('/gallery')} className="btn-primary flex-1">🌟 View Gallery →</button>
              <button onClick={() => { setDone(false); setSelectedId(''); setDescription(''); }} className="btn-secondary">Publish Another</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
