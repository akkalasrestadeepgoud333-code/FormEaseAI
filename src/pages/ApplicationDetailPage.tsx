import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowLeft, CheckCircle2, Circle, ExternalLink, FileText, Sparkles } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getApplication } from '../data/applications'
import { getFormTemplates, type FormTemplate } from '../lib/forms'
import { useLanguage } from '../lib/languageContext'

export function ApplicationDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const application = getApplication(id)
  const { language } = useLanguage()
  const [owned, setOwned] = useState<string[]>([])
  const [completed, setCompleted] = useState<string[]>([])
  const [template, setTemplate] = useState<FormTemplate | null>(null)

  useEffect(() => {
    let active = true
    getFormTemplates()
      .then((templates) => {
        if (active) setTemplate(templates.find((item) => item.key === id) ?? null)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [id])

  if (!application) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold text-ink">Application not found</h1>
        <p className="mt-2 text-sm text-muted">This application is not in the supported catalogue.</p>
        <Link to="/applications" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-brand">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to applications
        </Link>
      </div>
    )
  }

  const missing = application.documents.filter((document) => !owned.includes(document))
  const code = language === 'Telugu' ? 'te' : language === 'Hindi' ? 'hi' : 'en'
  const requiredFields = template?.fields
    .map((field) => field.labels[code] || field.labels.en || field.labels.te || field.labels.hi)
    .filter(Boolean) ?? application.documents
  const startGuidedForm = () =>
    navigate(`/assistant?q=${encodeURIComponent(`Fill ${application.name}`)}`)
  const toggle = (item: string, list: string[], setter: (value: string[]) => void) =>
    setter(list.includes(item) ? list.filter((value) => value !== item) : [...list, item])

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/applications" className="inline-flex items-center gap-2 text-sm text-muted hover:text-brand">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All applications
      </Link>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-medium text-brand">{application.category}</span>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-warning">Indicative guidance</span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">{application.name}</h1>
          <p className="mt-2 text-sm leading-7 text-muted">{application.description}</p>
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{application.sourceNote} Last checked: {application.verifiedOn}.</span>
          </div>
        </div>
        <button
          type="button"
          onClick={startGuidedForm}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" /> Start guided form
        </button>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
        <div className="space-y-6">
          <section className="surface rounded-xl p-6">
            <h2 className="text-base font-semibold text-ink">Step-by-step guidance</h2>
            <ol className="mt-4 space-y-3">
              {application.steps.map((step, index) => {
                const done = completed.includes(step)
                return (
                  <li key={step}>
                    <button
                      type="button"
                      onClick={() => toggle(step, completed, setCompleted)}
                      className="flex w-full items-start gap-3 rounded-lg border border-line bg-canvas p-3 text-left hover:border-brand/40"
                    >
                      {done ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
                      )}
                      <span>
                        <span className="block text-xs font-medium uppercase tracking-wide text-muted">Step {index + 1}</span>
                        <span className={`mt-0.5 block text-sm leading-6 ${done ? 'text-muted line-through' : 'text-ink'}`}>{step}</span>
                      </span>
                      <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium ${done ? 'bg-emerald-50 text-success' : 'bg-surface text-muted ring-1 ring-line'}`}>
                        {done ? 'Completed' : 'Pending'}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>

          <section className="surface rounded-xl p-6">
            <h2 className="text-base font-semibold text-ink">Eligibility</h2>
            <ul className="mt-4 space-y-2">
              {application.eligibility.map((item) => (
                <li key={item} className="flex gap-2 text-sm leading-6 text-muted">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand" aria-hidden="true" /> {item}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-6">
          <section className="surface rounded-xl p-6">
            <h2 className="text-base font-semibold text-ink">Required details</h2>
            <p className="mt-1 text-xs text-muted">The voice agent collects these one by one and fills the form draft.</p>
            <ul className="mt-4 space-y-2">
              {requiredFields.map((field) => (
                <li key={field} className="flex items-start gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <span>{field}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={startGuidedForm}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-brand/30 bg-brand-soft px-3 py-2 text-xs font-medium text-brand hover:bg-brand/10"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Fill these with the agent
            </button>
          </section>

          <section className="surface rounded-xl p-6">
            <h2 className="text-base font-semibold text-ink">Documents checklist</h2>
            <p className="mt-1 text-xs text-muted">Mark what you already have to see what may be missing.</p>
            <div className="mt-4 space-y-2">
              {application.documents.map((document) => {
                const has = owned.includes(document)
                return (
                  <label key={document} className="flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-canvas p-3 text-sm hover:border-brand/40">
                    <input
                      type="checkbox"
                      checked={has}
                      onChange={() => toggle(document, owned, setOwned)}
                      className="h-4 w-4 accent-[var(--color-brand)]"
                    />
                    <span className={has ? 'text-muted line-through' : 'text-ink'}>{document}</span>
                    <span className={`ml-auto text-[10px] font-medium ${has ? 'text-success' : 'text-warning'}`}>
                      {has ? 'Ready' : 'Missing'}
                    </span>
                  </label>
                )
              })}
            </div>
            {missing.length > 0 ? (
              <button
                type="button"
                onClick={() => navigate(`/assistant?q=${encodeURIComponent(`How do I get ${missing[0]} for ${application.name}?`)}`)}
                className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-brand hover:underline"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" /> Get help finding a missing document
              </button>
            ) : (
              <p className="mt-4 text-xs text-success">All listed documents are marked as ready.</p>
            )}
          </section>

          <section className="surface rounded-xl p-6">
            <h2 className="text-base font-semibold text-ink">Application details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-line pb-3">
                <dt className="text-muted">Fee</dt>
                <dd className="text-right text-ink">{application.fee}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-line pb-3">
                <dt className="text-muted">Timeline</dt>
                <dd className="text-right text-ink">{application.processingTime}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Status</dt>
                <dd className="text-right text-ink">Needs review</dd>
              </div>
            </dl>
            {application.officialUrl && (
              <a
                href={application.officialUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-2 rounded-lg border border-brand/30 bg-brand-soft px-3 py-2 text-xs font-medium text-brand hover:bg-brand/10"
              >
                Open official portal <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
