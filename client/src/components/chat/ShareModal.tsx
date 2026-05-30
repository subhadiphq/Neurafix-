'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';

interface Props {
  projectId: string;
  projectName: string;
  previewUrl?: string;
  onClose: () => void;
}

const PLATFORMS = [
  { id: 'twitter',   label: 'Twitter / X', icon: '🐦', color: 'bg-sky-500/10 border-sky-500/30 hover:bg-sky-500/20' },
  { id: 'linkedin',  label: 'LinkedIn',    icon: '💼', color: 'bg-blue-700/10 border-blue-700/30 hover:bg-blue-700/20' },
  { id: 'whatsapp',  label: 'WhatsApp',    icon: '💬', color: 'bg-green-500/10 border-green-500/30 hover:bg-green-500/20' },
  { id: 'telegram',  label: 'Telegram',    icon: '✈️', color: 'bg-blue-400/10 border-blue-400/30 hover:bg-blue-400/20' },
  { id: 'copy_link', label: 'Copy Link',   icon: '🔗', color: 'bg-slate-700/50 border-slate-600/50 hover:bg-slate-700' },
];

const SHARE_URLS: Record<string, (text: string, url: string) => string> = {
  twitter:  (t, u) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}`,
  linkedin: (t, u) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`,
  whatsapp: (t)    => `https://wa.me/?text=${encodeURIComponent(t)}`,
  telegram: (t)    => `https://t.me/share/url?text=${encodeURIComponent(t)}`,
};

export default function ShareModal({ projectId, projectName, previewUrl, onClose }: Props) {
  const supabase = getSupabaseClient();
  const [sharing, setSharing]   = useState<string | null>(null);
  const [claimed, setClaimed]   = useState<Set<string>>(new Set());
  const [shareTexts, setShareTexts] = useState<Record<string, string> | null>(null);

  const loadShareTexts = async () => {
    if (shareTexts) return shareTexts;
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/chat/share-text/${projectId}`,
      { headers: { Authorization: `Bearer ${session?.access_token}` } }
    );
    const data = await res.json();
    setShareTexts(data.texts || {});
    return data.texts || {};
  };

  const handleShare = async (platform: string) => {
    setSharing(platform);
    const texts = await loadShareTexts();
    const url   = previewUrl || 'https://neurafix.ai';
    const text  = texts[platform] || `Check out ${projectName} built with NeuraFix!`;

    if (platform === 'copy_link') {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied!');
    } else if (SHARE_URLS[platform]) {
      window.open(SHARE_URLS[platform](text, url), '_blank', 'noopener,noreferrer');
    }

    // Claim bonus after share
    setTimeout(() => claimBonus(platform), 1500);
    setSharing(null);
  };

  const claimBonus = async (platform: string) => {
    if (claimed.has(platform)) return;

    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/chat/share-bonus`,
      {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body:    JSON.stringify({ project_id: projectId, platform }),
      }
    );
    const data = await res.json();

    if (data.success) {
      setClaimed(prev => new Set([...prev, platform]));
      toast.success(`⚡ +10 credits earned for sharing!`, { duration: 4000 });
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div>
            <h2 className="text-white font-bold text-lg">Share Your Project</h2>
            <p className="text-slate-400 text-sm mt-0.5">Earn <span className="text-yellow-400 font-semibold">+10 credits</span> per share</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white text-2xl leading-none transition-colors">×</button>
        </div>

        {/* Project info */}
        <div className="px-6 py-4 bg-slate-800/40">
          <p className="text-slate-300 text-sm font-medium truncate">📦 {projectName}</p>
          {previewUrl && (
            <p className="text-brand-400 text-xs mt-1 truncate">{previewUrl}</p>
          )}
        </div>

        {/* Platforms */}
        <div className="p-6 space-y-2">
          {PLATFORMS.map(platform => (
            <button
              key={platform.id}
              onClick={() => handleShare(platform.id)}
              disabled={!!sharing}
              className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl border text-sm font-medium transition-all disabled:opacity-60 ${platform.color}`}>
              <div className="flex items-center gap-3">
                <span className="text-xl">{platform.icon}</span>
                <span className="text-white">{platform.label}</span>
              </div>
              <div className="flex items-center gap-2">
                {claimed.has(platform.id) ? (
                  <span className="text-green-400 text-xs font-semibold">✓ +10 credited</span>
                ) : (
                  <span className="text-slate-500 text-xs">+10 ⚡</span>
                )}
                {sharing === platform.id && (
                  <div className="w-3.5 h-3.5 border border-white border-t-transparent rounded-full animate-spin" />
                )}
              </div>
            </button>
          ))}
        </div>

        <div className="px-6 pb-6">
          <p className="text-slate-600 text-xs text-center">
            Share bonus: once per project per day • resets at midnight
          </p>
        </div>
      </div>
    </div>
  );
}
