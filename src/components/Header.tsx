import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../lib/authContext'
import { LanguageSelect } from './LanguageSelect'
import { Logo } from './Logo'

const links = [
  { label: 'Home', to: '/' },
  { label: 'Explore Applications', to: '/applications' },
  { label: 'Fill a Form', to: '/forms' },
  { label: 'Power Suite', to: '/features' },
  { label: 'Recovery Lab', to: '/recovery' },
  { label: 'How It Works', to: '/#how-it-works' },
  { label: 'About', to: '/#about' },
]

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm transition-colors ${
    isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-brand-soft hover:text-ink'
  }`

export function Header() {
  const [open, setOpen] = useState(false)
  const { user } = useAuth()

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {links.map((link) => (
            <NavLink key={link.label} to={link.to} className={navClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <LanguageSelect compact />
          {user ? (
            <Link to="/profile" className="rounded-md px-3 py-2 text-sm text-muted hover:text-ink">
              {user.full_name.split(' ')[0]}
            </Link>
          ) : (
            <Link to="/login" className="rounded-md px-3 py-2 text-sm text-muted hover:text-ink">
              Sign In
            </Link>
          )}
          <Link
            to={user ? '/profile' : '/register'}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover"
          >
            {user ? 'My Profile' : 'Get Started'}
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface lg:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-line bg-surface px-4 py-3 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {links.map((link) => (
              <NavLink key={link.label} to={link.to} className={navClass} onClick={() => setOpen(false)}>
                {link.label}
              </NavLink>
            ))}
            <div className="mt-2 flex items-center justify-between border-t border-line pt-3">
              <LanguageSelect compact />
              <div className="flex items-center gap-2">
                {user ? (
                  <Link to="/profile" className="rounded-md px-3 py-2 text-sm text-muted" onClick={() => setOpen(false)}>
                    Profile
                  </Link>
                ) : (
                  <Link to="/login" className="rounded-md px-3 py-2 text-sm text-muted" onClick={() => setOpen(false)}>
                    Sign In
                  </Link>
                )}
                <Link
                  to={user ? '/profile' : '/register'}
                  className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white"
                  onClick={() => setOpen(false)}
                >
                  {user ? 'My Profile' : 'Get Started'}
                </Link>
              </div>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
