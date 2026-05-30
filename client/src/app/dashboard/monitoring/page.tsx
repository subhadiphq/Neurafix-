'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseClient } from '@/lib/supabase';

interface HealthData {
  status: 'healthy' | 'degraded' | 'down' | 'checking';
  latency_ms: number;
  uptime: number;
  last_checked: string;
  checks: Record<string, { status: string; latency_ms?: number }>;
}

interface ProjectMonitor {
  id: string;
  name: string;
  status: string;
  preview_url?: string;
  deployment_url?: string;
  created_at: string;
  health?: HealthData;
}

const STATUS_COLOR: Record<string, string> = {
  healthy:  'text-green-400',
  degraded: 'text-yellow-400',
  down:     'text-red-400',
  checking: 'text-slate-400',
};
const STATUS_BG: Record<string, string> = {
  healthy:  'bg-green-500/10 border-green-500/20',
  degraded: 'bg-yellow-500/10 border-yellow-500/20',
  down:     'bg-red-500/10 border-red-500/20',
  checking: 'bg-slate-800/60 border-slate-700',
};
const STATUS_DOT: Record<string, string> = {
  healthy:  'bg-green-400 shadow-green-400/50',
  degraded: 'bg-yellow-400 animate-pulse',
  down:     'bg-red-400 animate-pulse',
  checking: 'bg-slate-600 animate-pulse',
};

