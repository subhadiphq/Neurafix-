'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase';
import CreditsBadge from '@/components/billing/CreditsBadge';

const NAV = [
  { href: '/dashboard/magic',      icon: '✨', label: 'Magic Mode',         badge: 'NEW' },
  { href: '/dashboard',            icon: '🏠', label: 'Dashboard'           },
  { href: '/dashboard/new',        icon: '🚀', label: 'New Project'         },
  { href: '/dashboard/evolve',     icon: '🔄', label: 'Evolve Project'      },
  { href: '/dashboard/team',       icon: '👥', label: 'Team'                },
  { href: '/dashboard/ide',        icon: '💻', label: 'Pro IDE'             },
  { href: '/dashboard/rag',        icon: '🧠', label: 'RAG Builder'         },
  { href: '/dashboard/mobile',     icon: '📱', label: 'Mobile App'          },
  { href: '/dashboard/figma',      icon: '🎨', label: 'Figma → Code'        },
  { href: '/dashboard/legacy',     icon: '⚡', label: 'Legacy Migration'    },
  { href: '/dashboard/monitoring', icon: '📡', label: 'Monitoring'          },
  { href: '/gallery',              icon: '🌟', label: 'Gallery'             },
  { href: '/dashboard/billing',    icon: '💳', label: 'Billing'             },
  { href: '/dashboard/credits',    icon: '⚡', label: 'Credits'             },
];

export default function DashboardSidebar() {
  const pathname = usePathname();
  const supabase = getSupabaseClient();
  const [profile, setProfile] = useState<any>(null);
  const [unread, setUnread]   = useState(0);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      setProfile(data);
      const { count } = await supabase.from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id).eq('is_read', false);
      setUnread(count || 0);
    }
    load();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-slate-900 border-r border-slate-800 flex flex-col z-40">
      {/* Logo */}
      <Link href="/dashboard/magic" className="flex items-center gap-3 px-5 py-5 border-b border-slate-800 hover:bg-slate-800/30 transition-colors">
        <div className="w-8 h-8 bg-gradient-to-br from-brand-500 to-teal-500 rounded-xl flex items-center justify-center flex-shrink-0">
          <span className="text-white font-bold text-sm">N</span>
        </div>
        <div>
          <p className="text-white font-bold text-sm leading-tight">NeuraFix</p>
          <p className="text-slate-500 text-xs">AI Software Factory</p>
        </div>
      </Link>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {NAV.map(item => (
          <Link key={item.href} href={item.href}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
              isActive(item.href)
                ? 'bg-brand-500/15 text-white border border-brand-500/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}>
            <span className="text-base">{item.icon}</span>
            <span>{item.label}</span>
            {item.badge && (
              <span className="ml-auto bg-brand-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                {item.badge}
              </span>
            )}
          </Link>
        ))}

        {/* Notifications */}
        <Link href="/dashboard/notifications"
          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
            pathname === '/dashboard/notifications'
              ? 'bg-brand-500/15 text-white border border-brand-500/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}>
          <span className="text-base">🔔</span>
          <span>Notifications</span>
          {unread > 0 && (
            <span className="ml-auto bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Link>
      </nav>

      {/* Bottom section */}
      <div className="px-3 pb-4 space-y-3 border-t border-slate-800 pt-4">
        {/* Credits badge */}
        <CreditsBadge />

        {/* Plan badge */}
        {profile && (
          <Link href="/dashboard/billing"
            className="flex items-center gap-2 px-3 py-2 bg-slate-800/60 hover:bg-slate-800 rounded-xl transition-all">
            <span className="text-sm">
              {profile.plan === 'free' ? '🆓' :
               profile.plan === 'starter' ? '⭐' :
               profile.plan === 'builder' ? '🔥' : '💎'}
            </span>
            <span className="text-slate-300 text-xs font-semibold capitalize">{profile.plan} Plan</span>
            {profile.plan === 'free' && (
              <span className="ml-auto text-brand-400 text-xs font-bold">Upgrade →</span>
            )}
          </Link>
        )}

        {/* User info */}
        {profile && (
          <div className="flex items-center gap-3 px-3 py-2">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="w-8 h-8 rounded-full" />
            ) : (
              <div className="w-8 h-8 bg-brand-500/30 rounded-full flex items-center justify-center">
                <span className="text-brand-300 text-xs font-bold">
                  {(profile.full_name || profile.email || 'U')[0].toUpperCase()}
                </span>
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-white text-xs font-medium truncate">{profile.full_name || 'User'}</p>
              <p className="text-slate-500 text-xs truncate">{profile.email}</p>
            </div>
            <button onClick={handleSignOut} className="text-slate-600 hover:text-red-400 text-xs transition-colors flex-shrink-0" title="Sign out">
              ⎋
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
