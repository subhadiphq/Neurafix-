import Link from 'next/link';

const FEATURES = [
  { icon: '⚡', title: '25 AI Agents',       desc: 'Frontend, Backend, DB, Security, QA — all work simultaneously' },
  { icon: '🇮🇳', title: 'Built for India',   desc: 'Razorpay, UPI, WhatsApp, GST — auto-integrated in every build' },
  { icon: '🔧', title: 'Self-Healing Code',  desc: 'Bugs auto-fixed in real-time. Up to 5 retry loops per build' },
  { icon: '🎨', title: 'Figma → Code',       desc: 'Paste your Figma URL, get pixel-perfect Next.js in minutes' },
  { icon: '📱', title: 'Web + Mobile',       desc: 'Same build → React Native Expo mobile app automatically' },
  { icon: '🔄', title: 'Product Evolution',  desc: '"Add dark mode" — NeuraFix adds it to your existing codebase' },
];

const PLANS = [
  { name: 'Free',       price: '₹0',     credits: '20/day',   highlight: false },
  { name: 'Builder',    price: '₹1,499', credits: '1,000/mo', highlight: true, badge: 'Most Popular' },
  { name: 'AI Builder', price: '₹3,999', credits: '5,000/mo', highlight: false },
  { name: 'Business',   price: '₹9,999', credits: '15,000/mo',highlight: false },
];

const TESTIMONIALS = [
  { name: 'Rahul Sharma', role: 'Founder, Delhi',  text: 'Built our entire SaaS MVP in 2 days. Razorpay integration worked out of the box!' },
  { name: 'Priya Nair',   role: 'CTO, Bangalore',  text: 'Replaced 3 months of dev work. The self-healing agent fixed bugs we did not even catch.' },
  { name: 'Amit Patel',   role: 'Solo Dev, Mumbai', text: 'Finally an AI that understands Indian startups. GST invoices, UPI — everything just works.' },
];

