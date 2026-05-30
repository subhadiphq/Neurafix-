'use client';
import Link from 'next/link';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  type?: string;
  metadata?: Record<string, any>;
}

// Simple markdown-like renderer
function renderContent(text: string) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>')
    .replace(/\*(.*?)\*/g, '<em class="text-slate-300">$1</em>')
    .replace(/`(.*?)`/g, '<code class="bg-slate-700 text-brand-300 px-1.5 py-0.5 rounded text-xs font-mono">$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-brand-400 hover:text-brand-300 underline underline-offset-2">$1</a>')
    .replace(/\n/g, '<br/>');
}

export default function ChatMessage({ message }: { message: Message }) {
  const isUser      = message.role === 'user';
  const isSystem    = message.role === 'system';
  const isAssistant = message.role === 'assistant';

  // System agent update messages
  if (isSystem) {
    const isHeal = message.content.includes('Self-Healing');
    return (
      <div className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm ${
        isHeal
          ? 'bg-orange-500/10 border-orange-500/20 text-orange-300'
          : 'bg-slate-800/40 border-slate-700/50 text-slate-400'
      }`}>
        <span className="flex-shrink-0">{message.content.slice(0, 2)}</span>
        <span dangerouslySetInnerHTML={{ __html: renderContent(message.content.slice(2).trim()) }} />
        <span className="ml-auto text-xs opacity-50 flex-shrink-0">
          {message.timestamp.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    );
  }

  // User message
  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[75%]">
          <div className="bg-brand-500 text-white px-4 py-3 rounded-2xl rounded-tr-sm text-sm leading-relaxed">
            {message.content}
          </div>
          <p className="text-slate-600 text-xs mt-1 text-right">
            {message.timestamp.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      </div>
    );
  }

  // Assistant messages
  const isBuildStarted = message.type === 'build_started';
  const isComplete     = message.type === 'complete';
  const isError        = message.type === 'error';

  return (
    <div className="flex gap-3">
      {/* Avatar */}
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
        isComplete ? 'bg-green-500' : isError ? 'bg-red-500' : 'bg-gradient-to-br from-brand-500 to-teal-500'
      }`}>
        <span className="text-white text-sm">
          {isComplete ? '🎉' : isError ? '❌' : '✨'}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 max-w-[80%]">
        <div className={`px-4 py-3 rounded-2xl rounded-tl-sm text-sm leading-relaxed ${
          isComplete
            ? 'bg-green-500/10 border border-green-500/30 text-green-100'
            : isError
            ? 'bg-red-500/10 border border-red-500/30 text-red-200'
            : isBuildStarted
            ? 'bg-brand-500/10 border border-brand-500/20 text-slate-200'
            : 'bg-slate-800/60 border border-slate-700/50 text-slate-200'
        }`}>
          <div dangerouslySetInnerHTML={{ __html: renderContent(message.content) }} />

          {/* Complete action buttons */}
          {isComplete && message.metadata?.project_id && (
            <div className="flex gap-3 mt-4">
              <Link
                href={`/dashboard/projects/${message.metadata.project_id}/files`}
                className="flex items-center gap-2 bg-green-500/20 hover:bg-green-500/30 text-green-300 px-4 py-2 rounded-xl text-xs font-semibold transition-all">
                📂 View Files
              </Link>
              <Link
                href={`/dashboard/projects/${message.metadata.project_id}`}
                className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-slate-300 px-4 py-2 rounded-xl text-xs font-semibold transition-all">
                🔍 Project Details
              </Link>
              <Link
                href={`/dashboard/ide?project=${message.metadata.project_id}`}
                className="flex items-center gap-2 bg-brand-500/20 hover:bg-brand-500/30 text-brand-300 px-4 py-2 rounded-xl text-xs font-semibold transition-all">
                💻 Open in IDE
              </Link>
            </div>
          )}
        </div>
        <p className="text-slate-600 text-xs mt-1">
          {message.timestamp.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  );
}
