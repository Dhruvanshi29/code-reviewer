import { useState, useEffect, useRef } from 'react'
import { motion, useInView, useMotionValue, useTransform, animate } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  Shield, Zap, Bug, Sparkles, BookOpen,
  GitBranch, ArrowRight, Code2, Star,
  ChevronRight, Lock, Users, Activity
} from 'lucide-react'

const TYPING_PHRASES = [
  'Detect Security Vulnerabilities',
  'Fix Performance Bottlenecks',
  'Eliminate Bugs Instantly',
  'Enforce Best Practices',
  'Review Code with AI',
]

function TypingAnimation() {
  const [phraseIndex, setPhraseIndex] = useState(0)
  const [charIndex, setCharIndex] = useState(0)
  const [deleting, setDeleting] = useState(false)
  const [text, setText] = useState('')

  useEffect(() => {
    const phrase = TYPING_PHRASES[phraseIndex]
    const delay = deleting ? 35 : 70
    const timeout = setTimeout(() => {
      if (!deleting) {
        setText(phrase.slice(0, charIndex + 1))
        if (charIndex + 1 === phrase.length) setTimeout(() => setDeleting(true), 2200)
        else setCharIndex(c => c + 1)
      } else {
        setText(phrase.slice(0, charIndex - 1))
        if (charIndex === 0) { setDeleting(false); setPhraseIndex(p => (p + 1) % TYPING_PHRASES.length) }
        else setCharIndex(c => c - 1)
      }
    }, delay)
    return () => clearTimeout(timeout)
  }, [charIndex, deleting, phraseIndex])

  return <span className="gradient-text">{text}<span className="typing-cursor" /></span>
}

const features = [
  { icon: Bug,      title: 'Bug Detection',       desc: 'AI identifies runtime errors, logic flaws, and edge cases before they reach production.', color: 'from-orange-500 to-amber-500', glow: 'rgba(245,158,11,0.3)', delay: 0.1 },
  { icon: Shield,   title: 'Security Audit',       desc: 'Detects SQL injection, XSS, insecure dependencies, and OWASP Top 10 vulnerabilities.',  color: 'from-red-500 to-rose-500',    glow: 'rgba(239,68,68,0.3)',  delay: 0.2 },
  { icon: Zap,      title: 'Performance Insights', desc: 'Spot O(n²) complexities, memory leaks, and unnecessary re-renders instantly.',           color: 'from-violet-500 to-purple-500', glow: 'rgba(139,92,246,0.3)', delay: 0.3 },
  { icon: Sparkles, title: 'Style & Formatting',   desc: 'Enforces clean, readable code with language-specific style conventions.',                color: 'from-blue-500 to-indigo-500',  glow: 'rgba(99,102,241,0.3)', delay: 0.4 },
  { icon: BookOpen, title: 'Best Practices',       desc: 'Guides you toward industry-standard patterns and maintainable architecture.',            color: 'from-emerald-500 to-teal-500', glow: 'rgba(16,185,129,0.3)', delay: 0.5 },
  { icon: Code2,    title: 'Auto-Fix Code',        desc: 'Apply AI-generated fixes directly in the editor with a single click.',                  color: 'from-cyan-500 to-sky-500',     glow: 'rgba(6,182,212,0.3)',  delay: 0.6 },
]

const testimonials = [
  { name: 'Sarah Chen',       role: 'Senior Engineer @ Stripe',  text: 'CodeSpectra caught a critical SQL injection vulnerability in our payment flow that our team missed in 3 code reviews.', initials: 'SC', color: 'from-violet-500 to-purple-600', stars: 5 },
  { name: 'Marcus Rodriguez', role: 'Lead Dev @ Vercel',          text: 'We integrated CodeSpectra into our CI/CD and reduced production bugs by 60% in the first month. The AI explanations are clear.', initials: 'MR', color: 'from-indigo-500 to-blue-600', stars: 5 },
  { name: 'Priya Patel',      role: 'Freelance Developer',        text: 'As a solo developer, CodeSpectra is like having a senior engineer reviewing every PR. The free tier is already amazing.', initials: 'PP', color: 'from-emerald-500 to-teal-600', stars: 5 },
]

