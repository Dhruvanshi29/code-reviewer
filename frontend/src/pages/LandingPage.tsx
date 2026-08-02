import { useState, useEffect, useRef } from 'react'
import { motion, useInView, useMotionValue, useTransform, animate } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { 
  Shield, Zap, Bug, Sparkles, BookOpen, 
  GitBranch, ExternalLink, ArrowRight, Code2, Star,
  ChevronRight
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
    const delay = deleting ? 40 : 80

    const timeout = setTimeout(() => {
      if (!deleting) {
        setText(phrase.slice(0, charIndex + 1))
        if (charIndex + 1 === phrase.length) {
          setTimeout(() => setDeleting(true), 2000)
        } else {
          setCharIndex(c => c + 1)
        }
      } else {
        setText(phrase.slice(0, charIndex - 1))
        if (charIndex === 0) {
          setDeleting(false)
          setPhraseIndex(p => (p + 1) % TYPING_PHRASES.length)
        } else {
          setCharIndex(c => c - 1)
        }
      }
    }, delay)

    return () => clearTimeout(timeout)
  }, [charIndex, deleting, phraseIndex])

  return (
    <span className="gradient-text">
      {text}
      <span className="typing-cursor" />
    </span>
  )
}

const features = [
  {
    icon: Bug,
    title: 'Bug Detection',
    desc: 'AI identifies runtime errors, logic flaws, and edge cases before they reach production.',
    gradient: 'from-orange-400 to-amber-500',
    bg: 'from-orange-50 to-amber-50',
    border: 'border-orange-100',
    delay: 0.1,
  },
  {
    icon: Shield,
    title: 'Security Audit',
    desc: 'Detects SQL injection, XSS, insecure dependencies, and OWASP Top 10 vulnerabilities.',
    gradient: 'from-red-400 to-rose-500',
    bg: 'from-red-50 to-rose-50',
    border: 'border-red-100',
    delay: 0.2,
  },
  {
    icon: Zap,
    title: 'Performance Insights',
    desc: 'Spot O(n²) complexities, memory leaks, and unnecessary re-renders instantly.',
    gradient: 'from-violet-400 to-purple-500',
    bg: 'from-violet-50 to-purple-50',
    border: 'border-violet-100',
    delay: 0.3,
  },
  {
    icon: Sparkles,
    title: 'Style & Formatting',
    desc: 'Enforces clean, readable code with language-specific style conventions.',
    gradient: 'from-blue-400 to-indigo-500',
    bg: 'from-blue-50 to-indigo-50',
    border: 'border-blue-100',
    delay: 0.4,
  },
  {
    icon: BookOpen,
    title: 'Best Practices',
    desc: 'Guides you toward industry-standard patterns and maintainable architecture.',
    gradient: 'from-emerald-400 to-teal-500',
    bg: 'from-emerald-50 to-teal-50',
    border: 'border-emerald-100',
    delay: 0.5,
  },
  {
    icon: Code2,
    title: 'Auto-Fix Code',
    desc: 'Apply AI-generated fixes directly in the editor with a single click.',
    gradient: 'from-primary-400 to-violet-500',
    bg: 'from-primary-50 to-violet-50',
    border: 'border-primary-100',
    delay: 0.6,
  },
]

const testimonials = [
  {
    name: 'Sarah Chen',
    role: 'Senior Engineer @ Stripe',
    text: 'CodeSpectra caught a critical SQL injection vulnerability in our payment flow that our team missed in 3 code reviews. Incredible tool.',
    initials: 'SC',
    color: 'from-violet-500 to-purple-600',
    stars: 5,
  },
  {
    name: 'Marcus Rodriguez',
    role: 'Lead Dev @ Vercel',
    text: 'We integrated CodeSpectra into our CI/CD and reduced production bugs by 60% in the first month. The AI explanations are clear and actionable.',
    initials: 'MR',
    color: 'from-indigo-500 to-blue-600',
    stars: 5,
  },
  {
    name: 'Priya Patel',
    role: 'Freelance Developer',
    text: 'As a solo developer, CodeSpectra is like having a senior engineer reviewing every PR. Worth every penny — and the free tier is already amazing.',
    initials: 'PP',
    color: 'from-emerald-500 to-teal-600',
    stars: 5,
  },
]

