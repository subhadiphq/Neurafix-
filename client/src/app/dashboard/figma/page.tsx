'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';

export default function FigmaPage() {
  const router   = useRouter();
  const supabase = getSupabaseClient();

  const [figmaUrl,    setFigmaUrl]    = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [projectId,   setProjectId]   = useState('');
  const [projects,    setProjects]    = useState<any[]>([]);
  const [loading,     setLoading]     = useState(false);
  const [step,        setStep]        = useState<1 | 2 | 3>(1);
  const [result,      setResult]      = useState<any>(null);

  // Load projects on mount
  useState(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('projects').select('id, name')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20);
      setProjects(data || []);
    }
    load();
  });

  // Extract file key from Figma URL
  const extractFileKey = (url: string): string | null => {
    // https://www.figma.com/file/XXXXX/project-name
    // https://www.figma.com/design/XXXXX/project-name
    const match = url.match(/figma\.com\/(?:file|design)\/([a-zA-Z0-9]+)/);
    return match ? match[1] : null;
  };

  const handleImport = async () => {
    const fileKey = extractFileKey(figmaUrl);
    if (!fileKey) {
      toast.error('Invalid Figma URL. Copy the URL from your Figma file.');
      return;
    }
    if (!accessToken) {
      toast.error('Figma access token required.');
      return;
    }
    if (!projectId) {
      toast.error('Select a project to add the files to.');
      return;
    }

    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/advanced/figma`,
        {
          method:  'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body:    JSON.stringify({
            figma_file_key:    fileKey,
            figma_access_token: accessToken,
            project_id:        projectId,
          }),
        }
      );
      const data = await res.json();

      if (data.success) {
        setResult(data);
        setStep(3);
        toast.success('🎨 Figma conversion started!');
      } else {
        toast.error(data.error || 'Conversion failed');
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-purple-500/20 border border-purple-500/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">🎨</span>
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Figma → Code</h1>
          <p className="text-slate-400">Import your Figma design and get pixel-perfect Next.js + Tailwind code</p>
        </div>

        {/* Steps */}
        <div className="flex items-center justify-center gap-3 mb-8">
          {[1, 2, 3].map(s => (
            <div key={s} className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                step >= s ? 'bg-brand-500 text-white' : 'bg-slate-800 text-slate-500'
              }`}>{s}</div>
              {s < 3 && <div className={`w-12 h-0.5 ${step > s ? 'bg-brand-500' : 'bg-slate-700'}`} />}
            </div>
          ))}
        </div>

        {/* Step 1: Figma URL */}
        {step === 1 && (
          <div className="card space-y-6">
            <div>
              <h2 className="text-white font-bold text-lg mb-1">Paste your Figma URL</h2>
              <p className="text-slate-500 text-sm">Open your Figma file → Copy the URL from browser</p>
            </div>

            <div>
              <label className="text-slate-400 text-sm font-medium block mb-2">Figma File URL</label>
              <input
                value={figmaUrl}
                onChange={e => setFigmaUrl(e.target.value)}
                placeholder="https://www.figma.com/file/ABC123/My-Design"
                className="input-field w-full"
              />
              {figmaUrl && extractFileKey(figmaUrl) && (
                <p className="text-green-400 text-xs mt-1.5">
                  ✓ File key detected: <code className="bg-slate-800 px-1 rounded">{extractFileKey(figmaUrl)}</code>
                </p>
              )}
            </div>

            <button
              onClick={() => setStep(2)}
              disabled={!figmaUrl || !extractFileKey(figmaUrl)}
              className="btn-primary w-full disabled:opacity-40">
              Continue →
            </button>
          </div>
        )}

        {/* Step 2: Access Token + Project */}
        {step === 2 && (
          <div className="card space-y-6">
            <div>
              <h2 className="text-white font-bold text-lg mb-1">Figma Access Token</h2>
              <p className="text-slate-500 text-sm">NeuraFix needs read access to your Figma file</p>
            </div>

            <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 text-sm space-y-2">
              <p className="text-white font-medium">How to get your access token:</p>
              <ol className="text-slate-400 space-y-1 list-decimal list-inside">
                <li>Open <a href="https://www.figma.com/settings" target="_blank" className="text-brand-400 hover:underline">figma.com/settings</a></li>
                <li>Scroll to <strong className="text-white">Personal access tokens</strong></li>
                <li>Click <strong className="text-white">Generate new token</strong></li>
                <li>Copy and paste below</li>
              </ol>
            </div>

            <div>
              <label className="text-slate-400 text-sm font-medium block mb-2">Access Token</label>
              <input
                type="password"
                value={accessToken}
                onChange={e => setAccessToken(e.target.value)}
                placeholder="figd_xxxxxxxxxxxxx"
                className="input-field w-full font-mono"
              />
              <p className="text-slate-600 text-xs mt-1.5">Token is used only for this conversion and never stored</p>
            </div>

            <div>
              <label className="text-slate-400 text-sm font-medium block mb-2">Add to Project</label>
              <select
                value={projectId}
                onChange={e => setProjectId(e.target.value)}
                className="input-field w-full">
                <option value="">Select a project...</option>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <p className="text-slate-600 text-xs mt-1.5">Generated code will be added to this project's files</p>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setStep(1)} className="btn-secondary flex-1">← Back</button>
              <button
                onClick={handleImport}
                disabled={loading || !accessToken || !projectId}
                className="btn-primary flex-1 disabled:opacity-40">
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Converting...
                  </span>
                ) : '🎨 Convert to Code'}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Success */}
        {step === 3 && (
          <div className="card text-center space-y-6">
            <div>
              <div className="w-16 h-16 bg-green-500/20 border border-green-500/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">✅</span>
              </div>
              <h2 className="text-white font-bold text-xl mb-2">Conversion Started!</h2>
              <p className="text-slate-400">NeuraFix is converting your Figma design to Next.js code. This takes 1-2 minutes.</p>
            </div>

            <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 text-sm text-left space-y-2">
              <p className="text-white font-semibold">What's happening:</p>
              <div className="space-y-2 text-slate-400">
                {['Fetching design data from Figma API', 'Extracting frames, components & color palette', 'Generating Next.js + Tailwind code with Claude', 'Saving files to your project'].map((s, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-brand-400">→</span>
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => router.push(`/dashboard/projects/${projectId}/files`)}
                className="btn-primary flex-1">
                📂 View Files When Ready →
              </button>
              <button
                onClick={() => { setStep(1); setFigmaUrl(''); setAccessToken(''); setProjectId(''); setResult(null); }}
                className="btn-secondary">
                New Import
              </button>
            </div>
          </div>
        )}

        {/* Feature list */}
        {step === 1 && (
          <div className="mt-8 grid grid-cols-2 gap-3">
            {[
              { icon: '🎨', title: 'Pixel Perfect', desc: 'Matches Figma design colors, spacing & typography' },
              { icon: '📱', title: 'Responsive', desc: 'Mobile-first Tailwind CSS classes' },
              { icon: '⚡', title: 'Fast', desc: 'Converts in 1-2 minutes' },
              { icon: '🔧', title: 'Editable', desc: 'Clean React components, easy to customize' },
            ].map(f => (
              <div key={f.title} className="card text-center py-4">
                <p className="text-2xl mb-2">{f.icon}</p>
                <p className="text-white font-semibold text-sm">{f.title}</p>
                <p className="text-slate-500 text-xs mt-1">{f.desc}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
