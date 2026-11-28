import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, LockKeyhole, Mail, Phone, ShieldCheck, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/authContext'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^\+?\d{7,15}$/

export function RegisterPage() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [preferredLanguage, setPreferredLanguage] = useState('English')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) navigate('/profile', { replace: true })
  }, [user, navigate])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    const cleanName = fullName.trim()
    const cleanPhone = phone.replace(/[\s-]/g, '')

    if (cleanName.length < 2 || cleanName.length > 80) {
      setError('Full name must be between 2 and 80 characters.')
      return
    }
    if (!EMAIL_RE.test(email)) {
      setError('Enter a valid email address.')
      return
    }
    if (cleanPhone && !PHONE_RE.test(cleanPhone)) {
      setError('Enter a valid phone number or leave it blank.')
      return
    }
    if (password.length < 8 || password.length > 128) {
      setError('Password must be between 8 and 128 characters.')
      return
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password must include at least one letter and one number.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setBusy(true)
    try {
      await register({
        full_name: cleanName,
        email,
        phone: cleanPhone,
        preferred_language: preferredLanguage,
        password,
      })
      navigate('/profile', { replace: true })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create your account')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="surface rounded-2xl p-8 sm:p-10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Create account</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Start your FormEase profile</h1>
            <p className="mt-2 text-sm text-muted">One account per email, with local encrypted password storage.</p>
          </div>
          <span className="hidden rounded-xl bg-brand-soft p-3 text-brand sm:block">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
        </div>

        <form onSubmit={submit} className="mt-8 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="full_name" className="text-sm font-medium text-ink">Full name</label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3">
              <UserRound className="h-4 w-4 text-muted" aria-hidden="true" />
              <input
                id="full_name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                autoComplete="name"
                className="w-full bg-transparent py-2.5 text-sm text-ink outline-none"
                placeholder="Your full name"
              />
            </div>
          </div>

          <div>
            <label htmlFor="email" className="text-sm font-medium text-ink">Email address</label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3">
              <Mail className="h-4 w-4 text-muted" aria-hidden="true" />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                className="w-full bg-transparent py-2.5 text-sm text-ink outline-none"
                placeholder="you@example.com"
              />
            </div>
          </div>

          <div>
            <label htmlFor="phone" className="text-sm font-medium text-ink">Phone number <span className="text-muted">(optional)</span></label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3">
              <Phone className="h-4 w-4 text-muted" aria-hidden="true" />
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                autoComplete="tel"
                className="w-full bg-transparent py-2.5 text-sm text-ink outline-none"
                placeholder="9876543210"
              />
            </div>
          </div>

          <div>
            <label htmlFor="preferred_language" className="text-sm font-medium text-ink">Preferred language</label>
            <select
              id="preferred_language"
              value={preferredLanguage}
              onChange={(event) => setPreferredLanguage(event.target.value)}
              className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink"
            >
              <option>English</option>
              <option>Telugu</option>
              <option>Hindi</option>
            </select>
          </div>

          <div>
            <label htmlFor="password" className="text-sm font-medium text-ink">Password</label>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-canvas px-3">
              <LockKeyhole className="h-4 w-4 text-muted" aria-hidden="true" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                className="w-full bg-transparent py-2.5 text-sm text-ink outline-none"
                placeholder="At least 8 characters"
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

          <div className="sm:col-span-2">
            <label htmlFor="confirm_password" className="text-sm font-medium text-ink">Confirm password</label>
            <input
              id="confirm_password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none"
              placeholder="Repeat your password"
            />
          </div>

          {error && (
            <p className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="sm:col-span-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60"
          >
            {busy ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-sm text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
