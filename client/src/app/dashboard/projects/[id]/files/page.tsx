'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getSupabaseClient } from '@/lib/supabase';

interface FileItem {
  file_path: string;
  file_name: string;
  file_type: string;
  language: string;
}

const LANG_ICON: Record<string, string> = {
  typescript: '📘', javascript: '📒', css: '🎨', html: '🌐',
  sql: '🗄️', json: '⚙️', markdown: '📝', yaml: '⚙️',
  bash: '💻', python: '🐍', default: '📄',
};

const LANG_COLOR: Record<string, string> = {
  typescript: 'text-blue-400', javascript: 'text-yellow-400',
  css: 'text-pink-400', sql: 'text-green-400',
  json: 'text-orange-400', default: 'text-slate-400',
};

export default function ProjectFilesPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = getSupabaseClient();

  const [files, setFiles] = useState<FileItem[]>([]);
  const [tree, setTree] = useState<Record<string, FileItem[]>>({});
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [contentLoading, setContentLoading] = useState(false);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push('/auth/login'); return; }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/files/${params.id}`,
        { headers: { Authorization: `Bearer ${session.access_token}` } }
      );
      const data = await res.json();
      setFiles(data.files || []);
      setTree(data.tree || {});

      // Auto-expand top directories
      const topDirs = Object.keys(data.tree || {}).slice(0, 4);
      setExpandedDirs(new Set(topDirs));
      setLoading(false);
    }
    load();
  }, [params.id]);

  const openFile = async (file: FileItem) => {
    setSelectedFile(file);
    setContentLoading(true);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/files/${params.id}/content?path=${encodeURIComponent(file.file_path)}`,
      { headers: { Authorization: `Bearer ${session.access_token}` } }
    );
    const data = await res.json();
    setFileContent(data.file?.content || '// No content');
    setContentLoading(false);
  };

  const toggleDir = (dir: string) => {
    setExpandedDirs(prev => {
      const next = new Set(prev);
      next.has(dir) ? next.delete(dir) : next.add(dir);
      return next;
    });
  };

  const copyContent = () => {
    navigator.clipboard.writeText(fileContent);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 ml-64 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Loading files...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 ml-64 flex flex-col">
      {/* Header */}
      <div className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="text-slate-400 hover:text-white transition-colors text-sm">
            ← Back
          </button>
          <span className="text-slate-600">|</span>
          <h1 className="text-white font-semibold">Generated Files</h1>
          <span className="bg-brand-500/20 text-brand-300 text-xs px-2 py-0.5 rounded-full">
            {files.length} files
          </span>
        </div>
        {selectedFile && (
          <button onClick={copyContent} className="btn-secondary text-xs px-3 py-1.5">
            Copy File
          </button>
        )}
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* File Tree */}
        <div className="w-64 border-r border-slate-800 overflow-y-auto bg-slate-900/40 flex-shrink-0">
          <div className="p-3">
            {Object.entries(tree).map(([dir, dirFiles]) => (
              <div key={dir} className="mb-1">
                <button
                  onClick={() => toggleDir(dir)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-all text-xs font-medium"
                >
                  <span>{expandedDirs.has(dir) ? '▾' : '▸'}</span>
                  <span className="truncate">{dir || '/'}</span>
                  <span className="ml-auto text-slate-600">{dirFiles.length}</span>
                </button>

                {expandedDirs.has(dir) && (
                  <div className="ml-4 space-y-0.5">
                    {dirFiles.map((file) => (
                      <button
                        key={file.file_path}
                        onClick={() => openFile(file)}
                        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-all ${
                          selectedFile?.file_path === file.file_path
                            ? 'bg-brand-500/20 text-brand-300'
                            : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <span>{LANG_ICON[file.language] || LANG_ICON.default}</span>
                        <span className="truncate">{file.file_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Code Viewer */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {selectedFile ? (
            <>
              {/* File tab */}
              <div className="flex items-center gap-3 px-4 py-2 border-b border-slate-800 bg-slate-900/60">
                <span className="text-sm">{LANG_ICON[selectedFile.language] || LANG_ICON.default}</span>
                <span className={`text-sm font-mono ${LANG_COLOR[selectedFile.language] || LANG_COLOR.default}`}>
                  {selectedFile.file_path}
                </span>
              </div>

              {/* Code content */}
              <div className="flex-1 overflow-auto">
                {contentLoading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <pre className="p-6 text-sm font-mono text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                    <code>{fileContent}</code>
                  </pre>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <p className="text-slate-600 text-4xl mb-4">📂</p>
                <p className="text-slate-500">Select a file from the tree to view its content</p>
                <p className="text-slate-600 text-sm mt-2">{files.length} files generated by NeuraFix agents</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
