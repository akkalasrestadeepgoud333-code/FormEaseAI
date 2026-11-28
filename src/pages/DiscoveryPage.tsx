import { useMemo, useState } from 'react'
import { ArrowRight, Clock3, FileText, Search, Sparkles } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { applications, categories, type Category } from '../data/applications'

export function DiscoveryPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | 'All'>('All')
  const [recent, setRecent] = useState<string[]>([])

  const filtered = useMemo(() => {
    const text = query.toLowerCase().trim()
    return applications.filter((application) => {
      const matchesCategory = category === 'All' || application.category === category
      const matchesText =
        !text ||
        application.name.toLowerCase().includes(text) ||
        application.description.toLowerCase().includes(text) ||
        application.category.toLowerCase().includes(text)
      return matchesCategory && matchesText
    })
  }, [query, category])

  const openApplication = (id: string) => {
    setRecent((items) => [id, ...items.filter((item) => item !== id)].slice(0, 3))
    navigate(`/applications/${id}`)
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Explore</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Find the right application</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
            Browse by category, or describe what you want to do in your own words.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/assistant')}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" /> Ask the assistant
        </button>
      </div>

      <div className="mt-8 surface rounded-xl p-4">
        <label className="flex items-center gap-3 rounded-lg border border-line bg-canvas px-3">
          <Search className="h-4 w-4 text-muted" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search applications, documents or goals"
            aria-label="Search applications"
            className="h-12 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted/70"
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory('All')}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              category === 'All' ? 'border-brand bg-brand text-white' : 'border-line text-muted hover:border-brand/40'
            }`}
          >
            All
          </button>
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                category === item ? 'border-brand bg-brand text-white' : 'border-line text-muted hover:border-brand/40'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {recent.length > 0 && (
        <div className="mt-6">
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" /> Recently explored
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {recent.map((id) => {
              const application = applications.find((item) => item.id === id)
              if (!application) return null
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => openApplication(id)}
                  className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink hover:border-brand/40"
                >
                  {application.name}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((application) => (
          <button
            key={application.id}
            type="button"
            onClick={() => openApplication(application.id)}
            className="surface group flex flex-col rounded-xl p-5 text-left transition-colors hover:border-brand/40"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-soft text-brand">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="rounded-full bg-canvas px-2.5 py-1 text-[11px] font-medium text-muted ring-1 ring-line">
                {application.category}
              </span>
            </div>
            <h2 className="mt-4 text-base font-semibold text-ink">{application.name}</h2>
            <p className="mt-2 flex-1 text-sm leading-6 text-muted">{application.description}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-brand">
              View guidance <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </button>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="surface mt-8 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-ink">No applications matched that search.</p>
          <p className="mt-2 text-sm text-muted">Try a different word, or ask the assistant in your own language.</p>
          <button
            type="button"
            onClick={() => navigate('/assistant')}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white"
          >
            Ask the assistant <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
