import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { supabase } from '../lib/supabase'
import Dialog from './Dialog'

interface Props {
  isOpen: boolean
  onClose: () => void
}

type Mode = 'signin' | 'signup' | 'reset'

const TEXT: Record<Mode, { title: string; description: string; submit: string; busy: string }> = {
  signin: { title: 'Sign in', description: 'Keeps your review history on every device.', submit: 'Sign in', busy: 'Signing in' },
  signup: { title: 'Create an account', description: 'Keeps your review history on every device.', submit: 'Create account', busy: 'Creating account' },
  reset: { title: 'Reset your password', description: 'We will email you a link to set a new one.', submit: 'Send reset link', busy: 'Sending' },
}

export default function AuthModal({ isOpen, onClose }: Props) {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  if (!isOpen) return null

  const switchTo = (next: Mode) => { setMode(next); setError(null); setMessage(null) }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setMessage(null)
    try {
      if (mode === 'signup') {
        const { error: err } = await supabase.auth.signUp({ email, password })
        if (err) throw err
        setMode('signin')
        setMessage('Check your email to confirm your account, then sign in.')
      } else if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password })
        if (err) throw err
        onClose()
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/app` })
        if (err) throw err
        setMessage('Reset link sent. Check your email.')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'That did not work. Try again.')
    } finally {
      setLoading(false)
    }
  }

  const text = TEXT[mode]
  const link = 'rounded px-1 font-semibold text-primary-300 hover:text-primary-200'

  return (
    <Dialog title={text.title} description={text.description} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="auth-email" className="block text-sm font-medium text-neutral-200">Email</label>
          <input id="auth-email" name="email" data-autofocus type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="field mt-1.5" />
        </div>

        {mode !== 'reset' && (
          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-neutral-200">Password</label>
            <div className="relative mt-1.5">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby={mode === 'signup' ? 'auth-password-hint' : undefined}
                className="field pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-lg text-neutral-400 hover:text-white"
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            {mode === 'signup' && <p id="auth-password-hint" className="mt-1.5 text-sm text-neutral-400">At least 6 characters.</p>}
          </div>
        )}

        {mode === 'signup' && (
          <p className="text-sm text-neutral-400">
            Read the <a href="/privacy" target="_blank" className={link}>privacy policy</a> and <a href="/terms" target="_blank" className={link}>terms</a>.
          </p>
        )}

        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        {message && <p role="status" className="text-sm text-emerald-300">{message}</p>}

        <button type="submit" disabled={loading} className="btn-primary w-full">{loading ? text.busy : text.submit}</button>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-300">
        {mode === 'signin' ? (
          <>
            <span>New here? <button type="button" onClick={() => switchTo('signup')} className={link}>Create an account</button></span>
            <button type="button" onClick={() => switchTo('reset')} className={link}>Forgot password?</button>
          </>
        ) : (
          <button type="button" onClick={() => switchTo('signin')} className={link}>Back to sign in</button>
        )}
      </div>
    </Dialog>
  )
}
