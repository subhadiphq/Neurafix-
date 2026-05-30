'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getSupabaseClient } from '@/lib/supabase';
import { Project, AgentRun } from '@/types';

const STATUS_ICON: Record<string, string> = {
  queued: '⏳', running: '⚡', completed: '✅',
  failed: '❌', retrying: '🔄', skipped: '⏭️',
};
const STATUS_COLOR: Record<string, string> = {
  queued: 'text-slate-400', running: 'text-blue-400 animate-pulse',
  completed: 'text-green-400', failed: 'text-red-400',
  retrying: 'text-orange-400 animate-pulse', skipped: 'text-slate-500',
};
const PROJECT_STATUS_COLOR: Record<string, string> = {
  pending: 'text-slate-400', planning: 'text-purple-400', building: 'text-blue-400',
  testing: 'text-yellow-400', healing: 'text-orange-400', deploying: 'text-teal-400',
  completed: 'text-green-400', failed: 'text-red-400',
};
const AGENT_DESC: Record<string, string> = {
  intent_analyzer: 'Understanding your request...',
  product_manager: 'Creating product plan & feature list...',
  architect: 'Designing system architecture...',
  frontend: 'Writing frontend code (React/Next.js)...',
  backend: 'Building API & business logic...',
  database: 'Designing database schema...',
  qa: 'Running quality checks on code...',
  self_healing: 'Auto-fixing bugs — Self-Healing Loop active...',
  deployment: 'Preparing deployment configuration...',
};
const PHASE_LABEL: Record<string, string> = {
  intent_analyzer: 'Planning', product_manager: 'Planning', architect: 'Planning',
  frontend: 'Building', backend: 'Building', database: 'Building',
  qa: 'Testing', self_healing: 'Healing', deployment: 'Deploying',
};
const PHASE_COLOR: Record<string, string> = {
  Planning: 'bg-purple-500/10 border-purple-500/20 text-purple-400',
  Building: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
  Testing: 'bg-yellow-500/10 border-yellow-500/20 text-yellow-400',
  Healing: 'bg-orange-500/10 border-orange-500/20 text-orange-400',
  Deploying: 'bg-teal-500/10 border-teal-500/20 text-teal-400',
};

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = getSupabaseClient();
  const [project, setProject] = useState<Project | null>(null);
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const projectId = params.id as string;
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }
      const { data: proj } = await supabase.from('projects').select('*').eq('id', projectId).eq('user_id', user.id).single();
      if (!proj) { router.push('/dashboard'); return; }
      setProject(proj);
      const { data: runs } = await supabase.from('agent_runs').select('*').eq('project_id', projectId).order('created_at', { ascending: true });
      setAgentRuns(runs || []);
      setLoading(false);
    }
    load();

    const projectSub = supabase.channel(`project:${projectId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'projects', filter: `id=eq.${projectId}` },
        (payload) => setProject(prev => prev ? { ...prev, ...payload.new } : payload.new as Project))
      .subscribe();

    const agentSub = supabase.channel(`agents:${projectId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agent_runs', filter: `project_id=eq.${projectId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') setAgentRuns(prev => [...prev, payload.new as AgentRun]);
          else if (payload.eventType === 'UPDATE') setAgentRuns(prev => prev.map(r => r.id === (payload.new as AgentRun).id ? payload.new as AgentRun : r));
        })
      .subscribe();

    return () => { supabase.removeChannel(projectSub); supabase.removeChannel(agentSub); };
  }, [params.id]);

  if (loading) return (
    <div className="min-h-screen bg-gray-950 ml-64 flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-400">Loading project...</p>
      </div>
    </div>
  );

  if (!project) return null;

  const isActive = ['planning', 'building', 'testing', 'healing', 'deploying'].includes(project.status);
  const completed = agentRuns.filter(r => r.status === 'completed').length;
  const progress = agentRuns.length > 0 ? Math.round((completed / agentRuns.length) * 100) : 0;
  const runningAgent = agentRuns.find(r => r.status === 'running' || r.status === 'retrying');
  const totalCredits = agentRuns.reduce((s, r) => s + Number(r.credits_consumed || 0), 0);

  const grouped: Record<string, AgentRun[]> = {};
  for (const run of agentRuns) {
    const phase = PHASE_LABEL[run.agent_name] || 'Other';
    if (!grouped[phase]) grouped[phase] = [];
    grouped[phase].push(run);
  }

  return (
    <div className="min-h-screen bg-gray-950 ml-64 p-8">
      <div className="flex items-start justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold text-white">{project.name}</h1>
            <span className={`text-sm font-semibold ${PROJECT_STATUS_COLOR[project.status]}`}>
              {isActive && <span className="inline-block w-2 h-2 rounded-full bg-current mr-1.5 animate-pulse" />}
              {project.status.toUpperCase()}
            </span>
          </div>
          <p className="text-slate-500 text-sm max-w-xl">{project.prompt}</p>
          <div className="flex items-center gap-4 mt-2 text-xs text-slate-600">
            <span>⚡ {totalCredits.toFixed(1)} credits</span>
            <span>🔧 {project.heal_count} heals</span>
            <span>✅ {completed}/{agentRuns.length} agents</span>
          </div>
        </div>
        <div className="flex gap-3">
          {project.status === 'completed' && (
            <Link href={`/dashboard/projects/${project.id}/files`} className="btn-secondary text-sm px-4 py-2">📂 Files</Link>
          )}
          {project.preview_url && (
            <a href={project.preview_url} target="_blank" rel="noreferrer" className="btn-secondary text-sm px-4 py-2">🔗 Preview</a>
          )}
        </div>
      </div>

      {isActive && (
        <div className="card mb-6 border-brand-500/30 bg-brand-500/5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-4 h-4 border-2 border-brand-400 border-t-transparent rounded-full animate-spin" />
              <span className="text-white font-semibold">
                {runningAgent ? AGENT_DESC[runningAgent.agent_name] || 'Working...' : 'Preparing...'}
              </span>
            </div>
            <span className="text-brand-400 font-bold text-lg">{progress}%</span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-2.5">
            <div className="bg-gradient-to-r from-brand-500 to-teal-500 h-2.5 rounded-full transition-all duration-700" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {project.status === 'completed' && (
        <div className="card mb-6 border-green-500/30 bg-green-500/5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-green-400 font-bold text-lg mb-1">✅ Build Complete!</h3>
              <p className="text-slate-400 text-sm">{completed} agents • {totalCredits.toFixed(0)} credits • {project.heal_count} heals</p>
            </div>
            <Link href={`/dashboard/projects/${project.id}/files`} className="btn-primary">📂 View All Files →</Link>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {['Planning', 'Building', 'Testing', 'Healing', 'Deploying'].map(phase => {
          const phaseRuns = grouped[phase];
          if (!phaseRuns || phaseRuns.length === 0) return null;
          return (
            <div key={phase} className="card">
              <div className={`text-xs font-bold uppercase tracking-wider mb-3 inline-flex items-center gap-2 px-3 py-1 rounded-full border ${PHASE_COLOR[phase]}`}>{phase}</div>
              <div className="space-y-2">
                {phaseRuns.map((run) => {
                  const dur = run.completed_at && run.started_at
                    ? Math.round((new Date(run.completed_at).getTime() - new Date(run.started_at).getTime()) / 1000) : null;
                  return (
                    <div key={run.id} className={`flex items-center justify-between px-4 py-3 rounded-xl border transition-all ${
                      run.status === 'running' || run.status === 'retrying' ? 'border-blue-500/40 bg-blue-500/5' :
                      run.status === 'completed' ? 'border-green-500/20 bg-slate-900/40' :
                      run.status === 'failed' ? 'border-red-500/20 bg-red-500/5' : 'border-slate-800 bg-slate-900/20'}`}>
                      <div className="flex items-center gap-3">
                        <span className="text-lg">{STATUS_ICON[run.status]}</span>
                        <div>
                          <p className={`font-medium text-sm ${STATUS_COLOR[run.status]}`}>
                            {run.agent_name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())} Agent
                          </p>
                          {run.status === 'retrying' && <p className="text-orange-400 text-xs">Retry {run.retry_count}/{run.max_retries}</p>}
                          {run.error_message && <p className="text-red-400 text-xs truncate max-w-xs">{run.error_message}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-600">
                        {run.credits_consumed > 0 && <span className="text-yellow-600">⚡{Number(run.credits_consumed).toFixed(1)}</span>}
                        {run.model_used && <span className="hidden sm:block bg-slate-800 px-2 py-0.5 rounded">{run.model_used.split('/').pop()?.slice(0, 20)}</span>}
                        {dur !== null && <span>{dur}s</span>}
                        {(run.status === 'running' || run.status === 'retrying') && (
                          <div className="w-4 h-4 border border-blue-400 border-t-transparent rounded-full animate-spin" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        {agentRuns.length === 0 && (
          <div className="card text-center py-12">
            <p className="text-4xl mb-3">🚀</p>
            <p className="text-slate-500">Agents will appear here once build starts...</p>
          </div>
        )}
      </div>
    </div>
  );
}
