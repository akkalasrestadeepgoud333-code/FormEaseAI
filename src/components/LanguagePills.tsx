import type { Language } from '../lib/assistant'
import { useLanguage } from '../lib/languageContext'

const OPTIONS: Array<{ value: Language; native: string; latin: string }> = [
  { value: 'Telugu', native: 'తెలుగు', latin: 'Telugu' },
  { value: 'Hindi', native: 'हिन्दी', latin: 'Hindi' },
  { value: 'English', native: 'English', latin: 'English' },
]

/** Big, script-labelled language buttons — readable even for someone who cannot read English. */
export function LanguagePills({ size = 'lg', label }: { size?: 'lg' | 'sm'; label?: string }) {
  const { language, setLanguage } = useLanguage()
  const big = size === 'lg'
  return (
    <div role="radiogroup" aria-label={label ?? 'Language'} className={`flex ${big ? 'flex-wrap gap-2' : 'gap-1'}`}>
      {OPTIONS.map((option) => {
        const active = option.value === language
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            lang={option.value === 'Telugu' ? 'te' : option.value === 'Hindi' ? 'hi' : 'en'}
            onClick={() => setLanguage(option.value)}
            className={`${big ? 'min-h-14 min-w-28 rounded-2xl px-5 text-xl' : 'min-h-10 rounded-xl px-3 text-base'} border-2 font-semibold transition-colors ${
              active ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-ink hover:border-brand'
            }`}
          >
            {option.native}
            {big && option.value !== 'English' && <span className={`ml-2 text-sm font-normal ${active ? 'text-white/80' : 'text-muted'}`}>{option.latin}</span>}
          </button>
        )
      })}
    </div>
  )
}
