'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getSupabaseClient } from '@/lib/supabase';
import VoiceInput from '@/components/voice/VoiceInput';
import ChatMessage from '@/components/chat/ChatMessage';
import AgentActivityPanel from '@/components/chat/AgentActivityPanel';
import ProjectTypeSelector from '@/components/chat/ProjectTypeSelector';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  type?: 'text' | 'build_started' | 'agent_update' | 'complete' | 'error';
  metadata?: Record<string, any>;
}

const GREETING_MESSAGES = [
  'আমাকে বলুন কী বানাতে চান — বাংলায় বা English-এ, যেভাবে খুশি।',
  'Describe your idea and I\'ll build it for you — frontend, backend, database, everything.',
  'আপনার software idea টা বলুন। NeuraFix বাকি সব করবে।',
];

const EXAMPLE_PROMPTS = [
  { icon: '🛒', label: 'E-commerce', text: 'Build a complete e-commerce store with product catalog, cart, Razorpay payments, order tracking, and admin dashboard' },
  { icon: '📊', label: 'SaaS CRM', text: 'Create a CRM SaaS for sales teams with lead management, follow-up reminders, pipeline view, and WhatsApp integration' },
  { icon: '🏫', label: 'School ERP', text: 'Build a school management system with student records, attendance, fee collection with UPI, parent portal, and GST invoices' },
  { icon: '🍕', label: 'Restaurant', text: 'Create a restaurant booking and ordering platform with table reservations, online menu, Razorpay payment, and kitchen dashboard' },
  { icon: '💊', label: 'HealthTech', text: 'Build a doctor appointment booking app with patient records, video consultation, prescription generation, and Razorpay payments' },
  { icon: '🏠', label: 'Real Estate', text: 'Create a real estate listing platform with property search, virtual tours, WhatsApp lead capture, and broker dashboard' },
];

