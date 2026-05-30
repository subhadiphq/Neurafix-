'use client';
import { useState } from 'react';

const TYPES = [
  { value: 'web',            label: '🌐 Web', desc: 'Next.js' },
  { value: 'fullstack',      label: '⚡ Full-Stack', desc: 'Web+API+DB' },
  { value: 'mobile',         label: '📱 Mobile', desc: 'React Native' },
  { value: 'api',            label: '🔌 API Only', desc: 'Express' },
  { value: 'cross_platform', label: '🚀 Cross', desc: 'Web+Mobile' },
];

export default function ProjectTypeSelector({
  value, onChange,
}: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const current = TYPES.find(t => t.value === value) || TYPES[0];

  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-xl text-sm text-white transition-all">
        <span>{current.label}</span>
        <svg className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1.5 w-52 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-20 overflow-hidden">
            {TYPES.map(type => (
              <button key={type.value}
                onClick={() => { onChange(type.value); setOpen(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left text-sm transition-all hover:bg-slate-700 ${
                  type.value === value ? 'bg-brand-500/20 text-brand-300' : 'text-slate-300'}`}>
                <span className="text-base">{type.label.split(' ')[0]}</span>
                <div>
                  <p className="font-medium">{type.label.split(' ').slice(1).join(' ')}</p>
                  <p className="text-slate-500 text-xs">{type.desc}</p>
                </div>
                {type.value === value && <span className="ml-auto text-brand-400">✓</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
