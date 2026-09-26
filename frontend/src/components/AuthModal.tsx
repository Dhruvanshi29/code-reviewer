import { useState } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Mail, Lock, Loader2, LogIn, AlertCircle, AlertTriangle, Eye, EyeOff, Sparkles } from 'lucide-react'
import { useFocusTrap } from '../hooks/useFocusTrap'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const modalRef = useFocusTrap<HTMLDivElement>(isOpen, onClose)

  const reset = () => { setError(null); setMessage(null) }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    reset()

    try {
      if (mode === 'signup') {
        const { error: err } = await supabase.auth.signUp({ email, password })
        if (err) throw err
        setMessage('Check your email to confirm your account, then sign in.')
        setMode('signin')
      } else if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password })
        if (err) throw err
        onClose()
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/app`,
        })
        if (err) throw err
        setMessage('Password reset email sent. Check your inbox.')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  if (!isSupabaseConfigured) {
    return (
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-md" />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md glass-strong rounded-2xl p-7"
            >
              <button onClick={onClose} className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5">
                <X size={18} />
              </button>
              <div className="text-center mb-6">
                <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/20 rounded-xl mx-auto flex items-center justify-center mb-4">
                  <AlertTriangle size={22} className="text-amber-400" />
                </div>
                <h2 className="text-xl font-bold text-white mb-2">Supabase Not Configured</h2>
                <p className="text-gray-400 text-sm">Set up your Supabase credentials to enable authentication.</p>
              </div>
              <div className="bg-amber-500/8 border border-amber-500/20 text-amber-300 text-xs p-4 rounded-xl mb-5 space-y-1.5">
                <p className="font-semibold text-amber-400 mb-2">To enable authentication:</p>
                <p>1. Create a project at <a href="https://supabase.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-amber-200">supabase.com</a></p>
                <p>2. Copy your project URL and anon key</p>
                <p>3. Add to <code className="bg-amber-900/30 px-1.5 py-0.5 rounded">.env.local</code></p>
              </div>
              <button onClick={onClose} className="btn-primary w-full">Close</button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    )
  }

  const titles = { signin: 'Welcome Back', signup: 'Create Account', reset: 'Reset Password' }
  const subtitles = { signin: 'Sign in to save your review history.', signup: 'Join thousands of developers.', reset: 'We\'ll send you a reset link.' }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-md" />

          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="relative w-full max-w-md glass-strong rounded-2xl overflow-hidden"
          >
            {/* Top gradient bar */}
            <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500" />

            <div className="p-7">
              <button onClick={onClose} className="absolute top-5 right-5 text-gray-500 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/5">
                <X size={16} />
              </button>

              <div className="text-center mb-7">
                <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-xl mx-auto flex items-center justify-center mb-4 shadow-lg shadow-indigo-500/30">
                  {mode === 'reset' ? <Mail size={22} className="text-white" /> : <LogIn size={22} className="text-white" />}
                </div>
                <h2 id="auth-modal-title" className="text-2xl font-bold text-white mb-1">{titles[mode]}</h2>
                <p className="text-gray-400 text-sm">{subtitles[mode]}</p>
              </div>

              <AnimatePresence mode="wait">
                {error && (
                  <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-xl mb-4 flex items-center gap-2">
                    <AlertCircle size={15} className="flex-shrink-0" />{error}
                  </motion.div>
                )}
                {message && (
                  <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm p-3 rounded-xl mb-4 flex items-center gap-2">
                    <Sparkles size={15} className="flex-shrink-0" />{message}
                  </motion.div>
                )}
              </AnimatePresence>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Email</label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input
                      type="email" required value={email} onChange={e => setEmail(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 text-white rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60 focus:bg-white/8 transition-all placeholder-gray-600"
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1.5">Password</label>
                    <div className="relative">
                      <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                      <input
                        type={showPassword ? 'text' : 'password'} required value={password} onChange={e => setPassword(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 text-white rounded-xl pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:border-indigo-500/60 focus:bg-white/8 transition-all placeholder-gray-600"
                        placeholder="••••••••" minLength={6}
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors">
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'signin' && (
                  <div className="text-right">
                    <button type="button" onClick={() => { setMode('reset'); reset() }} className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors">
                      Forgot password?
                    </button>
                  </div>
                )}

                <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2 mt-2">
                  {loading && <Loader2 size={15} className="animate-spin" />}
                  {mode === 'signin' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Send Reset Link'}
                </button>
              </form>

              <div className="mt-5 text-center space-y-2">
                {mode === 'signin' && (
                  <button onClick={() => { setMode('signup'); reset() }} className="text-sm text-gray-400 hover:text-indigo-300 transition-colors">
                    Don't have an account? <span className="text-indigo-400 font-semibold">Sign up</span>
                  </button>
                )}
                {mode === 'signup' && (
                  <button onClick={() => { setMode('signin'); reset() }} className="text-sm text-gray-400 hover:text-indigo-300 transition-colors">
                    Already have an account? <span className="text-indigo-400 font-semibold">Sign in</span>
                  </button>
                )}
                {mode === 'reset' && (
                  <button onClick={() => { setMode('signin'); reset() }} className="text-sm text-indigo-400 hover:text-indigo-300 transition-colors">
                    ← Back to sign in
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
