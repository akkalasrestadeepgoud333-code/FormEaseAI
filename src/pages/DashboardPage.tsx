import { useEffect, useState } from 'react'
import { ArrowRight, Bell, CheckCircle2, ClipboardList, Plus, Settings2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LanguageSelect } from '../components/LanguageSelect'
import { applications } from '../data/applications'
import { useAuth } from '../lib/authContext'
import { getDeadlines, getStatuses, type DeadlineRecord, type StatusRecord } from '../lib/features'

export function DashboardPage() {
  const { user } = useAuth()
  const [savedIds, setSavedIds] = useState<string[]>([])
  const [selected, setSelected] = useState(applications[0]?.id ?? '')
  const [progress, setProgress] = useState<Record<string, number>>({})
  const [name, setName] = useState('')
  const [deadlines, setDeadlines] = useState<DeadlineRecord[]>([])
  const [statuses, setStatuses] = useState<StatusRecord[]>([])
  const displayName = name || user?.full_name || ''

  useEffect(() => {
    if (!user) {
      setDeadlines([])
      setStatuses([])
      return
    }
    getDeadlines().then((data) => setDeadlines(data.deadlines)).catch(() => setDeadlines([]))
    getStatuses().then((data) => setStatuses(data.statuses)).catch(() => setStatuses([]))
  }, [user])

  const saved = savedIds
    .map((id) => applications.find((application) => application.id === id))
    .filter((application): application is (typeof applications)[number] => Boolean(application))

  const addApplication = () => {
    if (!selected || savedIds.includes(selected)) return
    setSavedIds((items) => [selected, ...items])
    setProgress((items) => ({ ...items, [selected]: 0 }))
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Dashboard</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">
            {displayName ? `Welcome, ${displayName}` : 'Welcome to FormEase AI'}
          </h1>
          <p className="mt-2 text-sm text-muted">Keep your applications, documents and next steps in one place.</p>
        </div>
        <Link to="/assistant" className="inline-flex items-center gap-2 self-start rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
          Open assistant <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
        <div className="space-y-6">
          <section className="surface rounded-xl p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-ink">Active applications</h2>
                <p className="mt-1 text-xs text-muted">Saved in this browser session only.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={selected}
                  onChange={(event) => setSelected(event.target.value)}
                  aria-label="Choose an application to add"
                  className="h-9 rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                >
                  {applications.map((application) => (
                    <option key={application.id} value={application.id}>{application.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addApplication}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-brand/30 bg-brand-soft px-3 text-sm font-medium text-brand hover:bg-brand/10"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" /> Add
                </button>
              </div>
            </div>

            {saved.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-line bg-canvas p-8 text-center">
                <ClipboardList className="mx-auto h-6 w-6 text-muted" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-ink">No active applications yet</p>
                <p className="mt-1 text-sm text-muted">Add one above or ask the assistant to find the right application.</p>
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {saved.map((application) => {
                  const done = progress[application.id] ?? 0
                  const percent = Math.round((done / application.steps.length) * 100)
                  return (
                    <div key={application.id} className="rounded-xl border border-line bg-canvas p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <Link to={`/applications/${application.id}`} className="text-sm font-semibold text-ink hover:text-brand">
                            {application.name}
                          </Link>
                          <p className="mt-1 text-xs text-muted">{application.category} · {done}/{application.steps.length} steps complete</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setProgress((items) => ({
                              ...items,
                              [application.id]: Math.min(done + 1, application.steps.length),
                            }))
                          }
                          className="self-start rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-muted hover:border-brand/40 hover:text-ink"
                        >
                          Mark next step
                        </button>
                      </div>
                      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percent}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          <section className="surface rounded-xl p-6">
            <h2 className="text-base font-semibold text-ink">Recently viewed</h2>
            {saved.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Applications you open will appear here.</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {saved.map((application) => (
                  <Link
                    key={application.id}
                    to={`/applications/${application.id}`}
                    className="rounded-lg border border-line px-3 py-2 text-xs text-muted hover:border-brand/40 hover:text-ink"
                  >
                    {application.name}
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="surface rounded-xl p-6">
            <h2 className="text-base font-semibold text-ink">Deadline Radar</h2>
            <div className="mt-4 space-y-2">
              {deadlines.length === 0 && statuses.filter((item) => item.stuck).length === 0 && (
                <div className="flex items-start gap-3 rounded-lg border border-line bg-canvas p-4">
                  <Bell className="mt-0.5 h-4 w-4 text-muted" aria-hidden="true" />
                  <div>
                    <p className="text-sm text-ink">No reminders yet</p>
                    <p className="mt-1 text-xs leading-5 text-muted">Add deadlines and status references in the Power Suite to see them here.</p>
                  </div>
                </div>
              )}
              {deadlines.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-canvas p-3">
                  <div>
                    <p className="text-xs font-medium text-ink">{item.title}</p>
                    <p className="mt-1 text-[11px] text-muted">{item.due_date} · {item.status}</p>
                  </div>
                  <span className="rounded-full bg-surface px-2 py-1 text-[10px] text-muted ring-1 ring-line">{item.days_left}d</span>
                </div>
              ))}
              {statuses.filter((item) => item.stuck).map((item) => (
                <div key={item.id} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs font-medium text-warning">{item.application} needs follow-up</p>
                  <p className="mt-1 text-[11px] text-muted">{item.elapsed_days}/{item.expected_days} days · {item.reference || 'No reference'}</p>
                </div>
              ))}
            </div>
            <Link to="/features" className="mt-4 inline-flex text-xs font-medium text-brand hover:underline">Open Power Suite</Link>
          </section>

          <section className="surface rounded-xl p-6">
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-brand" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">Preferences</h2>
            </div>
            <label className="mt-4 block text-xs font-medium uppercase tracking-wide text-muted" htmlFor="display-name">
              Display name
            </label>
            <input
              id="display-name"
              value={displayName}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name"
              className="mt-2 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink outline-none focus:border-brand"
            />
            <div className="mt-4">
              <LanguageSelect />
            </div>
            <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
              Language choice is used by the assistant and spoken responses.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
