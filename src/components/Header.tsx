import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ClipboardList, House, Menu, MessageCircle, X } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../lib/authContext'
import { useLanguage } from '../lib/languageContext'
import { uiCopy } from '../lib/uiCopy'
import { LanguagePills } from './LanguagePills'
import { Logo } from './Logo'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-base transition-colors ${
    isActive ? 'bg-brand-soft font-semibold text-brand' : 'text-ink hover:bg-brand-soft'
  }`

export function Header() {
  const [open, setOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const { user } = useAuth()
  const { language } = useLanguage()
  const ui = uiCopy[language].nav
  const moreRef = useRef<HTMLDivElement>(null)
  const closeAll = () => {
    setOpen(false)
    setMoreOpen(false)
  }

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) setMoreOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const main = [
    { label: ui.home, to: '/', icon: House, end: true },
    { label: ui.fill, to: '/fill', icon: ClipboardList, end: false },
    { label: ui.ask, to: '/assistant', icon: MessageCircle, end: false },
  ]
  const more = [
    { label: ui.explore, to: '/applications' },
    { label: ui.scan, to: '/forms' },
    { label: ui.tools, to: '/features' },
    { label: ui.recovery, to: '/recovery' },
    { label: ui.mobile, to: '/mobile' },
  ]

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {main.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={navClass} onClick={closeAll}>
              <link.icon className="h-5 w-5" aria-hidden="true" /> {link.label}
            </NavLink>
          ))}
          <div className="relative" ref={moreRef}>
            <button type="button" onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-3 text-base text-ink hover:bg-brand-soft">
              {ui.more} <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
            {moreOpen && (
              <div className="absolute right-0 mt-1 w-56 overflow-hidden rounded-2xl border border-line bg-surface py-1 shadow-xl">
                {more.map((link) => (
                  <Link key={link.to} to={link.to} onClick={closeAll} className="block px-4 py-3 text-base text-ink no-underline hover:bg-brand-soft">
                    {link.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <LanguagePills size="sm" />
          <Link to={user ? '/profile' : '/login'} onClick={closeAll} className="inline-flex min-h-11 items-center rounded-xl px-3 text-base text-muted no-underline hover:text-ink">
            {user ? user.full_name.split(' ')[0] : ui.signIn}
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-surface lg:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-line bg-surface px-4 py-4 lg:hidden">
          <LanguagePills size="sm" />
          <nav className="mt-3 flex flex-col gap-1" aria-label="Mobile navigation">
            {main.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className={navClass} onClick={closeAll}>
                <link.icon className="h-5 w-5" aria-hidden="true" /> {link.label}
              </NavLink>
            ))}
            <div className="my-2 border-t border-line" />
            {more.map((link) => (
              <NavLink key={link.to} to={link.to} className={navClass} onClick={closeAll}>
                {link.label}
              </NavLink>
            ))}
            <div className="my-2 border-t border-line" />
            <NavLink to={user ? '/profile' : '/login'} className={navClass} onClick={closeAll}>
              {user ? ui.profile : ui.signIn}
            </NavLink>
          </nav>
        </div>
      )}
    </header>
  )
}
