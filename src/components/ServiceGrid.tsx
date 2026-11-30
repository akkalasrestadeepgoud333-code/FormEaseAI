import { Building2, Car, CreditCard, FileText, Fingerprint, GraduationCap, Home, IndianRupee, Landmark, Plane, ScrollText, Users, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../lib/languageContext'
import { pick, toLang } from '../../shared/forms/i18n'
import { TEMPLATES } from '../../shared/forms/templates'

const ICONS: Record<string, { icon: LucideIcon; tint: string }> = {
  'aadhaar-card': { icon: Fingerprint, tint: 'bg-orange-100 text-orange-700' },
  'pan-card': { icon: CreditCard, tint: 'bg-sky-100 text-sky-700' },
  passport: { icon: Plane, tint: 'bg-indigo-100 text-indigo-700' },
  'learning-driving-licence': { icon: Car, tint: 'bg-emerald-100 text-emerald-700' },
  scholarship: { icon: GraduationCap, tint: 'bg-violet-100 text-violet-700' },
  'bank-account': { icon: Landmark, tint: 'bg-amber-100 text-amber-700' },
  'gst-registration': { icon: Building2, tint: 'bg-rose-100 text-rose-700' },
  'income-certificate': { icon: IndianRupee, tint: 'bg-lime-100 text-lime-700' },
  'caste-certificate': { icon: Users, tint: 'bg-cyan-100 text-cyan-700' },
  'residence-certificate': { icon: Home, tint: 'bg-teal-100 text-teal-700' },
  'death-certificate': { icon: ScrollText, tint: 'bg-stone-200 text-stone-700' },
}

export function ServiceGrid() {
  const { language } = useLanguage()
  const lang = toLang(language)
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {TEMPLATES.map((template) => {
        const meta = ICONS[template.key] ?? { icon: FileText, tint: 'bg-slate-100 text-slate-700' }
        const Icon = meta.icon
        return (
          <li key={template.key}>
            <Link
              to={`/fill/${template.key}`}
              className="flex min-h-20 items-center gap-4 rounded-2xl border-2 border-line bg-surface p-4 no-underline transition-colors hover:border-brand hover:bg-brand-soft"
            >
              <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${meta.tint}`}>
                <Icon className="h-7 w-7" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-semibold leading-snug text-ink">{pick(template.title, lang)}</span>
                {template.summary && <span className="mt-0.5 block text-sm leading-snug text-muted">{pick(template.summary, lang)}</span>}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
