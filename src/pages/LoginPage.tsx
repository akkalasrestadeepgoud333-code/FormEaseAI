import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/authContext'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) navigate('/profile', { replace: true })
  }, [user, navigate])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!EMAIL_RE.test(email)) {
      setError('Enter a valid email address.')
      return
    }
    if (!password) {
      setError('Enter your password.')
      return
    }

    setBusy(true)
    try {
      await login({ email, password })
      const from = (location.state as { from?: string } | null)?.from
      navigate(from ?? '/profile', { replace: true })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not sign in')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1fr] lg:px-8">
      <section className="relative hidden overflow-hidden rounded-2xl bg-ink p-10 text-white lg:block">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-brand/30 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/60">FormEase AI</p>
            <h1 className="mt-6 max-w-md text-4xl font-semibold leading-tight tracking-tight">
              Your applications, documents and next steps in one secure place.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-7 text-white/70">
              Sign in to keep your profile, preferred language and form drafts together while you use the assistant.
            </p>
          </div>
          <div className="space-y-4">
            {[
              ['Encrypted passwords', 'Your password is stored as a salted PBKDF2 hash, never as plain text.'],
              ['Unique accounts', 'Each email can register only one account.'],
              ['Private profile', 'Your profile details remain on this local FormEase database.'],
            ].map(([title, body]) => (
              <div key={title} className="flex gap-3 rounded-xl border border-white/10 bg-white/5 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-soft" aria-hidden="true" />
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="mt-1 text-xs leading-5 text-white/60">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="surface rounded-2xl p-8 sm:p-10">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Welcome back</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Sign in to your account</h2>
        <p className="mt-2 text-sm text-muted">Use the email and password you registered with.</p>

        <form onSubmit={submit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="email" className="text-sm font-medium text-ink">Email address</label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3">
              <Mail className="h-4 w-4 text-muted" aria-hidden="true" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full bg-transparent py-2.5 text-sm text-ink outline-none"
                placeholder="you@example.com"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="text-sm font-medium text-ink">Password</label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3">
              <LockKeyhole className="h-4 w-4 text-muted" aria-hidden="true" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full bg-transparent py-2.5 text-sm text-ink outline-none"
                placeholder="Your password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="text-muted hover:text-ink"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60"
          >
            Sign in <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <p className="mt-6 text-sm text-muted">
          New to FormEase?{' '}
          <Link to="/register" className="font-medium text-brand hover:underline">
            Create an account
          </Link>
        </p>
      </section>
    </div>
  )
}