const stats = [
  { value: 10,  suffix: 'M+', label: 'Lines Reviewed', icon: Code2 },
  { value: 50,  suffix: 'K+', label: 'Developers',     icon: Users },
  { value: 99,  suffix: '%',  label: 'Uptime',          icon: Activity },
  { value: 100, suffix: '%',  label: 'Secure',          icon: Lock },
]

function AnimatedCounter({ to, suffix = '' }: { to: number; suffix?: string }) {
  const count = useMotionValue(0)
  const rounded = useTransform(count, latest => Math.round(latest) + suffix)
  const ref = useRef(null)
  const inView = useInView(ref, { once: true })
  useEffect(() => { if (inView) animate(count, to, { duration: 2, ease: 'easeOut' }) }, [inView, count, to])
  return <motion.span ref={ref}>{rounded}</motion.span>
}

const PRICING = [
  { name: 'Developer', price: 'Free',  period: '',         desc: 'Perfect for individual developers.', features: ['50 reviews/month', 'Basic analysis', 'Standard languages', 'Community support'], cta: 'Start Free',      highlight: false },
  { name: 'Pro',       price: '$19',   period: '/mo',      desc: 'For professional developers.',        features: ['Unlimited reviews', 'Advanced security', 'Custom rulesets', 'Priority support'],  cta: 'Upgrade to Pro',  highlight: true  },
  { name: 'Team',      price: '$49',   period: '/user/mo', desc: 'For teams needing collaboration.',    features: ['Everything in Pro', 'Team dashboards', 'CI/CD integration', 'Account manager'],   cta: 'Contact Sales',   highlight: false },
]

