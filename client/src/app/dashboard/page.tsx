'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';
import { Profile, Project } from '@/types';

export default function DashboardPage() {
  const router = useRouter();
  const supabase = getSupabaseClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }

      const [{ data: prof }, { data: projs }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        supabase.from('projects').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
      ]);

      setProfile(prof);
      setProjects(projs || []);
      setLoading(false);
    }
    load();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400">Loading NeuraFix...</p>
        </div>
      </div>
    );
  }

  const planColors: Record<string, string> = {
    free: 'text-slate-400 bg-slate-800',
    starter: 'text-blue-400 bg-blue-500/10',
    builder: 'text-green-400 bg-green-500/10',
    ai_builder: 'text-purple-400 bg-purple-500/10',
    business: 'text-orange-400 bg-orange-500/10',
    enterprise: 'text-yellow-400 bg-yellow-500/10',
  };

  const statusColors: Record<string, string> = {
    pending: 'text-slate-400',
    building: 'text-blue-400',
    testing: 'text-yellow-400',
    healing: 'text-orange-400',
    completed: 'text-green-400',
    failed: 'text-red-400',
  };

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-slate-900/80 border-r border-slate-800 p-6 flex flex-col">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm">NF</span>
          </div>
          <span className="text-white font-bold text-xl">NeuraFix</span>
        </div>

        <nav className="flex-1 space-y-1">
          {[
            { label: 'Dashboard', href: '/dashboard', icon: '🏠' },
            { label: 'New Project', href: '/dashboard/new', icon: '✨' },
            { label: 'Projects', href: '/dashboard/projects', icon: '📁' },
            { label: 'Credits', href: '/dashboard/credits', icon: '⚡' },
            { label: 'Billing', href: '/dashboard/billing', icon: '💳' },
            { label: 'Settings', href: '/dashboard/settings', icon: '⚙️' },
          ].map((item) => (
            <Link key={item.href} href={item.href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-all text-sm">
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        {/* User info */}
        <div className="border-t border-slate-800 pt-4 mt-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 bg-brand-500/20 rounded-full flex items-center justify-center">
              <span className="text-brand-300 font-bold text-sm">
                {profile?.full_name?.charAt(0).toUpperCase() || 'U'}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm font-medium truncate">{profile?.full_name}</p>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${planColors[profile?.plan || 'free']}`}>
                {profile?.plan?.toUpperCase()}
              </span>
            </div>
          </div>
          <button onClick={handleSignOut} className="w-full text-left text-slate-500 hover:text-red-400 text-sm transition-colors px-3 py-1">
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="ml-64 p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Welcome back, {profile?.full_name?.split(' ')[0]} 👋
            </h1>
            <p className="text-slate-400 text-sm mt-1">Build something amazing today.</p>
          </div>
          <Link href="/dashboard/new" className="btn-primary">
            + New Project
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Credits Left', value: profile?.credits || 0, icon: '⚡', color: 'text-yellow-400' },
            { label: 'Total Projects', value: projects.length, icon: '📁', color: 'text-blue-400' },
            { label: 'Credits Used', value: profile?.total_credits_used || 0, icon: '📊', color: 'text-purple-400' },
            { label: 'Your Plan', value: profile?.plan?.toUpperCase() || 'FREE', icon: '🏆', color: 'text-green-400' },
          ].map((stat) => (
            <div key={stat.label} className="card">
              <div className="flex items-center justify-between mb-2">
                <span className="text-slate-400 text-sm">{stat.label}</span>
                <span className="text-xl">{stat.icon}</span>
              </div>
              <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Referral Banner */}
        {profile?.referral_code && (
          <div className="card border-brand-500/30 mb-8 bg-brand-500/5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-white font-semibold mb-1">🎁 Refer & Earn</h3>
                <p className="text-slate-400 text-sm">Share your link. Each signup = +50 credits for you!</p>
              </div>
              <div className="flex items-center gap-3">
                <code className="bg-slate-800 px-3 py-2 rounded-lg text-brand-300 text-sm">
                  neurafix.ai/ref/{profile.referral_code}
                </code>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/auth/signup?ref=${profile.referral_code}`);
                    toast.success('Referral link copied!');
                  }}
                  className="btn-secondary text-sm px-4 py-2"
                >
                  Copy
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Recent Projects */}
        <div>
          <h2 className="text-white font-bold text-lg mb-4">Recent Projects</h2>
          {projects.length === 0 ? (
            <div className="card text-center py-16">
              <p className="text-slate-500 text-4xl mb-4">🚀</p>
              <p className="text-white font-semibold mb-2">No projects yet</p>
              <p className="text-slate-400 text-sm mb-6">Describe what you want to build and NeuraFix will handle the rest.</p>
              <Link href="/dashboard/new" className="btn-primary">Start Your First Project</Link>
            </div>
          ) : (
            <div className="grid gap-4">
              {projects.map((project) => (
                <div key={project.id} className="card flex items-center justify-between hover:border-slate-700 transition-colors">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="text-white font-semibold">{project.name}</h3>
                      <span className={`text-xs font-medium ${statusColors[project.status]}`}>
                        ● {project.status}
                      </span>
                    </div>
                    <p className="text-slate-500 text-sm truncate max-w-lg">{project.prompt}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-slate-600">
                      <span>⚡ {project.credits_used} credits</span>
                      <span>🔧 {project.heal_count} heals</span>
                      <span>{new Date(project.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex gap-2 ml-4">
                    {project.preview_url && (
                      <a href={project.preview_url} target="_blank" rel="noreferrer"
                        className="btn-secondary text-sm px-4 py-2">Preview</a>
                    )}
                    <Link href={`/dashboard/projects/${project.id}`} className="btn-primary text-sm px-4 py-2">
                      Open
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
