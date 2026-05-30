'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';

const USE_CASES = [
  { id: 'customer_support',  icon: '💬', label: 'Customer Support Bot',   desc: 'Answer FAQs from your docs' },
  { id: 'document_search',   icon: '🔍', label: 'Document Search',        desc: 'Semantic search over PDFs' },
  { id: 'knowledge_base',    icon: '📚', label: 'Internal Knowledge Base', desc: 'Team wiki with AI search' },
  { id: 'product_assistant', icon: '🛍️', label: 'Product Assistant',      desc: 'Help users find products' },
  { id: 'legal_assistant',   icon: '⚖️', label: 'Legal Doc Assistant',    desc: 'Query contracts and policies' },
  { id: 'custom',            icon: '⚙️', label: 'Custom Use Case',        desc: 'Describe your own use case' },
];
const DATA_SOURCES = [
  { id: 'documents', icon: '📄', label: 'Documents / PDFs' },
  { id: 'database',  icon: '🗄️', label: 'Database Records' },
  { id: 'website',   icon: '🌐', label: 'Website / URLs'   },
  { id: 'api',       icon: '🔌', label: 'External API'     },
];

export default function RAGPage() {
  const router   = useRouter();
  const supabase = getSupabaseClient();
  const [projects,    setProjects]    = useState<any[]>([]);
  const [projectId,   setProjectId]   = useState('');
  const [useCase,     setUseCase]     = useState('');
  const [customUseCase, setCustom]   = useState('');
  const [dataSource,  setDataSource]  = useState('documents');
  const [loading,     setLoading]     = useState(false);
  const [done,        setDone]        = useState(false);
  const [session,     setSession]     = useState<any>(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }
      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);
      const { data: projs } = await supabase.from('projects').select('id, name')
        .eq('user_id', user.id).order('created_at', { ascending: false }).limit(20);
      setProjects(projs || []);
    }
    load();
  }, []);

  const handleBuild = async () => {
    const finalUseCase = useCase === 'custom' ? customUseCase : useCase;
    if (!projectId || !finalUseCase) { toast.error('Select a project and use case'); return; }

    setLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/enterprise/rag`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({ project_id: projectId, use_case: finalUseCase, data_source: dataSource }),
        }
      );
      const data = await res.json();
      if (data.success) { setDone(true); toast.success('🧠 RAG system building!'); }
      else toast.error(data.error);
    } catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-violet-500/20 border border-violet-500/30 rounded-2xl flex items-center justify-center mx-auto mb-4 text-3xl">🧠</div>
          <h1 className="text-3xl font-bold text-white mb-2">RAG Builder</h1>
          <p className="text-slate-400">Add AI-powered knowledge base + chat to any project in minutes</p>
        </div>

        {!done ? (
          <div className="space-y-6">
            {/* Project */}
            <div className="card">
              <label className="text-slate-400 text-sm font-medium block mb-3">Select Project</label>
              <select value={projectId} onChange={e => setProjectId(e.target.value)} className="input-field w-full">
                <option value="">Choose a project...</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>

            {/* Use Case */}
            <div className="card">
              <label className="text-slate-400 text-sm font-medium block mb-3">What will this AI do?</label>
              <div className="grid grid-cols-2 gap-2">
                {USE_CASES.map(uc => (
                  <button key={uc.id} onClick={() => setUseCase(uc.id)}
                    className={`p-3 rounded-xl border text-left transition-all ${useCase === uc.id ? 'border-violet-500 bg-violet-500/10' : 'border-slate-700 hover:border-slate-600'}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span>{uc.icon}</span>
                      <span className="text-white text-sm font-semibold">{uc.label}</span>
                    </div>
                    <p className="text-slate-500 text-xs">{uc.desc}</p>
                  </button>
                ))}
              </div>
              {useCase === 'custom' && (
                <input value={customUseCase} onChange={e => setCustom(e.target.value)}
                  placeholder="Describe your use case..." className="input-field w-full mt-3" />
              )}
            </div>

            {/* Data Source */}
            <div className="card">
              <label className="text-slate-400 text-sm font-medium block mb-3">Data Source</label>
              <div className="grid grid-cols-2 gap-2">
                {DATA_SOURCES.map(ds => (
                  <button key={ds.id} onClick={() => setDataSource(ds.id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-sm font-medium transition-all ${dataSource === ds.id ? 'border-violet-500 bg-violet-500/10 text-white' : 'border-slate-700 text-slate-400 hover:border-slate-600'}`}>
                    <span className="text-lg">{ds.icon}</span>{ds.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Cost */}
            <div className="flex items-center gap-2 bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3 text-sm">
              <span className="text-yellow-400">⚡</span>
              <span className="text-slate-300">Cost: ~8 credits · Includes: vector DB schema, API routes, chat widget</span>
            </div>

            <button onClick={handleBuild} disabled={loading || !projectId || !useCase}
              className="btn-primary w-full disabled:opacity-40 text-base py-3">
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />Building RAG System...
                </span>
              ) : '🧠 Build RAG System →'}
            </button>
          </div>
        ) : (
          <div className="card text-center space-y-5">
            <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto text-3xl">✅</div>
            <div>
              <h2 className="text-white font-bold text-xl mb-2">RAG System Building!</h2>
              <p className="text-slate-400 text-sm">Vector DB schema, API routes, and chat widget are being generated (~1 min).</p>
            </div>
            <div className="bg-slate-800/60 rounded-xl p-4 text-left text-sm space-y-2">
              {['Run supabase/migrations/007_rag_vectors.sql in Supabase', 'Register /api/rag route in api/src/index.ts', 'Add <RAGChatWidget> to any page', 'Ingest documents via POST /api/rag/ingest'].map((s, i) => (
                <div key={i} className="flex gap-2 text-slate-300"><span className="text-violet-400 font-bold">{i+1}.</span>{s}</div>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => router.push(`/dashboard/projects/${projectId}/files`)} className="btn-primary flex-1">📂 View Files →</button>
              <button onClick={() => { setDone(false); setProjectId(''); setUseCase(''); }} className="btn-secondary">Build Another</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
