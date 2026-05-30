'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';

const PROJECT_TYPES = [
  { value: 'web', label: '🌐 Web App', desc: 'Next.js full-stack web application' },
  { value: 'mobile', label: '📱 Mobile App', desc: 'React Native (Expo) mobile app' },
  { value: 'fullstack', label: '⚡ Full-Stack', desc: 'Web + API + Database complete system' },
  { value: 'api', label: '🔌 API Only', desc: 'REST API backend only' },
  { value: 'cross_platform', label: '🚀 Cross-Platform', desc: 'Web + Mobile simultaneously (Enterprise)' },
];

const EXAMPLE_PROMPTS = [
  'Build a SaaS platform for restaurant bookings with Razorpay payments, admin dashboard, and WhatsApp notifications',
  'Create an e-commerce store with product catalog, cart, UPI/card payments, order tracking, and GST invoices',
  'Build a CRM system for a sales team with lead tracking, follow-up reminders, and analytics dashboard',
  'Create a multi-tenant SaaS for school management with student records, fee collection, and parent portal',
];

export default function NewProjectPage() {
  const router = useRouter();
  const supabase = getSupabaseClient();
  const [prompt, setPrompt] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectType, setProjectType] = useState('web');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) router.push('/auth/login');
      setUser(user);
    });
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) { toast.error('Describe what you want to build'); return; }
    setLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push('/auth/login'); return; }

      // Step 1: Create project
      const createRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ name: projectName || `My ${projectType} project`, prompt, project_type: projectType }),
      });

      const { project, error } = await createRes.json();
      if (error) { toast.error(error); setLoading(false); return; }

      // Step 2: Trigger build
      await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/build/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ project_id: project.id, prompt }),
      });

      toast.success('Build started! Watching agents work...');
      router.push(`/dashboard/projects/${project.id}`);

    } catch (err: any) {
      toast.error(err.message || 'Something went wrong');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 ml-64 p-8">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">✨ New Project</h1>
          <p className="text-slate-400">Describe what you want to build. NeuraFix will handle the rest.</p>
        </div>

        <form onSubmit={handleCreate} className="space-y-6">
          {/* Project Type */}
          <div>
            <label className="block text-slate-300 font-medium mb-3">Project Type</label>
            <div className="grid grid-cols-1 gap-2">
              {PROJECT_TYPES.map((type) => (
                <button key={type.value} type="button"
                  onClick={() => setProjectType(type.value)}
                  className={`text-left px-4 py-3 rounded-xl border transition-all ${
                    projectType === type.value
                      ? 'border-brand-500 bg-brand-500/10 text-white'
                      : 'border-slate-700 bg-slate-800/50 text-slate-400 hover:border-slate-600'
                  }`}>
                  <span className="font-medium">{type.label}</span>
                  <span className="text-sm ml-2 opacity-70">{type.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Project Name */}
          <div>
            <label className="block text-slate-300 font-medium mb-2">Project Name (optional)</label>
            <input type="text" value={projectName} onChange={e => setProjectName(e.target.value)}
              placeholder="My Awesome App" className="input-field" />
          </div>

          {/* Prompt */}
          <div>
            <label className="block text-slate-300 font-medium mb-2">Describe Your Project *</label>
            <textarea value={prompt} onChange={e => setPrompt(e.target.value)}
              rows={6} required
              placeholder="Build a SaaS platform for..."
              className="input-field resize-none" />
            <p className="text-slate-600 text-xs mt-1">Be specific — include features, payments needed, target users.</p>
          </div>

          {/* Example prompts */}
          <div>
            <p className="text-slate-500 text-sm mb-2">💡 Examples:</p>
            <div className="space-y-2">
              {EXAMPLE_PROMPTS.map((ex, i) => (
                <button key={i} type="button" onClick={() => setPrompt(ex)}
                  className="w-full text-left text-xs text-slate-500 hover:text-slate-300 bg-slate-900 hover:bg-slate-800 px-3 py-2 rounded-lg transition-all border border-slate-800">
                  {ex}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" disabled={loading || !prompt.trim()}
            className="btn-primary w-full text-lg py-4 disabled:opacity-50 disabled:cursor-not-allowed">
            {loading ? (
              <span className="flex items-center justify-center gap-3">
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Starting agents...
              </span>
            ) : '🚀 Start Building →'}
          </button>
        </form>
      </div>
    </div>
  );
}
