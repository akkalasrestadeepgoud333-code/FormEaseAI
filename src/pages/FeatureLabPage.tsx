import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileCheck2,
  FileText,
  Lock,
  Map,
  MessageSquareText,
  Mic,
  Plus,
  RadioTower,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react'
import { languageLocale } from '../lib/assistant'
import { useAuth } from '../lib/authContext'
import {
  buildCounterScript,
  buildJourney,
  checkDocket,
  checkSources,
  decodeJargon,
  deleteDeadline,
  deleteFact,
  downloadDocket,
  draftGrievance,
  exportUserData,
  FACT_KEY_LABELS,
  FACT_TO_FORM_FIELD,
  getCases,
  getDeadlines,
  getFacts,
  getGrievances,
  getStatuses,
  saveCase,
  saveDeadline,
  saveFact,
  saveGrievance,
  saveStatus,
  updateStatus,
  type CaseRecord,
  type CounterScript,
  type DeadlineRecord,
  type DocketDocument,
  type DocketResult,
  type FactRecord,
  type GrievanceDraft,
  type GrievanceRecord,
  type JargonResult,
  type JourneyPlan,
  type SourceTruth,
  type StatusRecord,
} from '../lib/features'
import { downloadDocumentPdf, getFormTemplates, type FormTemplate } from '../lib/forms'
import { useLanguage } from '../lib/languageContext'
import { speak } from '../lib/speech'

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong'
}

