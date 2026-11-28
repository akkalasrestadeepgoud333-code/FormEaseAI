import { useState, type FormEvent } from 'react'
import { ArrowRight, CheckCircle2, LogOut, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/authContext'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^\+?\d{7,15}$/

export function ProfilePage() {
  const { user, updateProfile, logout } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState(user?.full_name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [preferredLanguage, setPreferredLanguage] = useState<string>(user?.preferred_language ?? 'English')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!user) return null

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSaved(false)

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

    setBusy(true)
    try {
      await updateProfile({
        full_name: cleanName,
        email,
        phone: cleanPhone,
        preferred_language: preferredLanguage,
      })
      setSaved(true)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save your profile')
    } finally {
      setBusy(false)
    }
  }

  const signOut = async () => {
    await logout()
    navigate('/', { replace: true })
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Account</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Your profile</h1>
          <p className="mt-2 text-sm text-muted">Keep your details current so FormEase can personalise your workspace.</p>
        </div>
        <Link to="/forms" className="inline-flex items-center gap-2 self-start rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
          Open form workspace <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <section className="surface rounded-xl p-6">
          <h2 className="text-base font-semibold text-ink">Profile details</h2>
          <p className="mt-1 text-xs text-muted">Email must be unique across all accounts.</p>

          <form onSubmit={submit} className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="profile-name" className="text-sm font-medium text-ink">Full name</label>
              <input
                id="profile-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="profile-email" className="text-sm font-medium text-ink">Email address</label>
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="profile-phone" className="text-sm font-medium text-ink">Phone number</label>
              <input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="profile-language" className="text-sm font-medium text-ink">Preferred language</label>
              <select
                id="profile-language"
                value={preferredLanguage}
                onChange={(event) => setPreferredLanguage(event.target.value)}
                className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink"
              >
                <option>English</option>
                <option>Telugu</option>
                <option>Hindi</option>
              </select>
            </div>

            {error && (
              <p className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
                {error}
              </p>
            )}
            {saved && (
              <p className="sm:col-span-2 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-success">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Profile saved.
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="sm:col-span-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        </section>

        <div className="space-y-6">
          <section className="surface rounded-xl p-6">
            <h2 className="text-sm font-semibold text-ink">Account status</h2>
            <div className="mt-4 flex items-center gap-3 rounded-lg border border-line bg-canvas p-3">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-soft text-brand">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-medium text-ink">Authenticated</p>
                <p className="text-xs text-muted">Session active on this device</p>
              </div>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3 border-b border-line pb-3">
                <dt className="text-muted">Member since</dt>
                <dd className="text-ink">{new Date(user.created_at).toLocaleDateString()}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Account ID</dt>
                <dd className="truncate text-xs text-ink">{user.id.slice(0, 12)}</dd>
              </div>
            </dl>
          </section>

          <section className="surface rounded-xl p-6">
            <h2 className="text-sm font-semibold text-ink">Quick links</h2>
            <div className="mt-4 space-y-2 text-sm">
              <Link to="/dashboard" className="flex items-center justify-between rounded-lg border border-line bg-canvas px-3 py-2 text-ink hover:border-brand">
                Dashboard <ArrowRight className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              </Link>
              <Link to="/assistant" className="flex items-center justify-between rounded-lg border border-line bg-canvas px-3 py-2 text-ink hover:border-brand">
                AI assistant <ArrowRight className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              </Link>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-canvas"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
