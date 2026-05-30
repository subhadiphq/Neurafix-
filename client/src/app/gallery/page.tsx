'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const CATEGORIES = ['all', 'web', 'fullstack', 'api', 'mobile', 'cross_platform'];
const SORT_OPTIONS = [{ value: 'recent', label: '🕐 Recent' }, { value: 'popular', label: '🔥 Popular' }];

export default function GalleryPage() {
  const [projects,  setProjects]  = useState<any[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [category,  setCategory]  = useState('all');
  const [sort,      setSort]      = useState('recent');
  const [search,    setSearch]    = useState('');
  const [page,      setPage]      = useState(1);

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  const loadProjects = async (reset = false) => {
    setLoading(true);
    const currentPage = reset ? 1 : page;
    const params = new URLSearchParams({
      page:  String(currentPage),
      sort,
      ...(category !== 'all' && { category }),
      ...(search && { search }),
    });
    const res  = await fetch(`${apiBase}/api/gallery?${params}`);
    const data = await res.json();
    if (reset) { setProjects(data.projects || []); setPage(1); }
    else setProjects(prev => [...prev, ...(data.projects || [])]);
    setLoading(false);
  };

  useEffect(() => { loadProjects(true); }, [category, sort, search]);

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Header */}
      <div className="border-b border-slate-800 bg-slate-900/60">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-white">🌟 Community Gallery</h1>
              <p className="text-slate-400 mt-1">Projects built with NeuraFix by our community</p>
            </div>
            <Link href="/dashboard" className="btn-primary text-sm px-5 py-2">
              + Build Your Own
            </Link>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="🔍 Search projects..."
              className="bg-slate-800 border border-slate-700 text-white text-sm px-4 py-2 rounded-xl outline-none focus:border-brand-500 w-64" />

            <div className="flex gap-1 bg-slate-800 border border-slate-700 rounded-xl p-1">
              {CATEGORIES.map(c => (
                <button key={c} onClick={() => setCategory(c)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${category === c ? 'bg-brand-500 text-white' : 'text-slate-400 hover:text-white'}`}>
                  {c === 'all' ? 'All' : c.replace('_', ' ')}
                </button>
              ))}
            </div>

            <div className="flex gap-1 bg-slate-800 border border-slate-700 rounded-xl p-1">
              {SORT_OPTIONS.map(o => (
                <button key={o.value} onClick={() => setSort(o.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${sort === o.value ? 'bg-brand-500 text-white' : 'text-slate-400 hover:text-white'}`}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Grid */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {loading && projects.length === 0 ? (
          <div className="grid grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card animate-pulse h-52">
                <div className="bg-slate-800 rounded-lg h-28 mb-3" />
                <div className="bg-slate-800 rounded h-4 w-3/4 mb-2" />
                <div className="bg-slate-800 rounded h-3 w-1/2" />
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-5xl mb-4">🌟</p>
            <p className="text-slate-400 text-lg font-semibold">No projects found</p>
            <p className="text-slate-600 text-sm mt-1">Be the first to publish!</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {projects.map(project => (
                <ProjectCard key={project.id} project={project} apiBase={apiBase} />
              ))}
            </div>

            <div className="flex justify-center mt-10">
              <button onClick={() => { setPage(p => p + 1); loadProjects(); }}
                disabled={loading}
                className="btn-secondary px-8 py-3 disabled:opacity-40">
                {loading ? 'Loading...' : 'Load more'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ProjectCard({ project, apiBase }: { project: any; apiBase: string }) {
  const [liked,  setLiked]  = useState(false);
  const [likes,  setLikes]  = useState(project.likes_count || 0);

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault();
    const res  = await fetch(`${apiBase}/api/gallery/like/${project.id}`, { method: 'POST' });
    const data = await res.json();
    setLiked(data.liked);
    setLikes((l: number) => data.liked ? l + 1 : l - 1);
  };

  const handleView = () => {
    fetch(`${apiBase}/api/gallery/view/${project.id}`, { method: 'POST' });
  };

  const type_colors: Record<string, string> = {
    web: 'bg-blue-500/20 text-blue-400', fullstack: 'bg-purple-500/20 text-purple-400',
    api: 'bg-green-500/20 text-green-400', mobile: 'bg-orange-500/20 text-orange-400',
  };

  return (
    <Link href={project.deployment_url || project.preview_url || '#'} target="_blank" rel="noreferrer"
      onClick={handleView}
      className="card group hover:border-brand-500/30 transition-all block">
      {/* Preview */}
      <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl h-36 mb-4 flex items-center justify-center overflow-hidden relative">
        {project.preview_url ? (
          <iframe src={project.preview_url} className="w-full h-full opacity-80 pointer-events-none scale-50 origin-top-left"
            style={{ width: '200%', height: '200%' }} title={project.name} />
        ) : (
          <span className="text-5xl opacity-30">🚀</span>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent" />
        <span className={`absolute top-3 right-3 text-xs font-semibold px-2 py-0.5 rounded-full capitalize ${type_colors[project.project_type] || 'bg-slate-700 text-slate-400'}`}>
          {project.project_type?.replace('_', ' ')}
        </span>
      </div>

      <h3 className="text-white font-semibold text-sm mb-1 group-hover:text-brand-300 transition-colors line-clamp-1">{project.name}</h3>
      {project.description && (
        <p className="text-slate-500 text-xs mb-3 line-clamp-2">{project.description}</p>
      )}

      <div className="flex items-center justify-between mt-auto pt-3 border-t border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 bg-brand-500/30 rounded-full flex items-center justify-center">
            <span className="text-brand-300 text-xs font-bold">
              {(project.profiles?.full_name || 'U')[0].toUpperCase()}
            </span>
          </div>
          <span className="text-slate-500 text-xs">{project.profiles?.full_name || 'Anonymous'}</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span>👁 {project.views_count || 0}</span>
          <button onClick={handleLike}
            className={`flex items-center gap-1 transition-colors ${liked ? 'text-red-400' : 'hover:text-red-400'}`}>
            {liked ? '❤️' : '🤍'} {likes}
          </button>
        </div>
      </div>
    </Link>
  );
}
