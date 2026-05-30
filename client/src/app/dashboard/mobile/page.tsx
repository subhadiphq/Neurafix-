'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';

export default function MobilePage() {
  const router   = useRouter();
  const supabase = getSupabaseClient();
  const [projects,  setProjects]  = useState<any[]>([]);
  const [projectId, setProjectId] = useState('');
  const [loading,   setLoading]   = useState(false);
  const [done,      setDone]      = useState(false);
  const [session,   setSession]   = useState<any>(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }
      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);
      const { data } = await supabase.from('projects').select('id, name')
        .eq('user_id', user.id).order('created_at', { ascending: false }).limit(20);
      setProjects(data || []);
    }
    load();
  }, []);

  const handleGenerate = async () => {
    if (!projectId) { toast.error('Select a project'); return; }
    setLoading(true);
    try {
      // Trigger mobile agent via build start with mobile flag
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/build/mobile`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({ project_id: projectId }),
        }
      );
      const data = await res.json();
      if (data.success) { setDone(true); toast.success('📱 Mobile app generating!'); }
      else toast.error(data.error || 'Failed');
    } catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  };

  const features = [
    { icon: '📱', label: 'React Native (Expo)' },
    { icon: '🧭', label: 'expo-router navigation' },
    { icon: '🎨', label: 'NativeWind (Tailwind)' },
    { icon: '🔐', label: 'Supabase Auth' },
    { icon: '💳', label: 'Razorpay RN SDK' },
    { icon: '🌙', label: 'Dark/Light mode' },
    { icon: '⚡', label: 'Reanimated animations' },
    { icon: '🏪', label: 'EAS Build ready' },
  ];

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-xl mx-auto">
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-sky-500/20 border border-sky-500/30 rounded-2xl flex items-center justify-center mx-auto mb-4 text-3xl">📱</div>
          <h1 className="text-3xl font-bold text-white mb-2">Mobile App Generator</h1>
          <p className="text-slate-400">Generate a React Native (Expo) mobile app from any existing project</p>
        </div>

        {!done ? (
          <div className="space-y-5">
            <div className="card">
              <label className="text-slate-400 text-sm font-medium block mb-2">Source Project</label>
              <select value={projectId} onChange={e => setProjectId(e.target.value)} className="input-field w-full">
                <option value="">Select project...</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <p className="text-slate-600 text-xs mt-1.5">The mobile app will use the same backend API as your web project</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {features.map(f => (
                <div key={f.label} className="flex items-center gap-2 bg-slate-800/50 px-3 py-2.5 rounded-xl">
                  <span>{f.icon}</span>
                  <span className="text-slate-300 text-sm">{f.label}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3 text-sm">
              <span className="text-yellow-400">⚡</span>
              <span className="text-slate-300">~10 credits · Generates complete Expo project with all screens</span>
            </div>

            <button onClick={handleGenerate} disabled={loading || !projectId}
              className="btn-primary w-full py-3 disabled:opacity-40">
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Generating mobile app...
                </span>
              ) : '📱 Generate Mobile App →'}
            </button>
          </div>
        ) : (
          <div className="card text-center space-y-5">
            <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto text-3xl">✅</div>
            <div>
              <h2 className="text-white font-bold text-xl mb-2">Mobile App Generated!</h2>
              <p className="text-slate-400 text-sm">Your Expo project is in the <code className="bg-slate-800 px-1 rounded text-brand-300">mobile/</code> folder.</p>
            </div>
            <div className="bg-slate-800/60 rounded-xl p-4 text-left text-sm space-y-2 text-slate-300">
              <p className="font-semibold text-white mb-2">Next steps:</p>
              {['cd mobile && npm install', 'npx expo start', 'Scan QR code with Expo Go app', 'npm run build (for production)'].map((s, i) => (
                <div key={i} className="flex gap-2">
                  <span className="text-sky-400 font-bold">{i+1}.</span>
                  <code className="text-slate-300">{s}</code>
                </div>
              ))}
            </div>
            <button onClick={() => router.push(`/dashboard/projects/${projectId}/files`)} className="btn-primary w-full">
              📂 View Mobile Files →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
