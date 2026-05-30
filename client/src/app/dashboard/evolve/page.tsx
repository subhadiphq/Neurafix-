'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';

const QUICK_FEATURES = [
  '🌙 Add dark mode toggle',
  '🔔 Add push notification system',
  '🌍 Add multi-language (i18n) support',
  '📊 Add analytics dashboard',
  '🔐 Add two-factor authentication (2FA)',
  '💬 Add real-time chat between users',
  '📧 Add email notification system',
  '🔍 Add full-text search',
  '📱 Add mobile-responsive improvements',
  '🧾 Add PDF invoice generation',
  '⭐ Add ratings and reviews',
  '🗓️ Add calendar and scheduling',
];

export default function EvolvePage() {
  const router   = useRouter();
  const supabase = getSupabaseClient();

  const [projects,    setProjects]    = useState<any[]>([]);
  const [projectId,   setProjectId]   = useState('');
  const [prompt,      setPrompt]      = useState('');
  const [loading,     setLoading]     = useState(false);
  const [result,      setResult]      = useState<any>(null);
  const [history,     setHistory]     = useState<any[]>([]);
  const [session,     setSession]     = useState<any>(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }
      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);
      const { data } = await supabase.from('projects').select('id, name, status')
        .eq('user_id', user.id).in('status', ['completed', 'building'])
        .order('created_at', { ascending: false }).limit(20);
      setProjects(data || []);
    }
    load();
  }, []);

  const loadHistory = async (pid: string) => {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/enterprise/evolutions/${pid}`,
      { headers: { Authorization: `Bearer ${session?.access_token}` } }
    );
    const data = await res.json();
    setHistory(data.evolutions || []);
  };

  const handleProjectChange = (pid: string) => {
    setProjectId(pid);
    if (pid && session) loadHistory(pid);
  };

  const handleEvolve = async () => {
    if (!projectId || !prompt.trim()) { toast.error('Select a project and describe the feature'); return; }

    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/enterprise/evolve`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({ project_id: projectId, feature_prompt: prompt }),
        }
      );
      const data = await res.json();
      if (data.success) {
        setResult(data);
        setPrompt('');
        toast.success(`✨ ${data.feature_summary}`);
        loadHistory(projectId);
      } else {
        toast.error(data.error || 'Evolution failed');
      }
    } catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-emerald-500/20 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto mb-4 text-3xl">🔄</div>
          <h1 className="text-3xl font-bold text-white mb-2">Product Evolution</h1>
          <p className="text-slate-400">Add new features to your existing project — just describe what you want</p>
        </div>

        <div className="space-y-5">
          {/* Project selector */}
          <div className="card">
            <label className="text-slate-400 text-sm font-medium block mb-2">Project</label>
            <select value={projectId} onChange={e => handleProjectChange(e.target.value)} className="input-field w-full">
              <option value="">Select project to evolve...</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name} ({p.status})</option>
              ))}
            </select>
          </div>

          {/* Feature prompt */}
          <div className="card">
            <label className="text-slate-400 text-sm font-medium block mb-2">What feature to add?</label>
            <textarea
              value={prompt} onChange={e => setPrompt(e.target.value)}
              placeholder="E.g. Add dark mode toggle with system preference detection and localStorage persistence..."
              rows={3} className="input-field w-full resize-none"
            />

            {/* Quick suggestions */}
            <div className="mt-3">
              <p className="text-slate-600 text-xs mb-2">Quick picks:</p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_FEATURES.map(f => (
                  <button key={f} onClick={() => setPrompt(f.slice(2))}
                    className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white px-2.5 py-1 rounded-lg transition-all">
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3 text-sm">
            <span className="text-yellow-400">⚡</span>
            <span className="text-slate-300">~5 credits · NeuraFix analyzes your existing code and makes surgical changes only</span>
          </div>

          <button onClick={handleEvolve} disabled={loading || !projectId || !prompt.trim()}
            className="btn-primary w-full py-3 disabled:opacity-40">
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Analyzing & evolving code...
              </span>
            ) : '✨ Add Feature →'}
          </button>

          {/* Result */}
          {result && (
            <div className="card border-emerald-500/30 bg-emerald-500/5">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl">✅</span>
                <div>
                  <p className="text-white font-bold">{result.feature_summary}</p>
                  <p className="text-slate-400 text-sm">{result.files_changed} files updated</p>
                </div>
              </div>
              <button onClick={() => router.push(`/dashboard/projects/${projectId}/files`)}
                className="btn-secondary text-sm px-4 py-2">📂 View Updated Files →</button>
            </div>
          )}

          {/* Evolution history */}
          {history.length > 0 && (
            <div className="card">
              <h3 className="text-white font-semibold mb-3">🕐 Evolution History</h3>
              <div className="space-y-2">
                {history.map(h => (
                  <div key={h.id} className="flex items-start justify-between px-3 py-2.5 bg-slate-800/50 rounded-xl">
                    <div>
                      <p className="text-slate-300 text-sm">{h.feature_summary}</p>
                      <p className="text-slate-600 text-xs mt-0.5">
                        {h.files_changed} files · ⚡{h.credits_used} credits · {new Date(h.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </p>
                    </div>
                    <span className="text-green-400 text-xs font-semibold mt-0.5">Done</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