export default function MagicPage() {
  const router  = useRouter();
  const supabase = getSupabaseClient();

  const [messages, setMessages]       = useState<Message[]>([]);
  const [input, setInput]             = useState('');
  const [isBuilding, setIsBuilding]   = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectType, setProjectType] = useState('web');
  const [profile, setProfile]         = useState<any>(null);
  const [showExamples, setShowExamples] = useState(true);
  const [agentRuns, setAgentRuns]     = useState<any[]>([]);
  const [session, setSession]         = useState<any>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef    = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }
      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      setProfile(prof);

      // Greeting message
      const greeting = GREETING_MESSAGES[Math.floor(Math.random() * GREETING_MESSAGES.length)];
      addMessage('assistant', greeting, 'text');
    }
    init();
  }, []);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Subscribe to agent runs when building
  useEffect(() => {
    if (!activeProjectId) return;

    const channel = supabase.channel(`magic_agents:${activeProjectId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'agent_runs',
        filter: `project_id=eq.${activeProjectId}`,
      }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setAgentRuns(prev => [...prev, payload.new]);
        } else if (payload.eventType === 'UPDATE') {
          setAgentRuns(prev => prev.map(r => r.id === payload.new.id ? payload.new : r));

          // Show agent completion messages in chat
          if (payload.new.status === 'completed') {
            const agentName = (payload.new.agent_name as string).replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase());
            addMessage('system', `✅ ${agentName} Agent completed`, 'agent_update', { agent: payload.new });
          }
          if (payload.new.status === 'retrying') {
            addMessage('system', `🔄 Self-Healing triggered — fixing errors (attempt ${payload.new.retry_count})`, 'agent_update');
          }
        }
      })
      .subscribe();

    // Watch project completion
    const projectChannel = supabase.channel(`magic_project:${activeProjectId}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'projects',
        filter: `id=eq.${activeProjectId}`,
      }, (payload) => {
        if (payload.new.status === 'completed') {
          setIsBuilding(false);
          addMessage('assistant',
            `🎉 **Build Complete!**\n\nYour software is ready! All agents worked in parallel to build it.\n\n[📂 View Files](/dashboard/projects/${activeProjectId}/files) · [🔍 Project Details](/dashboard/projects/${activeProjectId})`,
            'complete',
            { project_id: activeProjectId }
          );
        }
        if (payload.new.status === 'failed') {
          setIsBuilding(false);
          addMessage('assistant', '❌ Build failed. Please try again or check the project details.', 'error');
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(projectChannel);
    };
  }, [activeProjectId]);

  const addMessage = useCallback((
    role: Message['role'],
    content: string,
    type: Message['type'] = 'text',
    metadata?: Record<string, any>
  ) => {
    setMessages(prev => [...prev, {
      id: Date.now().toString() + Math.random(),
      role, content, type, metadata,
      timestamp: new Date(),
    }]);
  }, []);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isBuilding) return;

    setInput('');
    setShowExamples(false);
    addMessage('user', text);

    // Check credits
    if (profile && profile.credits <= 0 && profile.plan === 'free') {
      addMessage('assistant',
        '⚡ **No credits remaining.**\n\nYour daily 20 free credits are used up. They reset at midnight.\n\n[💳 Upgrade Plan](/dashboard/billing) to get more credits instantly.',
        'error'
      );
      return;
    }

    setIsBuilding(true);
    setAgentRuns([]);

    addMessage('assistant',
      `🚀 **Got it! Starting build...**\n\nI'm creating your project now. You'll see each agent's progress below in real-time.`,
      'build_started'
    );

    try {
      // Step 1: Create project
      const createRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/projects`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({ name: extractProjectName(text), prompt: text, project_type: projectType }),
        }
      );
      const { project, error } = await createRes.json();
      if (error) throw new Error(error);

      setActiveProjectId(project.id);

      // Step 2: Start build
      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/build/start`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({ project_id: project.id, prompt: text }),
        }
      );

      addMessage('system',
        `📋 **Project created:** ${project.name}\n🤖 25 agents are now working in parallel...`,
        'build_started',
        { project_id: project.id }
      );

    } catch (err: any) {
      setIsBuilding(false);
      addMessage('assistant', `❌ Error: ${err.message}`, 'error');
    }
  };

  const handleExampleClick = (prompt: string) => {
    setInput(prompt);
    textareaRef.current?.focus();
  };

  const handleVoiceInput = (transcript: string) => {
    setInput(prev => prev + (prev ? ' ' : '') + transcript);
    toast.success('Voice input captured!');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-screen bg-gray-950 ml-64">
      {/* Main chat area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/40">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-brand-500 to-teal-500 rounded-lg flex items-center justify-center">
              <span className="text-white text-sm font-bold">✨</span>
            </div>
            <div>
              <h1 className="text-white font-bold">Magic Mode</h1>
              <p className="text-slate-500 text-xs">Describe → Build → Deploy</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ProjectTypeSelector value={projectType} onChange={setProjectType} />
            {profile && (
              <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-lg">
                <span className="text-yellow-400 text-sm">⚡</span>
                <span className="text-white text-sm font-semibold">{profile.credits}</span>
                <span className="text-slate-500 text-xs">credits</span>
              </div>
            )}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {messages.map(msg => (
            <ChatMessage key={msg.id} message={msg} />
          ))}

          {/* Example prompts (shown at start) */}
          {showExamples && messages.length <= 1 && (
            <div className="grid grid-cols-2 gap-3 mt-4">
              {EXAMPLE_PROMPTS.map(ex => (
                <button key={ex.label} onClick={() => handleExampleClick(ex.text)}
                  className="text-left p-4 bg-slate-800/60 hover:bg-slate-800 border border-slate-700 hover:border-brand-500/50 rounded-xl transition-all group">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xl">{ex.icon}</span>
                    <span className="text-white font-semibold text-sm group-hover:text-brand-300 transition-colors">{ex.label}</span>
                  </div>
                  <p className="text-slate-500 text-xs leading-relaxed line-clamp-2">{ex.text}</p>
                </button>
              ))}
            </div>
          )}

          {/* Building indicator */}
          {isBuilding && (
            <div className="flex items-center gap-3 px-4 py-3 bg-brand-500/10 border border-brand-500/30 rounded-xl">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
              <span className="text-brand-300 text-sm">
                {agentRuns.find(r => r.status === 'running')
                  ? `${agentRuns.find(r => r.status === 'running')?.agent_name?.replace(/_/g, ' ')} agent working...`
                  : 'Agents working...'}
              </span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/40">
          <div className={`flex items-end gap-3 bg-slate-800/80 border rounded-2xl px-4 py-3 transition-all ${
            isBuilding ? 'border-brand-500/40' : 'border-slate-700 focus-within:border-brand-500/60'}`}>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isBuilding}
              placeholder={isBuilding ? 'Build in progress...' : 'Describe what you want to build... (Enter to send, Shift+Enter for new line)'}
              rows={1}
              className="flex-1 bg-transparent text-white placeholder:text-slate-500 resize-none outline-none text-sm leading-relaxed max-h-32 overflow-y-auto"
              style={{ height: 'auto' }}
              onInput={e => {
                const t = e.target as HTMLTextAreaElement;
                t.style.height = 'auto';
                t.style.height = Math.min(t.scrollHeight, 128) + 'px';
              }}
            />
            <div className="flex items-center gap-2 flex-shrink-0">
              <VoiceInput onTranscript={handleVoiceInput} disabled={isBuilding} />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isBuilding}
                className="w-9 h-9 bg-brand-500 hover:bg-brand-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl flex items-center justify-center transition-all active:scale-95">
                <svg className="w-4 h-4 rotate-90" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M2 21L23 12 2 3v7l15 2-15 2v7z"/>
                </svg>
              </button>
            </div>
          </div>
          <p className="text-slate-600 text-xs mt-2 text-center">
            NeuraFix builds frontend + backend + database simultaneously • Self-heals bugs automatically
          </p>
        </div>
      </div>

      {/* Agent activity sidebar */}
      {(isBuilding || agentRuns.length > 0) && (
        <AgentActivityPanel
          agentRuns={agentRuns}
          projectId={activeProjectId}
          isBuilding={isBuilding}
        />
      )}
    </div>
  );
}

function extractProjectName(prompt: string): string {
  const words = prompt.split(' ').slice(0, 6).join(' ');
  return words.length > 40 ? words.slice(0, 40) + '...' : words;
}
