'use client';
import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';

const STACK_ICONS: Record<string, string> = {
  php: '🐘', jquery: '💲', react_class: '⚛️',
  angular: '🔺', vue2: '💚', express_callback: '🔗', plain_js: '📜',
};
const STACK_LABELS: Record<string, string> = {
  php: 'PHP', jquery: 'jQuery', react_class: 'React (Class)',
  angular: 'Angular', vue2: 'Vue 2', express_callback: 'Node.js (Callbacks)', plain_js: 'Plain JS',
};

export default function LegacyPage() {
  const router    = useRouter();
  const supabase  = getSupabaseClient();
  const fileInput = useRef<HTMLInputElement>(null);

  const [files,     setFiles]     = useState<Array<{ name: string; content: string }>>([]);
  const [projectId, setProjectId] = useState('');
  const [projects,  setProjects]  = useState<any[]>([]);
  const [loading,   setLoading]   = useState(false);
  const [result,    setResult]    = useState<any>(null);
  const [detectedStack, setDetectedStack] = useState<string | null>(null);

  useState(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('projects').select('id, name')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }).limit(20);
      setProjects(data || []);
    }
    load();
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploaded = Array.from(e.target.files || []);
    if (uploaded.length === 0) return;
    if (uploaded.length > 20) { toast.error('Max 20 files at once'); return; }

    const fileData: Array<{ name: string; content: string }> = [];
    for (const file of uploaded) {
      const content = await file.text();
      fileData.push({ name: file.name, content });
    }

    setFiles(fileData);

    // Auto-detect stack
    const allContent = fileData.map(f => f.content).join('\n').toLowerCase();
    const names      = fileData.map(f => f.name.toLowerCase());

    if (names.some(n => n.endsWith('.php')) || allContent.includes('<?php')) setDetectedStack('php');
    else if (allContent.includes('$.ajax') || allContent.includes('$(document)')) setDetectedStack('jquery');
    else if (allContent.includes('component.extends') || allContent.includes('createclass')) setDetectedStack('react_class');
    else if (allContent.includes('@component')) setDetectedStack('angular');
    else if (allContent.includes('new vue(')) setDetectedStack('vue2');
    else if (allContent.includes('.then(callback)') || allContent.includes('function(err, res)')) setDetectedStack('express_callback');
    else setDetectedStack('plain_js');

    toast.success(`${fileData.length} files loaded!`);
  };

  const handleMigrate = async () => {
    if (!files.length) { toast.error('Upload files first'); return; }
    if (!projectId) { toast.error('Select a project'); return; }

    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/advanced/migrate`,
        {
          method:  'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body:    JSON.stringify({ project_id: projectId, files }),
        }
      );
      const data = await res.json();
      if (data.success) {
        setResult(data);
        toast.success('🔄 Migration started!');
      } else {
        toast.error(data.error || 'Migration failed');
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
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-orange-500/20 border border-orange-500/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">⚡</span>
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Legacy Migration</h1>
          <p className="text-slate-400">Upload old code → Get modern TypeScript + Next.js</p>
        </div>

        {!result ? (
          <div className="space-y-5">
            {/* Upload area */}
            <div
              onClick={() => fileInput.current?.click()}
              className={`card border-dashed border-2 text-center py-12 cursor-pointer transition-all hover:border-brand-500/60 hover:bg-brand-500/5 ${
                files.length > 0 ? 'border-green-500/40 bg-green-500/5' : 'border-slate-600'
              }`}>
              <input
                ref={fileInput}
                type="file"
                multiple
                accept=".php,.js,.jsx,.ts,.tsx,.html,.vue,.py,.rb"
                onChange={handleFileUpload}
                className="hidden"
              />
              {files.length === 0 ? (
                <>
                  <p className="text-4xl mb-3">📁</p>
                  <p className="text-white font-semibold">Click to upload files</p>
                  <p className="text-slate-500 text-sm mt-1">PHP, jQuery, React, Angular, Vue, Node.js · Max 20 files</p>
                </>
              ) : (
                <>
                  <p className="text-4xl mb-3">✅</p>
                  <p className="text-white font-semibold">{files.length} files loaded</p>
                  {detectedStack && (
                    <div className="inline-flex items-center gap-2 mt-2 bg-orange-500/10 border border-orange-500/20 px-4 py-1.5 rounded-full">
                      <span>{STACK_ICONS[detectedStack]}</span>
                      <span className="text-orange-300 text-sm font-semibold">
                        Detected: {STACK_LABELS[detectedStack]} → Next.js 14 + TypeScript
                      </span>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    {files.slice(0, 8).map(f => (
                      <span key={f.name} className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded">{f.name}</span>
                    ))}
                    {files.length > 8 && <span className="text-xs text-slate-600">+{files.length - 8} more</span>}
                  </div>
                </>
              )}
            </div>

            {/* Project selector */}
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
            </div>

            {/* Credits cost */}
            {files.length > 0 && (
              <div className="flex items-center gap-2 bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3 text-sm">
                <span className="text-yellow-400">⚡</span>
                <span className="text-slate-300">Cost: ~{files.length * 2} credits for {files.length} files</span>
              </div>
            )}

            <button
              onClick={handleMigrate}
              disabled={loading || !files.length || !projectId}
              className="btn-primary w-full disabled:opacity-40">
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Migrating...
                </span>
              ) : '⚡ Migrate to TypeScript →'}
            </button>

            {/* Supported stacks */}
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(STACK_ICONS).map(([key, icon]) => (
                <div key={key} className="card py-3 text-center">
                  <p className="text-xl mb-1">{icon}</p>
                  <p className="text-slate-400 text-xs">{STACK_LABELS[key]}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="card text-center space-y-6">
            <div className="w-16 h-16 bg-green-500/20 border border-green-500/30 rounded-full flex items-center justify-center mx-auto">
              <span className="text-3xl">✅</span>
            </div>
            <div>
              <h2 className="text-white font-bold text-xl mb-2">Migration Started!</h2>
              <p className="text-slate-400">Your {files.length} files are being migrated to Next.js 14 + TypeScript. Check your project files in ~2 minutes.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => router.push(`/dashboard/projects/${projectId}/files`)} className="btn-primary flex-1">
                📂 View Files →
              </button>
              <button onClick={() => { setFiles([]); setResult(null); setDetectedStack(null); }} className="btn-secondary">
                Migrate More
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