const stats = [
  { value: 10, suffix: 'M+', label: 'Lines Reviewed' },
  { value: 50, suffix: 'K+', label: 'Developers' },
  { value: 5, suffix: '★', label: 'Rating' },
  { value: 100, suffix: '%', label: 'Uptime' },
]

function AnimatedCounter({ to, suffix = '' }: { to: number, suffix?: string }) {
  const count = useMotionValue(0)
  const rounded = useTransform(count, latest => Math.round(latest) + suffix)
  const ref = useRef(null)
  const inView = useInView(ref, { once: true })

  useEffect(() => {
    if (inView) {
      animate(count, to, { duration: 2, ease: "easeOut" })
    }
  }, [inView, count, to])

  return <motion.span ref={ref}>{rounded}</motion.span>
}

const PRICING = [
  {
    name: 'Developer',
    price: 'Free',
    desc: 'Perfect for individual developers and side projects.',
    features: ['Up to 50 reviews/month', 'Basic code analysis', 'Standard languages', 'Community support'],
    cta: 'Start Free',
    highlight: false
  },
  {
    name: 'Pro',
    price: '$19',
    period: '/mo',
    desc: 'For professional developers who need deeper insights.',
    features: ['Unlimited reviews', 'Advanced security audits', 'Custom rulesets', 'Priority email support'],
    cta: 'Upgrade to Pro',
    highlight: true
  },
  {
    name: 'Team',
    price: '$49',
    period: '/user/mo',
    desc: 'For teams that need collaboration and governance.',
    features: ['Everything in Pro', 'Team dashboards', 'CI/CD integration', 'Dedicated account manager'],
    cta: 'Contact Sales',
    highlight: false
  }
]

function FeatureCard({ feature }: { feature: typeof features[0], index: number }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-50px' })
  const Icon = feature.icon
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ delay: feature.delay, duration: 0.5 }}
      className={`glass-card rounded-2xl p-6 border bg-gradient-to-br ${feature.bg} ${feature.border}`}
    >
      <div className={`inline-flex p-3 rounded-xl bg-gradient-to-br ${feature.gradient} mb-4 shadow-lg`}>
        <Icon size={22} className="text-white" />
      </div>
      <h3 className="font-bold text-gray-800 text-lg mb-2">{feature.title}</h3>
      <p className="text-gray-500 text-sm leading-relaxed">{feature.desc}</p>
    </motion.div>
  )
}