export default function MonitoringPage() {
  const router   = useRouter();
  const supabase = getSupabaseClient();

  const [projects, setProjects] = useState<ProjectMonitor[]>([]);
  const [loading, setLoading]   = useState(true);
  const [checking, setChecking] = useState<Set<string>>(new Set());
  const [session, setSession]   = useState<any>(null);

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }
      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);

      const { data: projs } = await supabase
        .from('projects')
        .select('id, name, status, preview_url, deployment_url, created_at')
        .eq('user_id', user.id)
        .eq('status', 'completed')
        .order('created_at', { ascending: false })
        .limit(20);

      const projectsWithHealth = (projs || []).map(p => ({
        ...p,
        health: { status: 'checking' as const, latency_ms: 0, uptime: 0, last_checked: '', checks: {} },
      }));

      setProjects(projectsWithHealth);
      setLoading(false);

      // Check health for each project
      for (const p of projectsWithHealth) {
        if (p.deployment_url || p.preview_url) checkHealth(p.id, p.deployment_url || p.preview_url!);
      }
    }
    init();
  }, []);

  const checkHealth = async (projectId: string, url: string) => {
    setChecking(prev => new Set([...prev, projectId]));
    try {
      const start = Date.now();
      const res   = await fetch(`${url}/api/health`, {
        signal: AbortSignal.timeout(6000),
      });
      const data    = await res.json();
      const latency = Date.now() - start;

      setProjects(prev => prev.map(p =>
        p.id === projectId
          ? { ...p, health: { ...data, latency_ms: latency, last_checked: new Date().toISOString() } }
          : p
      ));
    } catch {
      setProjects(prev => prev.map(p =>
        p.id === projectId
          ? { ...p, health: { status: 'down', latency_ms: 0, uptime: 0, last_checked: new Date().toISOString(), checks: {} } }
          : p
      ));
    } finally {
      setChecking(prev => { const n = new Set(prev); n.delete(projectId); return n; });
    }
  };

  const runSecurityScan = async (projectId: string) => {
    if (!session) return;
    setProjects(prev => prev.map(p =>
      p.id === projectId ? { ...p, scanning: true } as any : p
    ));
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/advanced/security`,
      {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body:    JSON.stringify({ project_id: projectId }),
      }
    );
    const data = await res.json();
    setProjects(prev => prev.map(p =>
      p.id === projectId ? { ...p, scanning: false, security: data } as any : p
    ));
  };

  const runFinOps = async (projectId: string) => {
    if (!session) return;
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/advanced/finops`,
      {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body:    JSON.stringify({ project_id: projectId }),
      }
    );
    const data = await res.json();
    alert(`FinOps: ${data.recommendations?.length || 0} recommendations. Potential savings: ${data.savings_percent || 0}%. Check project files for full report.`);
  };

  if (loading) return (
    <div className="min-h-screen bg-gray-950 p-8 flex items-center justify-center">
      <div className="w-12 h-12 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">📡 Monitoring</h1>
            <p className="text-slate-400 mt-1">Live health checks for all your deployed projects</p>
          </div>
          <button
            onClick={() => projects.forEach(p => {
              if (p.deployment_url || p.preview_url) checkHealth(p.id, p.deployment_url || p.preview_url!);
            })}
            className="btn-secondary text-sm px-4 py-2">
            🔄 Refresh All
          </button>
        </div>

        {/* Summary stats */}
        {projects.length > 0 && (
          <div className="grid grid-cols-4 gap-4 mb-8">
            {[
              { label: 'Total Projects', value: projects.length, icon: '📦' },
              { label: 'Healthy',  value: projects.filter(p => p.health?.status === 'healthy').length,  icon: '✅' },
              { label: 'Issues',   value: projects.filter(p => p.health?.status === 'down' || p.health?.status === 'degraded').length, icon: '⚠️' },
              { label: 'Avg Latency', value: Math.round(projects.filter(p => p.health?.latency_ms > 0).reduce((s, p) => s + p.health!.latency_ms, 0) / Math.max(1, projects.filter(p => p.health?.latency_ms > 0).length)) + 'ms', icon: '⚡' },
            ].map(stat => (
              <div key={stat.label} className="card text-center">
                <p className="text-3xl mb-1">{stat.icon}</p>
                <p className="text-2xl font-bold text-white">{stat.value}</p>
                <p className="text-slate-500 text-xs mt-0.5">{stat.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Project list */}
        {projects.length === 0 ? (
          <div className="card text-center py-16">
            <p className="text-5xl mb-4">📡</p>
            <p className="text-slate-400 text-lg font-semibold mb-2">No deployed projects yet</p>
            <p className="text-slate-600 text-sm">Complete a build to see health monitoring here</p>
          </div>
        ) : (
          <div className="space-y-4">
            {projects.map(project => {
              const health   = (project as any).health as HealthData;
              const scanning = (project as any).scanning;
              const security = (project as any).security;
              const isChecking = checking.has(project.id);

              return (
                <div key={project.id}
                  className={`card border transition-all ${STATUS_BG[health?.status || 'checking']}`}>
                  <div className="flex items-start justify-between">
                    {/* Left: project info */}
                    <div className="flex items-start gap-4">
                      <div className={`w-3 h-3 rounded-full mt-1.5 shadow-lg flex-shrink-0 ${STATUS_DOT[health?.status || 'checking']}`} />
                      <div>
                        <h3 className="text-white font-bold text-base">{project.name}</h3>
                        <div className="flex items-center gap-3 mt-1">
                          {(project.deployment_url || project.preview_url) && (
                            <a href={project.deployment_url || project.preview_url}
                              target="_blank" rel="noreferrer"
                              className="text-brand-400 text-xs hover:underline">
                              {(project.deployment_url || project.preview_url)?.slice(0, 45)}...
                            </a>
                          )}
                          {!project.deployment_url && !project.preview_url && (
                            <span className="text-slate-600 text-xs">No URL configured</span>
                          )}
                        </div>
                        {/* Health details */}
                        {health && health.status !== 'checking' && (
                          <div className="flex items-center gap-4 mt-2 text-xs">
                            <span className={`font-semibold ${STATUS_COLOR[health.status]}`}>
                              {health.status.toUpperCase()}
                            </span>
                            {health.latency_ms > 0 && (
                              <span className={health.latency_ms > 1000 ? 'text-yellow-400' : 'text-green-400'}>
                                ⚡ {health.latency_ms}ms
                              </span>
                            )}
                            {health.uptime > 0 && (
                              <span className="text-slate-500">
                                🕒 Up {Math.floor(health.uptime / 3600)}h
                              </span>
                            )}
                            {health.last_checked && (
                              <span className="text-slate-600">
                                Checked {new Date(health.last_checked).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            )}
                          </div>
                        )}
                        {/* Checks breakdown */}
                        {health?.checks && Object.keys(health.checks).length > 0 && (
                          <div className="flex gap-2 mt-2">
                            {Object.entries(health.checks).map(([key, val]: [string, any]) => (
                              <span key={key}
                                className={`text-xs px-2 py-0.5 rounded-full ${
                                  val.status === 'ok' ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'
                                }`}>
                                {key}: {val.status}
                              </span>
                            ))}
                          </div>
                        )}
                        {/* Security result */}
                        {security && (
                          <div className={`mt-2 text-xs px-3 py-1.5 rounded-lg inline-flex items-center gap-2 ${
                            security.security_score >= 80 ? 'bg-green-500/10 text-green-400' : 'bg-orange-500/10 text-orange-400'}`}>
                            🔒 Security Score: <strong>{security.security_score}/100</strong>
                            {security.critical_fixed > 0 && ` · ${security.critical_fixed} issues auto-fixed`}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right: actions */}
                    <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                      {isChecking ? (
                        <div className="w-5 h-5 border-2 border-brand-400 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <button
                          onClick={() => checkHealth(project.id, project.deployment_url || project.preview_url || '')}
                          disabled={!project.deployment_url && !project.preview_url}
                          className="btn-secondary text-xs px-3 py-1.5 disabled:opacity-40">
                          Check
                        </button>
                      )}
                      <button
                        onClick={() => runSecurityScan(project.id)}
                        disabled={scanning}
                        className="btn-secondary text-xs px-3 py-1.5 disabled:opacity-40">
                        {scanning ? '🔍...' : '🔒 Scan'}
                      </button>
                      <button
                        onClick={() => runFinOps(project.id)}
                        className="btn-secondary text-xs px-3 py-1.5">
                        💰 FinOps
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Setup instructions */}
        <div className="card mt-8 border-slate-700/50">
          <h3 className="text-white font-semibold mb-3">📋 Setup External Monitoring</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            {[
              { name: 'UptimeRobot', desc: 'Free 50 monitors, 5min checks', url: 'https://uptimerobot.com', icon: '🤖' },
              { name: 'Freshping',   desc: 'Free 50 checks, 1min interval', url: 'https://freshping.io',   icon: '🏓' },
              { name: 'Sentry',      desc: 'Error tracking + performance',  url: 'https://sentry.io',      icon: '🐛' },
              { name: 'Grafana',     desc: 'Advanced metrics dashboard',    url: 'https://grafana.com',    icon: '📊' },
            ].map(tool => (
              <a key={tool.name} href={tool.url} target="_blank" rel="noreferrer"
                className="flex items-start gap-3 p-3 bg-slate-800/50 hover:bg-slate-800 rounded-xl transition-all">
                <span className="text-xl">{tool.icon}</span>
                <div>
                  <p className="text-white font-medium">{tool.name}</p>
                  <p className="text-slate-500 text-xs">{tool.desc}</p>
                </div>
              </a>
            ))}
          </div>
          <p className="text-slate-600 text-xs mt-3">
            Point your uptime monitor to: <code className="bg-slate-800 px-1.5 py-0.5 rounded text-brand-300">https://your-api.vercel.app/api/health</code>
          </p>
        </div>
      </div>
    </div>
  );
}