function emptyDocuments(): DocketDocument[] {
  return [
    { label: 'Aadhaar', text: '' },
    { label: 'Marksheet', text: '' },
  ]
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function afterDays(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

export function FeatureLabPage() {
  const { language } = useLanguage()
  const { user } = useAuth()
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const [eventText, setEventText] = useState('')
  const [plan, setPlan] = useState<JourneyPlan | null>(null)
  const [cases, setCases] = useState<CaseRecord[]>([])
  const [sourceQuery, setSourceQuery] = useState('')
  const [truth, setTruth] = useState<SourceTruth | null>(null)

  const [templates, setTemplates] = useState<FormTemplate[]>([])
  const [selectedFormKey, setSelectedFormKey] = useState('')
  const [values, setValues] = useState<Record<string, string>>({})
  const [documents, setDocuments] = useState<DocketDocument[]>(emptyDocuments())
  const [docket, setDocket] = useState<DocketResult | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [counterNeed, setCounterNeed] = useState('')

  const [facts, setFacts] = useState<FactRecord[]>([])
  const [factKey, setFactKey] = useState('full_name')
  const [factValue, setFactValue] = useState('')
  const [consent, setConsent] = useState(false)

  const [jargonText, setJargonText] = useState('')
  const [jargon, setJargon] = useState<JargonResult | null>(null)

  const [grievanceIssue, setGrievanceIssue] = useState('')
  const [grievanceApplication, setGrievanceApplication] = useState('')
  const [grievanceDraft, setGrievanceDraft] = useState<GrievanceDraft | null>(null)
  const [grievanceChannel, setGrievanceChannel] = useState('')
  const [grievances, setGrievances] = useState<GrievanceRecord[]>([])

  const [statusForm, setStatusForm] = useState({
    application: '',
    reference: '',
    stage: 'Submitted',
    submitted_at: today(),
    expected_days: 30,
    notes: '',
  })
  const [statuses, setStatuses] = useState<StatusRecord[]>([])

  const [deadlineForm, setDeadlineForm] = useState({
    title: '',
    due_date: afterDays(15),
    source_url: '',
    notes: '',
  })
  const [deadlines, setDeadlines] = useState<DeadlineRecord[]>([])

  const [counterApplication, setCounterApplication] = useState('')
  const [counterScript, setCounterScript] = useState<CounterScript | null>(null)

  const loadFacts = useCallback(async () => {
    if (!user) return
    try {
      const data = await getFacts()
      setFacts(data.facts)
    } catch {
      setFacts([])
    }
  }, [user])

  const loadCases = useCallback(async () => {
    if (!user) return
    try {
      const data = await getCases()
      setCases(data.cases)
    } catch {
      setCases([])
    }
  }, [user])

  const loadStatuses = useCallback(async () => {
    if (!user) return
    try {
      const data = await getStatuses()
      setStatuses(data.statuses)
    } catch {
      setStatuses([])
    }
  }, [user])

  const loadDeadlines = useCallback(async () => {
    if (!user) return
    try {
      const data = await getDeadlines()
      setDeadlines(data.deadlines)
    } catch {
      setDeadlines([])
    }
  }, [user])

  const loadGrievances = useCallback(async () => {
    if (!user) return
    try {
      const data = await getGrievances()
      setGrievances(data.grievances)
    } catch {
      setGrievances([])
    }
  }, [user])

  const reloadSaved = useCallback(async () => {
    await Promise.all([loadFacts(), loadCases(), loadStatuses(), loadDeadlines(), loadGrievances()])
  }, [loadFacts, loadCases, loadStatuses, loadDeadlines, loadGrievances])

  useEffect(() => {
    getFormTemplates()
      .then((items) => {
        setTemplates(items)
        if (items.length > 0) {
          setSelectedFormKey(items[0].key)
          setValues(Object.fromEntries(items[0].fields.map((field) => [field.id, ''])))
        }
      })
      .catch((value: unknown) => setError(errorText(value)))
  }, [])

  useEffect(() => {
    void reloadSaved()
  }, [user, reloadSaved])

  const selectedTemplate = templates.find((item) => item.key === selectedFormKey) ?? null

  const selectTemplate = (key: string) => {
    const template = templates.find((item) => item.key === key)
    setSelectedFormKey(key)
    setValues(template ? Object.fromEntries(template.fields.map((field) => [field.id, ''])) : {})
    setDocket(null)
    setConfirmed(false)
  }

  const updateValue = (id: string, value: string) => {
    setValues((current) => ({ ...current, [id]: value }))
    setConfirmed(false)
  }

  const runJourney = async () => {
    setError('')
    setNotice('')
    try {
      const result = await buildJourney(eventText, language)
      setPlan(result)
      if (user) {
        await saveCase(eventText, language)
        await loadCases()
        setNotice('Journey plan created and saved to your case memory.')
      } else {
        setNotice('Journey plan created. Sign in to save it.')
      }
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runSourceTruth = async () => {
    setError('')
    try {
      setTruth(await checkSources(sourceQuery, language))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runDocket = async () => {
    setError('')
    setNotice('')
    if (!selectedFormKey) {
      setError('Choose a form type first.')
      return
    }
    try {
      const payloadDocuments = documents.filter((item) => item.text.trim())
      setDocket(await checkDocket({ form_key: selectedFormKey, values, documents: payloadDocuments, language }))
      setConfirmed(false)
    } catch (value) {
      setError(errorText(value))
    }
  }

  const applyFacts = async () => {
    setError('')
    if (!selectedTemplate) return
    try {
      const data = await getFacts()
      const next = { ...values }
      data.facts.forEach((fact) => {
        const field = FACT_TO_FORM_FIELD[fact.key]
        if (field && selectedTemplate.fields.some((item) => item.id === field)) next[field] = fact.value
      })
      setValues(next)
      setConfirmed(false)
      setNotice(data.facts.length ? 'Saved facts applied to this form. Review every value.' : 'No saved facts yet.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const hearValues = () => {
    if (!selectedTemplate) return
    const text = selectedTemplate.fields
      .map((field) => `${field.labels.en}: ${values[field.id] || 'not provided'}`)
      .join('. ')
    if (!speak(`Hear before you send. ${text}`, languageLocale[language])) {
      setError('Speech is not supported in this browser.')
      return
    }
    if (window.confirm('Have you heard and checked every value?')) setConfirmed(true)
  }

  const downloadDocketResult = async (mode: 'docket' | 'counter') => {
    setError('')
    if (!docket) return
    try {
      await downloadDocket({
        form_key: docket.form_key,
        values,
        documents: documents.filter((item) => item.text.trim()),
        language,
        mode,
        counter_script: counterNeed,
        checklist: counterScript?.checklist ?? [],
      })
      setNotice(mode === 'counter' ? 'Counter-Mode Card downloaded.' : 'Rejection-Proof Docket downloaded.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const downloadGenerated = async (title: string, lines: string[], filename: string) => {
    setError('')
    try {
      await downloadDocumentPdf({ title, lines, language, filename })
      setNotice('PDF downloaded. Check it before using it on the official portal.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const addFact = async () => {
    setError('')
    try {
      await saveFact({ key: factKey, value: factValue, language, consent })
      setFactValue('')
      setConsent(false)
      await loadFacts()
      setNotice('Fact saved locally with consent recorded.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const removeFact = async (key: string) => {
    try {
      await deleteFact(key)
      await loadFacts()
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runJargon = async () => {
    setError('')
    try {
      setJargon(await decodeJargon(jargonText, language))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runGrievance = async () => {
    setError('')
    try {
      const result = await draftGrievance(grievanceIssue, grievanceApplication, language)
      setGrievanceDraft(result)
      setGrievanceChannel(result.channels[0] ?? '')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const storeGrievance = async () => {
    setError('')
    try {
      await saveGrievance({
        issue: grievanceIssue,
        application: grievanceApplication,
        language,
        channel: grievanceChannel,
      })
      await loadGrievances()
      setNotice('Grievance draft saved locally. Nothing was submitted.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const addStatus = async () => {
    setError('')
    try {
      await saveStatus({ ...statusForm, expected_days: Number(statusForm.expected_days), language })
      await loadStatuses()
      setNotice('Status record saved. This is manual tracking, not live portal status.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const changeStage = async (id: string, stage: string) => {
    try {
      await updateStatus(id, { stage })
      await loadStatuses()
    } catch (value) {
      setError(errorText(value))
    }
  }

  const addDeadline = async () => {
    setError('')
    try {
      await saveDeadline({ ...deadlineForm, language })
      setDeadlineForm({ ...deadlineForm, title: '', notes: '' })
      await loadDeadlines()
      setNotice('Deadline saved to your radar.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const removeDeadline = async (id: string) => {
    try {
      await deleteDeadline(id)
      await loadDeadlines()
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runCounterScript = async () => {
    setError('')
    try {
      setCounterScript(await buildCounterScript(counterNeed, counterApplication, language))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const speakCounterScript = () => {
    if (!counterScript) return
    if (!speak(counterScript.script, languageLocale[language])) setError('Speech is not supported in this browser.')
  }

  const exportData = async () => {
    setError('')
    try {
      const data = await exportUserData()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'formease_data_export.json'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (value) {
      setError(errorText(value))
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Power suite</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Advanced citizen journey tools</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
            These tools work together: speak a life event, pin every answer to official sources, reuse saved facts, proof-check documents, and print an action sheet.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-xs font-medium text-brand">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Language locked: {language}
          </span>
          <button
            type="button"
            onClick={() => void exportData()}
            disabled={!user}
            className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink hover:bg-canvas disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export my data
          </button>
        </div>
      </div>

      {!user && (
        <div className="mt-6 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-warning">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Sign in to save facts, cases, statuses, deadlines and grievance drafts. All analysis tools work without an account.
        </div>
      )}
      {notice && <p className="mt-4 rounded-lg border border-brand-200 bg-brand-soft px-3 py-2 text-xs text-brand">{notice}</p>}
      {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-danger">{error}</p>}

      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Feature sections">
        {[
          ['journey', 'Journey Plan'],
          ['source-truth', 'Source Truth'],
          ['fact-vault', 'Fact Vault'],
          ['docket', 'Docket'],
          ['jargon', 'Jargon Decoder'],
          ['grievance', 'Grievance'],
          ['status', 'Status'],
          ['deadlines', 'Deadlines'],
          ['counter', 'Counter Script'],
        ].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted hover:border-brand/40 hover:text-brand">
            {label}
          </a>
        ))}
      </nav>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section id="journey" className="surface rounded-xl p-6">
          <div className="flex items-center gap-2">
            <Map className="h-4 w-4 text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">Spoken life-event → journey plan</h2>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">Describe the situation in your own words. The plan stays in {language} and keeps the same facts when you switch languages.</p>
          <label className="mt-4 block text-xs font-medium text-muted" htmlFor="life-event">Life event</label>
          <textarea
            id="life-event"
            value={eventText}
            onChange={(event) => setEventText(event.target.value)}
            rows={3}
            placeholder="My daughter needs a scholarship and her name is different on the marksheet."
            className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-brand"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runJourney()} className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover">
              <Mic className="h-3.5 w-3.5" aria-hidden="true" /> Build plan
            </button>
            <button type="button" onClick={() => void speak(eventText, languageLocale[language])} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-ink hover:bg-canvas">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Hear input
            </button>
          </div>
          {plan && (
            <div className="mt-5 space-y-4">
              <div className="rounded-lg border border-line bg-canvas p-3">
                <p className="text-sm font-semibold text-ink">{plan.title}</p>
                <p className="mt-1 text-[11px] text-muted">Detected route: {plan.detected_application}</p>
              </div>
              {plan.refusal_receipt && (
                <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-warning">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {plan.refusal_receipt}
                </p>
              )}
              {plan.phases.map((phase) => (
                <div key={phase.key}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand">{phase.title}</p>
                  <ul className="mt-2 space-y-1.5">
                    {phase.items.map((item) => (
                      <li key={item} className="flex gap-2 text-sm leading-6 text-ink">
                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand" aria-hidden="true" /> {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                {plan.sources.map((source) => (
                  <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="rounded-full border border-line px-2.5 py-1 text-[11px] text-brand hover:bg-brand-soft">
                    {source.title}
                  </a>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void downloadGenerated(
                  plan.title,
                  [
                    `Detected route: ${plan.detected_application}`,
                    ...plan.phases.flatMap((phase) => [phase.title, ...phase.items]),
                    ...plan.sources.flatMap((source) => [`${source.title}: ${source.url}`, source.excerpt]),
                    plan.refusal_receipt ?? '',
                    plan.disclaimer,
                  ],
                  'formease_journey_plan.pdf',
                )}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download plan PDF
              </button>
            </div>
          )}
          {cases.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-xs font-semibold text-ink">Saved case memory</p>
              <ul className="mt-2 space-y-2">
                {cases.slice(0, 3).map((item) => (
                  <li key={item.id} className="rounded-lg bg-canvas p-2 text-xs text-muted">{item.message}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section id="source-truth" className="surface rounded-xl p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">Source-truth sidebar + refusal receipt</h2>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">Check exact official extracts, source dates and when the system should refuse to answer.</p>
          <label className="mt-4 block text-xs font-medium text-muted" htmlFor="source-query">Question</label>
          <input
            id="source-query"
            value={sourceQuery}
            onChange={(event) => setSourceQuery(event.target.value)}
            placeholder="What documents are needed for a passport?"
            className="mt-2 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink outline-none focus:border-brand"
          />
          <button type="button" onClick={() => void runSourceTruth()} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" /> Check official sources
          </button>
          {truth && (
            <div className="mt-5 space-y-3">
              <p className={`text-xs font-medium ${truth.verified ? 'text-success' : 'text-warning'}`}>
                {truth.verified ? 'Verified against official extracts' : 'No supporting extract found'}
              </p>
              {truth.refusal_receipt && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-warning">{truth.refusal_receipt}</p>
              )}
              {truth.sources.map((source) => (
                <div key={`${source.url}-${source.title}`} className="rounded-lg border border-line bg-canvas p-3">
                  <p className="text-xs font-semibold text-ink">{source.title}</p>
                  <p className="mt-1 break-all text-[11px] text-brand">{source.url}</p>
                  {source.last_checked && <p className="mt-1 text-[11px] text-muted">Last checked: {source.last_checked}</p>}
                  <p className="mt-2 text-xs leading-5 text-muted">{source.excerpt}</p>
                </div>
              ))}
              <button
                type="button"
                onClick={() => void downloadGenerated(
                  'Source-truth check',
                  [
                    truth.note,
                    truth.verified ? 'Verified against official extracts' : 'No supporting extract found',
                    ...truth.sources.flatMap((source) => [`${source.title}: ${source.url}`, `Last checked: ${source.last_checked}`, source.excerpt]),
                    truth.refusal_receipt ?? '',
                  ],
                  'formease_source_truth.pdf',
                )}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download source check PDF
              </button>
            </div>
          )}
        </section>

        <section id="fact-vault" className="surface rounded-xl p-6">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">One profile, twenty reuses</h2>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">Store one fact after consent, then map it into many form drafts. Values stay in this local database.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr]">
            <select
              value={factKey}
              onChange={(event) => setFactKey(event.target.value)}
              aria-label="Fact key"
              className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink"
            >
              {Object.entries(FACT_KEY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            <input
              value={factValue}
              onChange={(event) => setFactValue(event.target.value)}
              placeholder="Value"
              aria-label="Fact value"
              className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" />
            I consent to FormEase storing this value locally to reuse in drafts.
          </label>
          <button
            type="button"
            onClick={() => void addFact()}
            disabled={!user}
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" /> Save fact
          </button>
          {facts.length > 0 && (
            <ul className="mt-4 space-y-2">
              {facts.map((fact) => (
                <li key={fact.key} className="flex items-center gap-3 rounded-lg border border-line bg-canvas p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-ink">{FACT_KEY_LABELS[fact.key] ?? fact.key}</p>
                    <p className="truncate text-xs text-muted">{fact.value}</p>
                  </div>
                  <button type="button" onClick={() => void removeFact(fact.key)} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-surface hover:text-danger" aria-label={`Delete ${fact.key}`}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="docket" className="surface rounded-xl p-6">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">Rejection-Proof Docket</h2>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">Compare form values with proof text, catch likely mismatches, and print a same-language action sheet.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <select
              value={selectedFormKey}
              onChange={(event) => selectTemplate(event.target.value)}
              aria-label="Form type"
              className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink"
            >
              {templates.map((template) => (
                <option key={template.key} value={template.key}>{template.title.en}</option>
              ))}
            </select>
            <button type="button" onClick={() => void applyFacts()} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line px-3 text-xs font-medium text-ink hover:bg-canvas">
              <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" /> Use saved facts
            </button>
          </div>
          {selectedTemplate && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {selectedTemplate.fields.map((field) => (
                <label key={field.id} className="text-xs text-muted">
                  {field.labels.en}
                  <input
                    value={values[field.id] ?? ''}
                    onChange={(event) => updateValue(field.id, event.target.value)}
                    aria-label={field.labels.en}
                    className="mt-1 h-9 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink"
                  />
                </label>
              ))}
            </div>
          )}
          <div className="mt-4 space-y-2">
            {documents.map((item, index) => (
              <div key={index} className="rounded-lg border border-line bg-canvas p-3">
                <input
                  value={item.label}
                  onChange={(event) => setDocuments((current) => current.map((doc, i) => (i === index ? { ...doc, label: event.target.value } : doc)))}
                  aria-label={`Proof ${index + 1} label`}
                  className="h-8 w-full rounded-lg border border-line bg-surface px-2 text-xs text-ink"
                />
                <textarea
                  value={item.text}
                  onChange={(event) => setDocuments((current) => current.map((doc, i) => (i === index ? { ...doc, text: event.target.value } : doc)))}
                  rows={2}
                  placeholder="Paste OCR text from this proof, for example: Name Sita Devi"
                  className="mt-2 w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink"
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setDocuments((current) => [...current, { label: 'Proof', text: '' }])} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs text-ink hover:bg-canvas">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add proof
            </button>
            <button type="button" onClick={() => void runDocket()} className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover">
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" /> Check docket
            </button>
            <button type="button" onClick={hearValues} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-ink hover:bg-canvas">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Hear before send
            </button>
          </div>
          {confirmed && <p className="mt-3 flex items-center gap-2 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Values read back and confirmed.</p>}
          {docket && (
            <div className="mt-5 space-y-3">
              <div className="rounded-lg border border-line bg-canvas p-3">
                <p className="text-xs font-semibold text-ink">Draft {docket.draft_id}</p>
                <p className="mt-1 text-[11px] text-muted">{docket.checked_fields} fields checked · {docket.findings.length} findings · {docket.risk}</p>
              </div>
              {docket.findings.map((finding, index) => (
                <div key={`${finding.field}-${index}`} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs font-semibold text-warning">{finding.severity} · {finding.label}</p>
                  <p className="mt-1 text-xs leading-5 text-ink">{finding.message}</p>
                  <p className="mt-1 text-[11px] text-muted">{finding.action}</p>
                </div>
              ))}
              {docket.findings.length === 0 && <p className="text-xs text-success">{docket.actions[0]}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void downloadDocketResult('docket')} className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download docket
                </button>
                <button type="button" onClick={() => void downloadDocketResult('counter')} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-ink hover:bg-canvas">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> Counter card
                </button>
              </div>
            </div>
          )}
        </section>

        <section id="jargon" className="surface rounded-xl p-6">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">Jargon Decoder</h2>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">Paste official wording and see plain-language meanings beside the original.</p>
          <textarea
            value={jargonText}
            onChange={(event) => setJargonText(event.target.value)}
            rows={4}
            placeholder="Submit your ARN at the PSK after KYC verification."
            className="mt-4 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-brand"
          />
          <button type="button" onClick={() => void runJargon()} className="mt-3 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover">Decode</button>
          {jargon && (
            <div className="mt-4 space-y-2">
              {jargon.matches.map((match) => (
                <div key={match.term} className="rounded-lg border border-line bg-canvas p-3">
                  <p className="text-xs font-semibold text-brand">{match.term}</p>
                  <p className="mt-1 text-xs leading-5 text-ink">{match.meaning}</p>
                </div>
              ))}
              <p className="text-[11px] text-muted">{jargon.note}</p>
              <button
                type="button"
                onClick={() => void downloadGenerated(
                  'Jargon decoder sheet',
                  [...jargon.matches.flatMap((match) => [`${match.term}: ${match.meaning}`]), jargon.note],
                  'formease_jargon_sheet.pdf',
                )}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download decoder PDF
              </button>
            </div>
          )}
        </section>

        <section id="grievance" className="surface rounded-xl p-6">
          <div className="flex items-center gap-2">
            <MessageSquareText className="h-4 w-4 text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">Grievance Ghostwriter</h2>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">Draft a clear complaint or status request. Nothing is submitted anywhere.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <input
              value={grievanceApplication}
              onChange={(event) => setGrievanceApplication(event.target.value)}
              placeholder="Application"
              aria-label="Application"
              className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink"
            />
            <select value={grievanceChannel} onChange={(event) => setGrievanceChannel(event.target.value)} aria-label="Channel" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink">
              <option value="">Choose channel after drafting</option>
              {grievanceDraft?.channels.map((channel) => <option key={channel} value={channel}>{channel}</option>)}
            </select>
          </div>
          <textarea
            value={grievanceIssue}
            onChange={(event) => setGrievanceIssue(event.target.value)}
            rows={3}
            placeholder="Describe the delay, mismatch or missing guidance."
            className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-brand"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runGrievance()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover">Draft</button>
            <button type="button" onClick={() => void storeGrievance()} disabled={!grievanceDraft || !user} className="rounded-lg border border-line px-3 py-2 text-xs text-ink hover:bg-canvas disabled:opacity-50">Save draft</button>
          </div>
          {grievanceDraft && (
            <>
              <pre className="mt-4 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-canvas p-3 text-xs leading-5 text-ink">{grievanceDraft.draft}</pre>
              <button
                type="button"
                onClick={() => void downloadGenerated(
                  `Grievance draft — ${grievanceDraft.application || 'Application'}`,
                  [grievanceDraft.draft, `Channels: ${grievanceDraft.channels.join(', ')}`, grievanceDraft.disclaimer],
                  'formease_grievance_draft.pdf',
                )}
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download grievance PDF
              </button>
            </>
          )}
          {grievances.length > 0 && <p className="mt-3 text-[11px] text-muted">{grievances.length} grievance draft(s) saved locally.</p>}
        </section>

        <section id="status" className="surface rounded-xl p-6">
          <div className="flex items-center gap-2">
            <RadioTower className="h-4 w-4 text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">Status Whisperer</h2>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">Record an official reference manually and see expected stages. This is not live status.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <input value={statusForm.application} onChange={(event) => setStatusForm({ ...statusForm, application: event.target.value })} placeholder="Application" aria-label="Application" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input value={statusForm.reference} onChange={(event) => setStatusForm({ ...statusForm, reference: event.target.value })} placeholder="ARN or SRN" aria-label="Reference" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input type="date" value={statusForm.submitted_at} onChange={(event) => setStatusForm({ ...statusForm, submitted_at: event.target.value })} aria-label="Submitted date" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input type="number" min={1} value={statusForm.expected_days} onChange={(event) => setStatusForm({ ...statusForm, expected_days: Number(event.target.value) })} aria-label="Expected days" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <button type="button" onClick={() => void addStatus()} disabled={!user} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover disabled:opacity-50">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Track status
          </button>
          {statuses.length > 0 && (
            <ul className="mt-4 space-y-2">
              {statuses.map((item) => (
                <li key={item.id} className="rounded-lg border border-line bg-canvas p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">{item.application}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${item.stuck ? 'bg-amber-50 text-warning' : 'bg-emerald-50 text-success'}`}>{item.status}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted">{item.reference || 'No reference'} · {item.elapsed_days}/{item.expected_days} days</p>
                  <select
                    value={item.stage}
                    onChange={(event) => void changeStage(item.id, event.target.value)}
                    aria-label={`Stage for ${item.application}`}
                    className="mt-2 h-8 w-full rounded-lg border border-line bg-surface px-2 text-xs text-ink"
                  >
                    {['Submitted', 'Under review', 'Query raised', 'Approved', 'Rejected'].map((stage) => <option key={stage}>{stage}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="deadlines" className="surface rounded-xl p-6">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">Deadline Radar</h2>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">Keep renewals, fee dates and document expiry in one local list.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <input value={deadlineForm.title} onChange={(event) => setDeadlineForm({ ...deadlineForm, title: event.target.value })} placeholder="Renewal or deadline" aria-label="Deadline title" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input type="date" value={deadlineForm.due_date} onChange={(event) => setDeadlineForm({ ...deadlineForm, due_date: event.target.value })} aria-label="Due date" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <input value={deadlineForm.source_url} onChange={(event) => setDeadlineForm({ ...deadlineForm, source_url: event.target.value })} placeholder="Official source URL (optional)" aria-label="Official source URL" className="mt-2 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          <button type="button" onClick={() => void addDeadline()} disabled={!user} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover disabled:opacity-50">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add deadline
          </button>
          {deadlines.length > 0 && (
            <ul className="mt-4 space-y-2">
              {deadlines.map((item) => (
                <li key={item.id} className="flex items-center gap-3 rounded-lg border border-line bg-canvas p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink">{item.title}</p>
                    <p className="mt-1 text-[11px] text-muted">{item.due_date} · {item.status}</p>
                  </div>
                  <span className="rounded-full bg-surface px-2 py-1 text-[10px] text-muted ring-1 ring-line">{item.days_left}d</span>
                  <button type="button" onClick={() => void removeDeadline(item.id)} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-surface hover:text-danger" aria-label={`Delete ${item.title}`}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="counter" className="surface rounded-xl p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">CSC / helpline script</h2>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted">A short same-language script and checklist for a counter visit or helpline call.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <input value={counterApplication} onChange={(event) => setCounterApplication(event.target.value)} placeholder="Application" aria-label="Application" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input value={counterNeed} onChange={(event) => setCounterNeed(event.target.value)} placeholder="What do you need help with?" aria-label="Need" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runCounterScript()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover">Build script</button>
            <button type="button" onClick={speakCounterScript} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-ink hover:bg-canvas">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Speak script
            </button>
          </div>
          {counterScript && (
            <div className="mt-4 rounded-lg border border-line bg-canvas p-3">
              <p className="text-sm leading-6 text-ink">{counterScript.script}</p>
              <ul className="mt-3 grid gap-1 text-xs text-muted sm:grid-cols-2">
                {counterScript.checklist.map((item) => <li key={item}>☐ {item}</li>)}
              </ul>
              <button
                type="button"
                onClick={() => void downloadGenerated(
                  'Counter-mode script',
                  [counterScript.script, ...counterScript.checklist, counterScript.disclaimer],
                  'formease_counter_script.pdf',
                )}
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white hover:bg-brand-hover"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download script PDF
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
