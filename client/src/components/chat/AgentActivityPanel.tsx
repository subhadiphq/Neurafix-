'use client';
import Link from 'next/link';

interface AgentRun {
  id: string;
  agent_name: string;
  agent_layer: string;
  status: string;
  credits_consumed: number;
  retry_count: number;
  model_used?: string;
  started_at?: string;
  completed_at?: string;
}

const AGENT_ICON: Record<string, string> = {
  intent_analyzer: '🔍', product_manager: '📋', architect: '🏗️',
  frontend: '🎨', backend: '⚙️', database: '🗄️',
  qa: '🧪', self_healing: '🔧', deployment: '🚀',
  indian_integration: '🇮🇳', security: '🔒', monitoring: '📡',
};
const STATUS_DOT: Record<string, string> = {
  queued: 'bg-slate-600', running: 'bg-blue-400 animate-pulse',
  completed: 'bg-green-400', failed: 'bg-red-400',
  retrying: 'bg-orange-400 animate-pulse', skipped: 'bg-slate-700',
};
const PHASE_ORDER = ['intent_analyzer','product_manager','architect','frontend','backend','database','qa','self_healing','deployment'];
const PHASE_GROUP: Record<string, string> = {
  intent_analyzer: 'Planning', product_manager: 'Planning', architect: 'Planning',
  frontend: 'Building', backend: 'Building', database: 'Building',
  qa: 'Testing', self_healing: 'Healing', deployment: 'Deploying',
};

export default function AgentActivityPanel({
  agentRuns, projectId, isBuilding,
}: {
  agentRuns: AgentRun[];
  projectId: string | null;
  isBuilding: boolean;
}) {
  const completed   = agentRuns.filter(r => r.status === 'completed').length;
  const total       = agentRuns.length;
  const progress    = total > 0 ? Math.round((completed / total) * 100) : 0;
  const totalCredits = agentRuns.reduce((s, r) => s + Number(r.credits_consumed || 0), 0);
  const running     = agentRuns.find(r => r.status === 'running' || r.status === 'retrying');

  // Group by phase
  const grouped: Record<string, AgentRun[]> = {};
  for (const run of agentRuns) {
    const phase = PHASE_GROUP[run.agent_name] || 'Other';
    if (!grouped[phase]) grouped[phase] = [];
    grouped[phase].push(run);
  }

  return (
    <div className="w-72 border-l border-slate-800 bg-slate-900/60 flex flex-col flex-shrink-0 overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800">
        <div className="flex items-center justify-between mb-2">
          <span className="text-white font-semibold text-sm">🤖 Agents</span>
          {isBuilding && (
            <div className="flex gap-1">
              <span className="w-1.5 h-1.5 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '100ms' }} />
              <span className="w-1.5 h-1.5 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '200ms' }} />
            </div>
          )}
        </div>

        {/* Progress bar */}
        {total > 0 && (
          <>
            <div className="w-full bg-slate-800 rounded-full h-1.5 mb-1.5">
              <div className="bg-gradient-to-r from-brand-500 to-teal-500 h-1.5 rounded-full transition-all duration-700"
                style={{ width: `${progress}%` }} />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{completed}/{total} agents done</span>
              <span>⚡{totalCredits.toFixed(1)} credits</span>
            </div>
          </>
        )}

        {running && (
          <div className="mt-2 text-xs text-brand-300 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse flex-shrink-0" />
            {running.agent_name.replace(/_/g, ' ')} running...
          </div>
        )}
      </div>

      {/* Agent list */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-3">
        {['Planning', 'Building', 'Testing', 'Healing', 'Deploying'].map(phase => {
          const phaseRuns = grouped[phase];
          if (!phaseRuns || phaseRuns.length === 0) return null;

          return (
            <div key={phase}>
              <p className="text-slate-600 text-xs font-semibold uppercase tracking-wider mb-1.5 px-1">{phase}</p>
              <div className="space-y-1">
                {phaseRuns.map(run => {
                  const dur = run.completed_at && run.started_at
                    ? Math.round((new Date(run.completed_at).getTime() - new Date(run.started_at).getTime()) / 1000)
                    : null;

                  return (
                    <div key={run.id}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-all ${
                        run.status === 'running' || run.status === 'retrying'
                          ? 'bg-blue-500/10 border border-blue-500/20'
                          : run.status === 'completed'
                          ? 'bg-green-500/5 border border-green-500/10'
                          : run.status === 'failed'
                          ? 'bg-red-500/10 border border-red-500/20'
                          : 'bg-slate-800/30 border border-transparent'
                      }`}>
                      <span className="text-base flex-shrink-0">{AGENT_ICON[run.agent_name] || '🤖'}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-xs font-medium truncate">
                          {run.agent_name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </p>
                        {run.status === 'retrying' && (
                          <p className="text-orange-400 text-xs">Retry {run.retry_count}</p>
                        )}
                        {run.model_used && run.status === 'running' && (
                          <p className="text-slate-600 text-xs truncate">{run.model_used.split('/').pop()?.slice(0, 18)}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {dur !== null && <span className="text-slate-600 text-xs">{dur}s</span>}
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_DOT[run.status] || STATUS_DOT.queued}`} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {agentRuns.length === 0 && (
          <div className="text-center py-8 text-slate-600 text-xs">
            <p className="text-3xl mb-2">🤖</p>
            <p>Agents will appear<br/>once build starts</p>
          </div>
        )}
      </div>

      {/* Footer */}
      {projectId && (
        <div className="px-3 py-3 border-t border-slate-800">
          <Link href={`/dashboard/projects/${projectId}`}
            className="w-full block text-center text-xs text-brand-400 hover:text-brand-300 transition-colors py-1">
            View full project details →
          </Link>
        </div>
      )}
    </div>
  );
}
