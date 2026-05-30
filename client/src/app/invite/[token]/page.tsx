'use client';
import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { getSupabaseClient } from '@/lib/supabase';
import toast from 'react-hot-toast';

export default function InvitePage() {
  const router   = useRouter();
  const params   = useParams();
  const token    = params.token as string;
  const supabase = getSupabaseClient();

  const [status,  setStatus]  = useState<'loading' | 'ready' | 'accepting' | 'done' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [user,    setUser]    = useState<any>(null);
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    async function load() {
      const { data: { user: u } } = await supabase.auth.getUser();
      const { data: { session: sess } } = await supabase.auth.getSession();
      setUser(u);
      setSession(sess);
      setStatus(u ? 'ready' : 'ready'); // show page regardless — let them sign in if needed
    }
    load();
  }, []);

  const acceptInvite = async () => {
    if (!user || !session) {
      // Save token to localStorage and redirect to login
      localStorage.setItem('pendingInviteToken', token);
      router.push(`/auth/login?redirect=/invite/${token}`);
      return;
    }

    setStatus('accepting');
    try {
      const res  = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/team/accept/${token}`,
        { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}` } }
      );
      const data = await res.json();

      if (data.success) {
        setStatus('done');
        setMessage(data.message);
        toast.success('Welcome to the workspace! 🎉');
        setTimeout(() => router.push('/dashboard/team'), 2000);
      } else {
        setStatus('error');
        setMessage(data.error || 'Failed to accept invite');
      }
    } catch (err: any) {
      setStatus('error');
      setMessage(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-gradient-to-br from-brand-500 to-teal-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg shadow-brand-500/30">
            <span className="text-white font-black text-2xl">N</span>
          </div>
          <h1 className="text-white font-bold text-2xl">NeuraFix</h1>
        </div>

        <div className="card text-center space-y-6">
          {status === 'loading' && (
            <div className="w-10 h-10 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
          )}

          {(status === 'ready' || status === 'accepting') && (
            <>
              <div className="w-16 h-16 bg-brand-500/20 border border-brand-500/30 rounded-full flex items-center justify-center mx-auto text-3xl">
                👥
              </div>
              <div>
                <h2 className="text-white font-bold text-xl mb-2">You've been invited!</h2>
                <p className="text-slate-400 text-sm">
                  Someone invited you to join their NeuraFix workspace. Accept to collaborate on AI-built projects.
                </p>
              </div>

              {!user ? (
                <div className="space-y-3">
                  <p className="text-slate-500 text-sm">Sign in or create an account to accept this invite.</p>
                  <Link href={`/auth/signup?redirect=/invite/${token}`} className="btn-primary w-full block text-center">
                    Create Account & Accept →
                  </Link>
                  <Link href={`/auth/login?redirect=/invite/${token}`} className="btn-secondary w-full block text-center">
                    Sign In & Accept
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3 text-sm">
                    <p className="text-slate-400">Accepting as:</p>
                    <p className="text-white font-semibold">{user.email}</p>
                  </div>
                  <button
                    onClick={acceptInvite}
                    disabled={status === 'accepting'}
                    className="btn-primary w-full disabled:opacity-40">
                    {status === 'accepting' ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Accepting...
                      </span>
                    ) : '✅ Accept Invitation'}
                  </button>
                </div>
              )}
            </>
          )}

          {status === 'done' && (
            <>
              <div className="w-16 h-16 bg-green-500/20 border border-green-500/30 rounded-full flex items-center justify-center mx-auto text-3xl">🎉</div>
              <div>
                <h2 className="text-white font-bold text-xl mb-2">Welcome to the team!</h2>
                <p className="text-slate-400 text-sm">{message}</p>
                <p className="text-slate-600 text-xs mt-2">Redirecting to workspace...</p>
              </div>
              <Link href="/dashboard/team" className="btn-primary w-full block text-center">Go to Workspace →</Link>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="w-16 h-16 bg-red-500/20 border border-red-500/30 rounded-full flex items-center justify-center mx-auto text-3xl">❌</div>
              <div>
                <h2 className="text-white font-bold text-xl mb-2">Invite Error</h2>
                <p className="text-slate-400 text-sm">{message || 'This invite link is invalid or has expired.'}</p>
              </div>
              <Link href="/dashboard" className="btn-secondary w-full block text-center">Go to Dashboard</Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