export default function LandingPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen text-white">
      <div className="aurora-bg" />
      <div className="grid-overlay" />
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <div className="orb orb-3" />
      <div className="orb orb-4" />

      {/* ══ NAVBAR ══ */}
      <nav className="navbar-glass sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-3 md:py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <Code2 size={15} className="text-white" />
            </div>
            <span className="font-black text-lg text-white">Code<span className="gradient-text">Spectra</span></span>
            <span className="text-[10px] font-bold text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full">AI</span>
          </div>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-400">
            {['Features', 'Demo', 'Pricing', 'Reviews'].map(item => (
              <a key={item} href={`#${item.toLowerCase()}`} className="hover:text-white transition-colors hover:text-indigo-300">{item}</a>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/app')} className="btn-primary text-sm py-2 px-5">
              Launch App <ArrowRight size={14} className="inline ml-1" />
            </button>
          </div>
        </div>
      </nav>

      {/* ══ HERO ══ */}
      <section className="max-w-7xl mx-auto px-6 pt-24 pb-20 text-center relative">
        <div className="hero-glow" />

        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass border border-indigo-500/20 text-indigo-300 text-xs font-semibold mb-8"
          >
            <Sparkles size={12} className="text-indigo-400" />
            Powered by Groq LLM · Lightning Fast AI Reviews
            <ChevronRight size={12} />
          </motion.div>

          <h1 className="text-5xl md:text-7xl font-black text-white leading-tight mb-6 tracking-tight">
            Your AI Code Reviewer
            <br />
            <span className="block mt-3 min-h-[1.2em]"><TypingAnimation /></span>
          </h1>

          <p className="text-lg md:text-xl text-gray-400 max-w-2xl mx-auto mb-10 leading-relaxed">
            Paste your code and get <strong className="text-white">instant, line-by-line AI analysis</strong> across bugs, security, performance, and style.
          </p>

          <div className="flex items-center justify-center gap-4 flex-wrap">
            <motion.button
              whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/app')}
              className="btn-primary text-base py-3.5 px-8 flex items-center gap-2"
            >
              Review My Code Now <ArrowRight size={18} />
            </motion.button>
            <a href="#features" className="btn-secondary text-base py-3 px-8">See Features</a>
          </div>
        </motion.div>

        {/* Demo card */}
        <motion.div
          initial={{ opacity: 0, y: 80 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.9, type: 'spring', stiffness: 60 }}
          className="mt-20 relative"
          id="demo"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/20 via-violet-500/20 to-cyan-500/20 rounded-3xl blur-2xl scale-105" />
          <div className="relative glass rounded-3xl p-1.5 shadow-2xl border border-white/10 max-w-5xl mx-auto">
            <div className="bg-white/5 rounded-t-2xl px-4 py-3 flex items-center gap-2 border-b border-white/5">
              <div className="w-3 h-3 rounded-full bg-red-500/70" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/70" />
              <div className="w-3 h-3 rounded-full bg-green-500/70" />
              <div className="mx-auto text-xs text-gray-500 font-mono">codespectra.ai/app</div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-0 rounded-b-2xl overflow-hidden min-h-[300px]">
              <div className="bg-[#0d0b1e] p-5 text-left">
                <div className="text-xs text-gray-500 mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />Python · main.py
                </div>
                <pre className="text-xs font-mono leading-relaxed font-['JetBrains_Mono']">
                  <span className="text-purple-400">def </span><span className="text-yellow-300">get_user</span><span className="text-white">(user_id):</span>{'\n'}
                  <span className="text-white">    query = </span><span className="text-red-300">"SELECT * WHERE id="</span><span className="text-white"> + user_id</span>{'\n'}
                  <span className="text-blue-300 bg-red-500/15 block px-1 rounded">    cursor.execute(query)</span>
                  <span className="text-red-400 text-[10px]">  ⚠ SQL Injection Risk!</span>{'\n'}
                  <span className="text-purple-400">    return </span><span className="text-white">cursor.fetchone()</span>
                </pre>
              </div>
              <div className="bg-white/3 p-5 text-left space-y-3 border-l border-white/5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">AI Review</span>
                  <span className="text-2xl font-black gradient-text">7.2<span className="text-xs text-gray-500 font-normal">/10</span></span>
                </div>
                {[{ label: 'Security', val: 50, color: 'from-red-500 to-rose-500' }, { label: 'Performance', val: 65, color: 'from-violet-500 to-purple-500' }, { label: 'Style', val: 85, color: 'from-blue-500 to-indigo-500' }].map(s => (
                  <div key={s.label}>
                    <div className="flex justify-between text-xs text-gray-500 mb-1"><span>{s.label}</span><span>{s.val}%</span></div>
                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full bg-gradient-to-r ${s.color}`} style={{ width: `${s.val}%` }} />
                    </div>
                  </div>
                ))}
                <div className="glass rounded-xl p-3 border border-red-500/20 bg-red-500/5">
                  <span className="text-red-400 font-semibold text-xs">🔒 High · Security · Line 3</span>
                  <p className="text-gray-400 mt-1 text-xs">SQL injection vulnerability detected. Use parameterized queries.</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ══ STATS ══ */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="glass rounded-3xl p-8 border border-white/8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat, i) => {
              const Icon = stat.icon
              return (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="text-center"
                >
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto mb-3">
                    <Icon size={18} className="text-indigo-400" />
                  </div>
                  <p className="text-3xl md:text-4xl font-black gradient-text mb-1">
                    <AnimatedCounter to={stat.value} suffix={stat.suffix} />
                  </p>
                  <p className="text-sm text-gray-500 font-medium">{stat.label}</p>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ══ FEATURES ══ */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <motion.span initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Features</motion.span>
          <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }} className="text-4xl md:text-5xl font-black text-white mt-3">
            Everything your code needs
          </motion.h2>
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.2 }} className="text-gray-400 text-lg mt-4 max-w-xl mx-auto">
            Six dimensions of analysis to make your code production-ready.
          </motion.p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => {
            const Icon = f.icon
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: f.delay }}
                whileHover={{ y: -6, transition: { duration: 0.2 } }}
                className="glass-card rounded-2xl p-6 group cursor-default"
                style={{ '--glow': f.glow } as React.CSSProperties}
              >
                <div className={`inline-flex p-3 rounded-xl bg-gradient-to-br ${f.color} mb-5 shadow-lg`} style={{ boxShadow: `0 8px 24px ${f.glow}` }}>
                  <Icon size={20} className="text-white" />
                </div>
                <h3 className="font-bold text-white text-lg mb-2">{f.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{f.desc}</p>
              </motion.div>
            )
          })}
        </div>
      </section>

      {/* ══ PRICING ══ */}
      <section id="pricing" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Pricing</span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-3">Simple, transparent pricing</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center max-w-5xl mx-auto">
          {PRICING.map((plan, i) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
              className={`relative rounded-2xl p-7 ${plan.highlight ? 'neon-ring bg-gradient-to-br from-indigo-600/20 to-violet-600/20 border border-indigo-500/40 scale-105 z-10' : 'glass-card'}`}
            >
              {plan.highlight && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-indigo-500 to-violet-500 text-white text-xs font-bold px-4 py-1.5 rounded-full shadow-lg shadow-indigo-500/30">
                  MOST POPULAR
                </div>
              )}
              <h3 className="text-lg font-bold text-white mb-2">{plan.name}</h3>
              <div className="flex items-end gap-1 mb-4">
                <span className="text-4xl font-black gradient-text">{plan.price}</span>
                {plan.period && <span className="text-gray-400 font-medium mb-1">{plan.period}</span>}
              </div>
              <p className="text-sm text-gray-400 mb-7">{plan.desc}</p>
              <ul className="space-y-3 mb-7">
                {plan.features.map(f => (
                  <li key={f} className="flex items-center gap-3 text-sm text-gray-300">
                    <span className="w-5 h-5 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 text-xs flex-shrink-0">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <button className={`w-full py-3 rounded-xl font-bold transition-all duration-300 ${plan.highlight ? 'btn-primary' : 'btn-secondary'}`}>
                {plan.cta}
              </button>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ══ TESTIMONIALS ══ */}
      <section id="reviews" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Testimonials</span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-3">Loved by developers</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
              className="glass-card rounded-2xl p-6"
            >
              <div className="flex items-center gap-1 mb-4">
                {Array.from({ length: t.stars }).map((_, j) => <Star key={j} size={13} className="text-amber-400 fill-amber-400" />)}
              </div>
              <p className="text-gray-300 text-sm leading-relaxed mb-5">"{t.text}"</p>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${t.color} flex items-center justify-center text-white font-bold text-sm shadow-lg`}>{t.initials}</div>
                <div>
                  <p className="font-bold text-white text-sm">{t.name}</p>
                  <p className="text-xs text-gray-500">{t.role}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ══ CTA ══ */}
      <section className="max-w-7xl mx-auto px-6 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="relative rounded-3xl overflow-hidden p-12 text-center"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-600/30 via-violet-600/20 to-cyan-600/20" />
          <div className="absolute inset-0 border border-indigo-500/20 rounded-3xl" />
          <div className="absolute inset-0 glass" />
          <div className="relative z-10">
            <h2 className="text-4xl md:text-5xl font-black text-white mb-4">Ready to ship better code?</h2>
            <p className="text-gray-300 text-lg mb-8 max-w-xl mx-auto">Join thousands of developers using AI to catch bugs, security risks, and performance issues before they hit production.</p>
            <motion.button
              whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/app')}
              className="btn-primary text-lg py-4 px-10 inline-flex items-center gap-2"
            >
              Start Free Review <ArrowRight size={20} />
            </motion.button>
          </div>
        </motion.div>
      </section>

      {/* ══ FOOTER ══ */}
      <footer className="border-t border-white/5 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
              <Code2 size={13} className="text-white" />
            </div>
            <span className="font-black text-white">CodeSpectra <span className="gradient-text">AI</span></span>
          </div>
          <p className="text-sm text-gray-500">© {new Date().getFullYear()} CodeSpectra AI. Built with ❤️ and AI.</p>
          <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg text-gray-500 hover:text-white hover:bg-white/5 transition-colors">
            <GitBranch size={18} />
          </a>
        </div>
      </footer>
    </div>
  )
}