export default function LandingPage() {
  return (
    <div className="bg-gray-950 min-h-screen text-white">
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-slate-800/80 bg-gray-950/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-brand-500 to-teal-500 rounded-xl flex items-center justify-center font-bold text-sm">N</div>
            <span className="text-white font-bold text-lg">NeuraFix</span>
            <span className="text-slate-600 text-xs border border-slate-700 px-2 py-0.5 rounded-full">v1.0</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm text-slate-400">
            <Link href="/gallery" className="hover:text-white transition-colors">Gallery</Link>
            <Link href="#features" className="hover:text-white transition-colors">Features</Link>
            <Link href="#pricing" className="hover:text-white transition-colors">Pricing</Link>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/auth/login"  className="text-slate-400 hover:text-white text-sm transition-colors">Sign in</Link>
            <Link href="/auth/signup" className="bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold px-5 py-2 rounded-xl transition-all">Start Free →</Link>
          </div>
        </div>
      </nav>

      <section className="pt-32 pb-20 px-6 text-center relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-brand-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-brand-500/10 border border-brand-500/30 text-brand-300 text-sm font-semibold px-4 py-2 rounded-full mb-6">
            <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
            India's First Autonomous AI Software Factory
          </div>
          <h1 className="text-5xl md:text-7xl font-black mb-6 leading-tight">
            Describe it.<br />
            <span className="bg-gradient-to-r from-brand-400 to-teal-400 bg-clip-text text-transparent">NeuraFix builds it.</span>
          </h1>
          <p className="text-slate-400 text-xl max-w-2xl mx-auto mb-10 leading-relaxed">
            25 AI agents build your complete full-stack app in parallel — frontend, backend, database, payments, security, and deployment. <strong className="text-white">No code required.</strong>
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-8">
            <Link href="/auth/signup" className="bg-gradient-to-r from-brand-500 to-teal-500 hover:from-brand-600 hover:to-teal-600 text-white text-lg font-bold px-8 py-4 rounded-2xl transition-all shadow-lg shadow-brand-500/30 hover:scale-105 active:scale-95">Build for Free →</Link>
            <Link href="/gallery" className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-lg font-semibold px-8 py-4 rounded-2xl transition-all">See Gallery 🌟</Link>
          </div>
          <p className="text-slate-600 text-sm">Join <span className="text-white font-semibold">2,400+</span> Indian developers building with NeuraFix</p>
        </div>
      </section>

      <section id="features" className="px-6 py-20 bg-slate-900/40">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-4xl font-black mb-4">Everything your startup needs</h2>
            <p className="text-slate-400 text-lg">Built specifically for Indian developers and SaaS founders</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(f => (
              <div key={f.title} className="bg-slate-900 border border-slate-800 hover:border-brand-500/40 rounded-2xl p-6 transition-all group">
                <span className="text-4xl block mb-4">{f.icon}</span>
                <h3 className="text-white font-bold text-lg mb-2 group-hover:text-brand-300 transition-colors">{f.title}</h3>
                <p className="text-slate-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-20">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl font-black mb-4">25 agents. One prompt.</h2>
          <p className="text-slate-400 text-lg mb-12">All working in parallel — done in minutes, not months</p>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-left text-sm font-mono">
            {[
              { phase: 'PLANNING',  agents: 'IntentAnalyzer → ProductManager → ArchitectAgent', color: 'text-blue-400' },
              { phase: 'BUILDING',  agents: 'Frontend ⋯ Backend ⋯ Database ⋯ IndianIntegration  (parallel)', color: 'text-green-400' },
              { phase: 'TESTING',   agents: 'QAAgent ⋯ SecurityAgent (OWASP Top 10)  (parallel)', color: 'text-yellow-400' },
              { phase: 'HEALING',   agents: 'SelfHealingAgent → auto-fix bugs (up to 5 retries)', color: 'text-orange-400' },
              { phase: 'DEPLOYING', agents: 'DeploymentAgent ⋯ MonitoringAgent  (parallel)', color: 'text-purple-400' },
            ].map(r => (
              <div key={r.phase} className="flex gap-4 mb-3 items-start">
                <span className={`${r.color} font-bold w-24 flex-shrink-0 text-xs`}>{r.phase}</span>
                <span className="text-slate-600">→</span>
                <span className="text-slate-300 text-xs">{r.agents}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-20 bg-slate-900/40">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-4xl font-black text-center mb-12">Loved by Indian builders</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map(t => (
              <div key={t.name} className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <p className="text-slate-300 leading-relaxed mb-4">"{t.text}"</p>
                <p className="text-white font-semibold">{t.name}</p>
                <p className="text-slate-500 text-sm">{t.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="px-6 py-20">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-black mb-4">Simple, credit-based pricing</h2>
            <p className="text-slate-400">Pay only for what you build. Credits never expire.</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {PLANS.map(plan => (
              <div key={plan.name} className={`rounded-2xl p-6 border transition-all ${plan.highlight ? 'bg-brand-500/10 border-brand-500/50 shadow-lg shadow-brand-500/10' : 'bg-slate-900 border-slate-800'}`}>
                {plan.badge && <span className="bg-brand-500 text-white text-xs font-bold px-2 py-0.5 rounded-full mb-3 block w-fit">{plan.badge}</span>}
                <h3 className="text-white font-bold text-lg">{plan.name}</h3>
                <p className="text-3xl font-black text-white mt-2">{plan.price}</p>
                <p className="text-slate-400 text-sm mt-1">{plan.credits}</p>
                <Link href="/auth/signup" className={`block text-center text-sm font-semibold px-4 py-2.5 rounded-xl mt-4 transition-all ${plan.highlight ? 'bg-brand-500 hover:bg-brand-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'}`}>Get started</Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-24 text-center">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-5xl font-black mb-6">Your next startup starts here.</h2>
          <p className="text-slate-400 text-xl mb-10">20 free credits every day. No credit card needed.</p>
          <Link href="/auth/signup" className="inline-block bg-gradient-to-r from-brand-500 to-teal-500 hover:from-brand-600 hover:to-teal-600 text-white text-xl font-black px-12 py-5 rounded-2xl transition-all shadow-2xl shadow-brand-500/30 hover:scale-105 active:scale-95">
            Start Building for Free →
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-800 px-6 py-10">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 bg-gradient-to-br from-brand-500 to-teal-500 rounded-lg flex items-center justify-center font-bold text-xs">N</div>
            <span className="text-white font-bold">NeuraFix</span>
            <span className="text-slate-600 text-sm">© 2025</span>
          </div>
          <div className="flex gap-6 text-sm text-slate-500">
            <Link href="/gallery" className="hover:text-white transition-colors">Gallery</Link>
            <Link href="/dashboard/magic" className="hover:text-white transition-colors">App</Link>
            <a href="mailto:hello@neurafix.ai" className="hover:text-white transition-colors">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
