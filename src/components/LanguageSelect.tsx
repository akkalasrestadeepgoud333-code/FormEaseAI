import { Languages } from 'lucide-react'
import type { Language } from '../lib/assistant'
import { useLanguage } from '../lib/languageContext'

export function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage } = useLanguage()

  return (
    <label className={compact ? 'relative flex items-center' : 'flex flex-col gap-1.5'}>
      <span className={compact ? 'sr-only' : 'text-xs font-medium uppercase tracking-wide text-muted'}>
        Language
      </span>
      <span className="relative flex items-center">
        <Languages className="pointer-events-none absolute left-2.5 h-4 w-4 text-muted" aria-hidden="true" />
        <select
          value={language}
          onChange={(event) => setLanguage(event.target.value as Language)}
          aria-label="Select language"
          className="h-9 rounded-lg border border-line bg-surface pl-8 pr-7 text-sm text-ink outline-none transition-colors hover:border-brand/40 focus:border-brand"
        >
          <option value="English">English</option>
          <option value="Telugu">తెలుగు</option>
          <option value="Hindi">हिन्दी</option>
        </select>
      </span>
    </label>
  )
}
