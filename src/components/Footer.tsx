import { Link } from 'react-router-dom'
import { Logo } from './Logo'

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface" id="about">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-3 text-sm leading-6 text-muted">
              FormEase AI helps you understand, prepare and complete applications in a language you are comfortable with.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <span className="font-medium text-ink">Product</span>
              <Link className="text-muted hover:text-brand" to="/applications">Applications</Link>
              <Link className="text-muted hover:text-brand" to="/assistant">AI Assistant</Link>
              <Link className="text-muted hover:text-brand" to="/scanner">Document Scanner</Link>
              <Link className="text-muted hover:text-brand" to="/mobile">Mobile app</Link>
            </div>
            <div className="flex flex-col gap-2">
              <span className="font-medium text-ink">Account</span>
              <Link className="text-muted hover:text-brand" to="/dashboard">Dashboard</Link>
              <Link className="text-muted hover:text-brand" to="/dashboard">Preferences</Link>
            </div>
            <div className="flex flex-col gap-2">
              <span className="font-medium text-ink">Trust</span>
              <span className="text-muted">Official sources first</span>
              <span className="text-muted">No automated submission</span>
            </div>
          </div>
        </div>
        <div className="mt-8 border-t border-line pt-6 text-xs text-muted">
          FormEase AI is an assistant, not a government department. Check every draft and submit only on the official portal.
        </div>
      </div>
    </footer>
  )
}
