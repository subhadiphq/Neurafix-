'use client';
import { useEffect, useState, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { getSupabaseClient } from '@/lib/supabase';
import toast from 'react-hot-toast';

// Monaco loaded via CDN to avoid bundle size issues
declare global { interface Window { monaco: any; require: any; } }

interface FileItem {
  file_path: string;
  file_name: string;
  file_type: string;
  language: string;
}

const LANG_ICON: Record<string, string> = {
  typescript: '📘', javascript: '📒', css: '🎨', html: '🌐',
  sql: '🗄️', json: '⚙️', markdown: '📝', yaml: '⚙️', default: '📄',
};
const MONACO_LANG: Record<string, string> = {
  typescript: 'typescript', javascript: 'javascript', css: 'css',
  html: 'html', sql: 'sql', json: 'json', markdown: 'markdown',
  yaml: 'yaml', python: 'python', bash: 'shell', default: 'plaintext',
};

export default function IDEPage() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const supabase     = getSupabaseClient();
  const monacoContainerRef = useRef<HTMLDivElement>(null);
  const editorRef    = useRef<any>(null);

  const [projects, setProjects]       = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<string | null>(searchParams.get('project'));
  const [files, setFiles]             = useState<FileItem[]>([]);
  const [tree, setTree]               = useState<Record<string, FileItem[]>>({});
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [monacoReady, setMonacoReady] = useState(false);
  const [loading, setLoading]         = useState(false);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [openTabs, setOpenTabs]       = useState<FileItem[]>([]);
  const [session, setSession]         = useState<any>(null);

  // Load Monaco from CDN
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.monaco) { setMonacoReady(true); return; }

    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs/loader.min.js';
    script.onload = () => {
      window.require.config({
        paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs' }
      });
      window.require(['vs/editor/editor.main'], () => {
        setMonacoReady(true);
      });
    };
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/auth/login'); return; }
      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);

      const { data: projs } = await supabase
        .from('projects')
        .select('id, name, status, created_at')
        .eq('user_id', user.id)
        .eq('status', 'completed')
        .order('created_at', { ascending: false })
        .limit(20);
      setProjects(projs || []);

      if (selectedProject) loadProjectFiles(selectedProject, sess?.access_token);
    }
    init();
  }, []);

  // Init Monaco editor when ready + content changes
  useEffect(() => {
    if (!monacoReady || !monacoContainerRef.current || !fileContent) return;

    if (editorRef.current) {
      // Update existing editor
      editorRef.current.setValue(fileContent);
      const lang = MONACO_LANG[selectedFile?.language || 'default'] || 'plaintext';
      window.monaco.editor.setModelLanguage(editorRef.current.getModel(), lang);
      return;
    }

    // Create editor
    editorRef.current = window.monaco.editor.create(monacoContainerRef.current, {
      value: fileContent,
      language: MONACO_LANG[selectedFile?.language || 'default'] || 'plaintext',
      theme: 'vs-dark',
      fontSize: 13,
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      fontLigatures: true,
      lineNumbers: 'on',
      minimap: { enabled: true },
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      automaticLayout: true,
      padding: { top: 16, bottom: 16 },
      renderLineHighlight: 'all',
      cursorBlinking: 'smooth',
      smoothScrolling: true,
    });
  }, [monacoReady, fileContent, selectedFile]);

  const loadProjectFiles = async (projectId: string, token?: string) => {
    setLoading(true);
    setSelectedProject(projectId);

    const t = token || session?.access_token;
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/files/${projectId}`,
      { headers: { Authorization: `Bearer ${t}` } }
    );
    const data = await res.json();
    setFiles(data.files || []);
    setTree(data.tree || {});

    // Auto-expand first 4 dirs
    const dirs = Object.keys(data.tree || {}).slice(0, 4);
    setExpandedDirs(new Set(dirs));
    setLoading(false);
  };

  const openFile = async (file: FileItem) => {
    setSelectedFile(file);
    // Add to tabs (no dupes)
    setOpenTabs(prev => prev.some(t => t.file_path === file.file_path) ? prev : [...prev, file]);

    const t = session?.access_token;
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/files/${selectedProject}/content?path=${encodeURIComponent(file.file_path)}`,
      { headers: { Authorization: `Bearer ${t}` } }
    );
    const data = await res.json();
    setFileContent(data.file?.content || '');
  };

  const closeTab = (filePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenTabs(prev => prev.filter(t => t.file_path !== filePath));
    if (selectedFile?.file_path === filePath) {
      const remaining = openTabs.filter(t => t.file_path !== filePath);
      if (remaining.length > 0) openFile(remaining[remaining.length - 1]);
      else { setSelectedFile(null); setFileContent(''); }
    }
  };

  const copyFile = () => {
    navigator.clipboard.writeText(fileContent);
    toast.success('Copied to clipboard!');
  };

  return (
    <div className="h-screen bg-gray-950 ml-64 flex flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-slate-800 bg-slate-900/60 flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-white font-bold text-sm">💻 Pro IDE</span>
        </div>
        <div className="h-4 w-px bg-slate-700" />
        {/* Project selector */}
        <select
          value={selectedProject || ''}
          onChange={e => { if (e.target.value) loadProjectFiles(e.target.value); }}
          className="bg-slate-800 border border-slate-700 text-white text-sm px-3 py-1.5 rounded-lg focus:outline-none focus:border-brand-500 max-w-xs"
        >
          <option value="">Select project...</option>
          {projects.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <div className="flex items-center gap-1.5 ml-auto">
          {files.length > 0 && (
            <span className="text-slate-500 text-xs">{files.length} files</span>
          )}
          {selectedFile && (
            <button onClick={copyFile} className="btn-secondary text-xs px-3 py-1.5">Copy</button>
          )}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* File tree */}
        <div className="w-60 border-r border-slate-800 bg-slate-900/40 flex flex-col flex-shrink-0 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : Object.keys(tree).length === 0 ? (
            <div className="p-4 text-center text-slate-600 text-xs">
              <p className="text-2xl mb-2">📁</p>
              <p>Select a completed project</p>
            </div>
          ) : (
            <div className="p-2">
              {Object.entries(tree).map(([dir, dirFiles]) => (
                <div key={dir} className="mb-0.5">
                  <button
                    onClick={() => setExpandedDirs(prev => { const n = new Set(prev); n.has(dir) ? n.delete(dir) : n.add(dir); return n; })}
                    className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded text-slate-500 hover:text-white hover:bg-slate-800 text-xs transition-all">
                    <span>{expandedDirs.has(dir) ? '▾' : '▸'}</span>
                    <span className="truncate font-medium">{dir || '/'}</span>
                    <span className="ml-auto text-slate-700">{(dirFiles as FileItem[]).length}</span>
                  </button>
                  {expandedDirs.has(dir) && (dirFiles as FileItem[]).map(file => (
                    <button key={file.file_path} onClick={() => openFile(file)}
                      className={`w-full flex items-center gap-2 pl-5 pr-2 py-1.5 rounded text-xs transition-all ${
                        selectedFile?.file_path === file.file_path
                          ? 'bg-brand-500/20 text-brand-300'
                          : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                      }`}>
                      <span>{LANG_ICON[file.language] || LANG_ICON.default}</span>
                      <span className="truncate">{file.file_name}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Editor area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Tabs */}
          {openTabs.length > 0 && (
            <div className="flex items-center gap-0 border-b border-slate-800 bg-slate-900/60 overflow-x-auto flex-shrink-0">
              {openTabs.map(tab => (
                <div key={tab.file_path}
                  onClick={() => openFile(tab)}
                  className={`flex items-center gap-2 px-4 py-2 text-xs cursor-pointer border-r border-slate-800 flex-shrink-0 transition-colors ${
                    selectedFile?.file_path === tab.file_path
                      ? 'bg-slate-800 text-white border-b-2 border-b-brand-500'
                      : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50'
                  }`}>
                  <span>{LANG_ICON[tab.language] || LANG_ICON.default}</span>
                  <span className="max-w-32 truncate">{tab.file_name}</span>
                  <button onClick={e => closeTab(tab.file_path, e)}
                    className="ml-1 hover:text-red-400 transition-colors">×</button>
                </div>
              ))}
            </div>
          )}

          {/* Monaco container or placeholder */}
          {selectedFile && fileContent ? (
            <div ref={monacoContainerRef} className="flex-1" />
          ) : (
            <div className="flex-1 flex items-center justify-center bg-slate-900/20">
              <div className="text-center text-slate-600">
                <p className="text-5xl mb-4">💻</p>
                <p className="text-lg font-semibold text-slate-500 mb-2">Pro IDE</p>
                <p className="text-sm">Select a project and file to start editing</p>
                {!monacoReady && (
                  <div className="mt-4 flex items-center justify-center gap-2 text-slate-600 text-xs">
                    <div className="w-3 h-3 border border-slate-600 border-t-transparent rounded-full animate-spin" />
                    Loading Monaco editor...
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