export default function LandingPage() {
  const navigate = useNavigate()
  const heroRef = useRef(null)
  const statsRef = useRef(null)
  const statsInView = useInView(statsRef, { once: true })

  return (
    <div className="min-h-screen">
      <div className="mesh-gradient" />
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <div className="orb orb-3" />

      {/* ══════════════════ NAVBAR ══════════════════ */}
      <nav className="navbar-glass sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-3 md:py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 md:gap-2.5">
            <div className="w-7 h-7 md:w-8 md:h-8 rounded-lg bg-gradient-to-br from-primary-500 to-violet-500 flex items-center justify-center shadow-md">
              <Code2 size={14} md:size={16} className="text-white" />
            </div>
            <span className="font-black text-lg md:text-xl text-gray-800">
              Code<span className="gradient-text">Spectra</span>
            </span>
            <span className="text-[10px] md:text-xs font-bold text-primary-500 bg-primary-50 border border-primary-100 px-1.5 md:px-2 py-0.5 rounded-full">AI</span>
          </div>

          <div className="hidden md:flex items-center gap-6 md:gap-8 text-xs md:text-sm font-medium text-gray-600">
            <a href="#features" className="hover:text-primary-600 transition-colors">Features</a>
            <a href="#demo" className="hover:text-primary-600 transition-colors">Demo</a>
            <a href="#testimonials" className="hover:text-primary-600 transition-colors">Reviews</a>
          </div>

          <div className="flex items-center gap-2 md:gap-3">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 md:p-2 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors"
            >
                          <GitBranch size={16} md:size={18} />
            </a>
            <button
              id="launch-app-nav-btn"
              onClick={() => navigate('/app')}
              className="btn-primary text-xs md:text-sm py-1.5 md:py-2 px-3 md:px-4"
            >
              Launch App
            </button>
          </div>
        </div>
      </nav>

      {/* ══════════════════ HERO ══════════════════ */}
      <section ref={heroRef} className="max-w-7xl mx-auto px-6 pt-20 pb-16 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary-50 border border-primary-100 text-primary-600 text-xs font-semibold mb-6">
            <Sparkles size={12} />
            Powered by Groq LLM · Lightning Fast AI Reviews
            <ChevronRight size={12} />
          </div>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-black text-gray-900 leading-tight mb-4 md:mb-6">
            Your AI Code Reviewer
            <br />
            <span className="block mt-2 min-h-[1.2em]">
              <TypingAnimation />
            </span>
          </h1>

          <p className="text-base md:text-xl text-gray-500 max-w-2xl mx-auto mb-6 md:mb-10 leading-relaxed px-4">
            Paste your Python, JavaScript, TypeScript, or Java code and get{' '}
            <strong className="text-gray-700">instant, line-by-line AI analysis</strong>{' '}
            across bugs, security, performance, and style.
          </p>

          <div className="flex items-center justify-center gap-3 md:gap-4 flex-wrap px-4">
            <button
              id="hero-cta-btn"
              onClick={() => navigate('/app')}
              className="btn-primary text-sm md:text-base py-2.5 md:py-3.5 px-6 md:px-8 flex items-center gap-1.5 md:gap-2"
            >
              Review My Code Now
              <ArrowRight size={16} md:size={18} />
            </button>
            <a
              href="#features"
              className="btn-secondary text-sm md:text-base py-2 px-6 md:px-8"
            >
              See Features
            </a>
          </div>
        </motion.div>

        {/* Demo preview card */}
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.8, type: 'spring', stiffness: 80 }}
          className="mt-12 md:mt-20 relative"
          id="demo"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-primary-500/20 via-violet-500/20 to-cyan-500/20 rounded-2xl md:rounded-3xl blur-xl md:blur-2xl scale-105" />
          <div className="relative glass rounded-2xl md:rounded-3xl p-1.5 shadow-2xl border border-white/60 max-w-5xl mx-auto">
            {/* Mock browser chrome */}
            <div className="bg-gray-100/80 rounded-t-xl md:rounded-t-2xl px-3 md:px-4 py-2 md:py-3 flex items-center gap-1.5 md:gap-2 border-b border-gray-200/60">
              <div className="w-2 h-2 md:w-3 md:h-3 rounded-full bg-red-400" />
              <div className="w-2 h-2 md:w-3 md:h-3 rounded-full bg-yellow-400" />
              <div className="w-2 h-2 md:w-3 md:h-3 rounded-full bg-green-400" />
              <div className="mx-auto text-[10px] md:text-xs text-gray-400 font-mono">codespectra.ai/app</div>
            </div>

            {/* Mock app UI */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-0 rounded-b-xl md:rounded-b-2xl overflow-hidden min-h-[280px] md:min-h-[320px]">
              {/* Editor side */}
              <div className="bg-[#1e1e3f] p-2 md:p-4 text-left">
                <div className="text-[10px] md:text-xs text-gray-400 mb-2 md:mb-3 flex items-center gap-1.5 md:gap-2">
                  <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Python · main.py
                </div>
                <pre className="text-[10px] md:text-xs font-mono leading-relaxed">
                  <span className="text-purple-400">def </span>
                  <span className="text-yellow-300">get_user</span>
                  <span className="text-white">(user_id):</span>
                  {'\n'}
                  <span className="text-white">    query = </span>
                  <span className="text-red-300">"SELECT * WHERE id="</span>
                  <span className="text-white"> + user_id</span>
                  {'\n'}
                  <span className="text-blue-300 bg-red-900/40 block px-0.5 md:px-1 rounded">    cursor.execute(query)  </span>
                  <span className="text-red-400 text-[8px] md:text-[10px]">  ⚠ SQL Injection Risk!</span>
                  {'\n'}
                  <span className="text-white">    </span>
                  <span className="text-purple-400">return </span>
                  <span className="text-white">cursor.fetchone()</span>
                </pre>
              </div>

              {/* Review side */}
              <div className="bg-white/60 p-2 md:p-4 text-left space-y-2 md:space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] md:text-xs font-bold text-gray-500 uppercase tracking-wider">AI Review</span>
                  <span className="text-xl md:text-2xl font-black text-primary-600">7.2<span className="text-[10px] md:text-xs text-gray-400 font-normal">/10</span></span>
                </div>
                {[
                  { label: 'Security', val: 50, color: 'bg-red-400' },
                  { label: 'Performance', val: 65, color: 'bg-violet-400' },
                  { label: 'Style', val: 85, color: 'bg-blue-400' },
                ].map(s => (
                  <div key={s.label}>
                    <div className="flex justify-between text-[10px] md:text-xs text-gray-500 mb-0.5 md:mb-1">
                      <span>{s.label}</span><span>{s.val}%</span>
                    </div>
                    <div className="h-1 md:h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${s.color}`} style={{ width: `${s.val}%` }} />
                    </div>
                  </div>
                ))}
                <div className="bg-red-50 border border-red-100 rounded-lg p-1.5 md:p-2.5 text-[10px] md:text-xs">
                  <span className="text-red-600 font-semibold">🔒 High · Security · Line 3</span>
                  <p className="text-gray-500 mt-1">SQL injection vulnerability detected.</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ══════════════════ STATS ══════════════════ */}
      <section ref={statsRef} className="max-w-7xl mx-auto px-6 py-12 md:py-16">
        <div className="glass rounded-2xl md:rounded-3xl p-4 md:p-8 border border-white/60">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={statsInView ? { opacity: 1, scale: 1 } : {}}
                transition={{ delay: i * 0.1, duration: 0.4 }}
                className="text-center"
              >
                <p className="text-2xl md:text-4xl font-black gradient-text mb-1">
                  <AnimatedCounter to={stat.value} suffix={stat.suffix} />
                </p>
                <p className="text-xs md:text-sm text-gray-500 font-medium">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════ FEATURES ══════════════════ */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-16 md:py-20">
        <div className="text-center mb-12 md:mb-16">
          <motion.span
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-xs md:text-sm font-bold text-primary-500 uppercase tracking-widest"
          >
            Features
          </motion.span>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl md:text-4xl lg:text-5xl font-black text-gray-900 mt-2"
          >
            Everything your code needs
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-gray-500 text-sm md:text-lg mt-4 max-w-xl mx-auto"
          >
            Six dimensions of analysis to make your code production-ready.
          </motion.p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {features.map((f, i) => <FeatureCard key={f.title} feature={f} index={i} />)}
        </div>
      </section>

      {/* ══════════════════ PRICING ══════════════════ */}
      <section id="pricing" className="max-w-7xl mx-auto px-6 py-16 md:py-20">
        <div className="text-center mb-12 md:mb-16">
          <motion.span
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-xs md:text-sm font-bold text-primary-500 uppercase tracking-widest"
          >
            Pricing
          </motion.span>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl md:text-4xl lg:text-5xl font-black text-gray-900 mt-2"
          >
            Simple, transparent pricing
          </motion.h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 items-center max-w-6xl mx-auto">
          {PRICING.map((plan, i) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
              className={`relative rounded-2xl md:rounded-3xl p-6 md:p-8 ${
                plan.highlight
                  ? 'bg-gradient-to-br from-primary-600 to-violet-600 text-white shadow-2xl scale-105 z-10'
                  : 'glass-card border border-white/60 text-gray-900'
              }`}
            >
              {plan.highlight && (
                <div className="absolute -top-3 md:-top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-amber-400 to-orange-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg">
                  MOST POPULAR
                </div>
              )}
              <h3 className={`text-lg md:text-xl font-bold mb-2 ${plan.highlight ? 'text-white' : 'text-gray-800'}`}>{plan.name}</h3>
              <div className="flex items-end gap-1 mb-4">
                <span className={`text-3xl md:text-4xl font-black ${plan.highlight ? 'text-white' : 'text-gray-900'}`}>{plan.price}</span>
                {plan.period && <span className={`font-medium mb-1 ${plan.highlight ? 'text-white/80' : 'text-gray-500'}`}>{plan.period}</span>}
              </div>
              <p className={`text-sm mb-6 md:mb-8 ${plan.highlight ? 'text-white/90' : 'text-gray-500'}`}>{plan.desc}</p>
              
              <ul className="space-y-3 md:space-y-4 mb-6 md:mb-8">
                {plan.features.map(f => (
                  <li key={f} className="flex items-start gap-2 md:gap-3 text-sm md:text-base">
                    <span className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center ${plan.highlight ? 'bg-white/20' : 'bg-primary-50 text-primary-500'}`}>
                      ✓
                    </span>
                    <span className={plan.highlight ? 'text-white' : 'text-gray-600'}>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                className={`w-full py-2.5 md:py-3 rounded-xl font-bold transition-all duration-300 ${
                  plan.highlight
                    ? 'bg-white text-primary-600 hover:bg-gray-50 shadow-xl'
                    : 'bg-primary-50 text-primary-600 hover:bg-primary-100'
                }`}
              >
                {plan.cta}
              </button>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ══════════════════ TESTIMONIALS ══════════════════ */}
      <section id="testimonials" className="max-w-7xl mx-auto px-6 py-16 md:py-20">
        <div className="text-center mb-12 md:mb-16">
          <span className="text-xs md:text-sm font-bold text-primary-500 uppercase tracking-widest">Testimonials</span>
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-black text-gray-900 mt-2">Loved by developers</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {testimonials.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
              className="glass-card rounded-2xl p-4 md:p-6 border border-gray-100"
            >
              <div className="flex items-center gap-1 mb-3 md:mb-4">
                {Array.from({ length: t.stars }).map((_, j) => (
                  <Star key={j} size={12} md:size={14} className="text-amber-400 fill-amber-400" />
                ))}
              </div>
              <p className="text-gray-600 text-sm md:text-base leading-relaxed mb-4 md:mb-5">"{t.text}"</p>
              <div className="flex items-center gap-2 md:gap-3">
                <div className={`w-8 h-8 md:w-10 md:h-10 rounded-full bg-gradient-to-br ${t.color} flex items-center justify-center text-white font-bold text-xs md:text-sm`}>
                  {t.initials}
                </div>
                <div>
                  <p className="font-bold text-gray-800 text-sm md:text-base">{t.name}</p>
                  <p className="text-xs md:text-sm text-gray-400">{t.role}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ══════════════════ CTA ══════════════════ */}
      <section className="max-w-7xl mx-auto px-6 pb-16 md:pb-24">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="relative rounded-2xl md:rounded-3xl overflow-hidden p-8 md:p-12 text-center"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-primary-600 via-violet-600 to-cyan-500" />
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAwIDEwIEwgNDAgMTAgTSAxMCAwIEwgMTAgNDAgTSAwIDIwIEwgNDAgMjAgTSAyMCAwIEwgMjAgNDAgTSAwIDMwIEwgNDAgMzAgTSAzMCAwIEwgMzAgNDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjA4KSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-40" />
          <div className="relative z-10">
            <h2 className="text-2xl md:text-4xl lg:text-5xl font-black text-white mb-3 md:mb-4">
              Ready to ship better code?
            </h2>
            <p className="text-white/80 text-sm md:text-lg mb-6 md:mb-8 max-w-xl mx-auto px-4">
              Join thousands of developers using AI to catch bugs, security risks, and performance issues before they hit production.
            </p>
            <button
              id="cta-final-btn"
              onClick={() => navigate('/app')}
              className="bg-white text-primary-600 font-bold text-base md:text-lg py-3 md:py-4 px-8 md:px-10 rounded-xl md:rounded-2xl hover:bg-white/90 transition-all duration-300 shadow-xl hover:shadow-2xl hover:-translate-y-1 flex items-center gap-2 mx-auto"
            >
              Start Free Review
              <ArrowRight size={18} md:size={20} />
            </button>
          </div>
        </motion.div>
      </section>

      {/* ══════════════════ FOOTER ══════════════════ */}
      <footer className="border-t border-gray-100 py-6 md:py-10">
        <div className="max-w-7xl mx-auto px-4 md:px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 md:w-7 md:h-7 rounded-lg bg-gradient-to-br from-primary-500 to-violet-500 flex items-center justify-center">
              <Code2 size={12} md:size={14} className="text-white" />
            </div>
            <span className="font-black text-gray-800 text-sm md:text-base">CodeSpectra <span className="gradient-text">AI</span></span>
          </div>
          <p className="text-xs md:text-sm text-gray-400">© {new Date().getFullYear()} CodeSpectra AI. Built with ❤️ and AI.</p>
          <div className="flex items-center gap-2 md:gap-4">
            <a href="https://github.com" target="_blank" rel="noopener noreferrer"
              className="p-1.5 md:p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
              <GitBranch size={16} md:size={18} />
            </a>
            <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer"
              className="p-1.5 md:p-2 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors">
              <ExternalLink size={16} md:size={18} />
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
