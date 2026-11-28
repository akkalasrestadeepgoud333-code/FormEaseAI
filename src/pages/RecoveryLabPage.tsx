import { useState, type ReactNode } from 'react'
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Database,
  Download,
  FileSearch,
  FileText,
  Fingerprint,
  Globe2,
  History,
  Languages,
  Lock,
  MapPin,
  ReceiptText,
  RefreshCw,
  Save,
  ScanText,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Workflow,
} from 'lucide-react'
import { useAuth } from '../lib/authContext'
import { FACT_KEY_LABELS } from '../lib/features'
import { useLanguage } from '../lib/languageContext'
import {
  askDocument,
  buildAccessibilityExport,
  buildFieldCards,
  buildHandoff,
  buildLanguageOverlay,
  buildPreflight,
  decodeError,
  deleteAlias,
  deleteConsent,
  deleteDocument,
  deleteRecoveryData,
  deleteReceipt,
  exportDraft,
  exportRecovery,
  generateAliases,
  getAliases,
  getConsents,
  getDrafts,
  getDocuments,
  getHandoffs,
  getModelHealth,
  getOcrReviews,
  getPrivacy,
  getReceipts,
  lintCitations,
  reviewOcr,
  routeOcr,
  routeOcrImage,
  saveAliases,
  saveConsent,
  saveDocument,
  saveDraft,
  saveHandoff,
  saveOcrReviews,
  saveReceipt,
  confirmReceipt,
  type AccessibilityExport,
  type AliasVariant,
  type CitationLint,
  type ConsentRecord,
  type DocumentAnswer,
  type DocumentRecord,
  type DraftRecord,
  type DraftState,
  type ErrorDecode,
  type FieldCardResult,
  type HandoffPacket,
  type LanguageOverlay,
  type ModelHealth,
  type OcrReviewResult,
  type OcrRoute,
  type PreflightCard,
  type PrivacySnapshot,
  type ReceiptRecord,
} from '../lib/recovery'
import { downloadDocumentPdf } from '../lib/forms'

const FORM_KEYS = ['learner-licence', 'passport', 'aadhaar-update', 'gst-registration']

function errorText(value: unknown): string {
  return value instanceof Error ? value.message : 'Something went wrong'
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function lines(value: string): string[] {
  return value.split('\n').map((item) => item.trim()).filter(Boolean)
}

function parseObject(value: string): Record<string, string> {
  const parsed: unknown = JSON.parse(value || '{}')
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Enter a JSON object')
  }
  return Object.fromEntries(Object.entries(parsed).map(([key, item]) => [key, String(item)]))
}

function downloadBlob(content: string, filename: string, type: string): void {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

async function copyText(value: string): Promise<void> {
  await navigator.clipboard.writeText(value)
}

function Section({ id, number, title, icon, children, open = false }: {
  id: string
  number: number
  title: string
  icon: ReactNode
  children: ReactNode
  open?: boolean
}) {
  return (
    <details id={id} open={open} className="surface rounded-xl p-5">
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand">{icon}</span>
        <span>
          <span className="block text-[11px] font-medium uppercase tracking-wide text-brand">Feature {number}</span>
          <span className="block text-base font-semibold text-ink">{title}</span>
        </span>
      </summary>
      <div className="mt-5 border-t border-line pt-5">{children}</div>
    </details>
  )
}

function Status({ value }: { value: string }) {
  return <p className="mt-3 rounded-lg border border-brand-200 bg-brand-soft px-3 py-2 text-xs text-brand">{value}</p>
}

function ErrorLine({ value }: { value: string }) {
  return value ? <p className="mt-3 flex gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-danger"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{value}</p> : null
}

export function RecoveryLabPage() {
  const { language } = useLanguage()
  const { user } = useAuth()
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const [draftForm, setDraftForm] = useState<{ id: string; title: string; form_key: string; state: DraftState; values: string }>({ id: '', title: 'Passport draft', form_key: 'passport', state: 'editing', values: '{"full_name":"Sita Devi","date_of_birth":"12/08/1998"}' })
  const [drafts, setDrafts] = useState<DraftRecord[]>([])

  const [ocrText, setOcrText] = useState('Full name: Sita Devi\nDate of birth: 12/08/1998\nMobile: 9876543210')
  const [ocrFormKey, setOcrFormKey] = useState('passport')
  const [ocrResult, setOcrResult] = useState<OcrReviewResult | null>(null)
  const [ocrDraftId, setOcrDraftId] = useState('')

  const [aliasFactKey, setAliasFactKey] = useState('full_name')
  const [aliasValue, setAliasValue] = useState('Sita Devi')
  const [aliasVariants, setAliasVariants] = useState<AliasVariant[]>([])
  const [aliases, setAliases] = useState<AliasVariant[]>([])

  const [handoff, setHandoff] = useState({
    application: 'Passport reissue',
    step: 'Upload address proof and submit',
    error_text: 'Document upload rejected: file appears edited',
    stage: 'Under review',
    reference: '',
    completed: 'Filled application\nUploaded identity proof',
    attempts: 'Tried JPG upload twice',
    documents: 'Aadhaar card\nPassport size photo',
    redacted: true,
  })
  const [handoffPacket, setHandoffPacket] = useState<HandoffPacket | null>(null)
  const [handoffs, setHandoffs] = useState<HandoffPacket[]>([])

  const [errorTextValue, setErrorTextValue] = useState('Document upload rejected: blurry screenshot')
  const [decodedError, setDecodedError] = useState<ErrorDecode | null>(null)

  const [receiptForm, setReceiptForm] = useState<{ application: string; reference: string; sent_at: string; status: ReceiptRecord['status']; confirmation_text: string; notes: string }>({ application: 'Passport', reference: '', sent_at: today(), status: 'unconfirmed', confirmation_text: '', notes: '' })
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([])
  const [confirmReceiptId, setConfirmReceiptId] = useState('')
  const [receiptConfirmation, setReceiptConfirmation] = useState('')

  const [fieldFormKey, setFieldFormKey] = useState('passport')
  const [fieldFacts, setFieldFacts] = useState('{"full_name":"Sita Devi"}')
  const [fieldCards, setFieldCards] = useState<FieldCardResult | null>(null)

  const [citationText, setCitationText] = useState('Passport documents are listed in the official source [ID:1]. Unknown claim [ID:9].')
  const [citationSources, setCitationSources] = useState('[{"title":"Passport Seva","url":"https://www.passportindia.gov.in/","last_checked":"2026-11-28","text":"Fresh passport document checklist"}]')
  const [citationResult, setCitationResult] = useState<CitationLint | null>(null)

  const [preflightFormKey, setPreflightFormKey] = useState('passport')
  const [preflight, setPreflight] = useState<PreflightCard | null>(null)

  const [privacy, setPrivacy] = useState<PrivacySnapshot | null>(null)

  const [consentForm, setConsentForm] = useState({ purpose: 'alias_vault', version: '2026-11-28', notice_text: 'I understand variants stay local.', accepted: true, withdrawal_notes: 'Use delete in this panel.' })
  const [consents, setConsents] = useState<ConsentRecord[]>([])

  const [overlayFile, setOverlayFile] = useState<File | null>(null)
  const [overlayRoute, setOverlayRoute] = useState<OcrRoute | null>(null)
  const [overlayEdits, setOverlayEdits] = useState<Record<string, string>>({})

  const [documentForm, setDocumentForm] = useState({ label: 'Aadhaar card', issuer: 'UIDAI', issue_date: '', expiry_date: '', summary_text: 'Name Sita Devi, 12 digits on card', last_used_form: 'passport', notes: '' })
  const [documents, setDocuments] = useState<DocumentRecord[]>([])

  const [overlayFormKey, setOverlayFormKey] = useState('passport')
  const [languageOverlay, setLanguageOverlay] = useState<LanguageOverlay | null>(null)

  const [accessibilityForm, setAccessibilityForm] = useState({ form_key: 'passport', title: 'Passport answer sheet', values: '{"full_name":"Sita Devi","date_of_birth":"12/08/1998"}' })
  const [accessibility, setAccessibility] = useState<AccessibilityExport | null>(null)

  const [documentQuery, setDocumentQuery] = useState({ filename: 'notice.txt', document_text: 'Bring identity proof and address proof.\nSubmit the acknowledgement before 30 November.\nUse the official portal for payment.', question: 'What documents should I bring?' })
  const [documentAnswer, setDocumentAnswer] = useState<DocumentAnswer | null>(null)

  const [routerText, setRouterText] = useState('Name: Sita Devi\nDate of birth: 12/08/1998')
  const [routerResult, setRouterResult] = useState<OcrRoute | null>(null)

  const [modelHealth, setModelHealth] = useState<ModelHealth | null>(null)

  const guard = () => {
    if (!user) throw new Error('Sign in to save or export local records.')
  }

  const runDraftSave = async () => {
    setError('')
    setNotice('')
    try {
      guard()
      const record = await saveDraft({ ...draftForm, values: parseObject(draftForm.values), language })
      setDraftForm({ ...draftForm, id: record.id, state: record.state })
      setDrafts(await getDrafts().then((data) => data.drafts))
      setNotice(record.duplicate_guard ? 'Draft saved. Duplicate-submit guard is active.' : 'Draft autosaved locally.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runExportDraft = async (id: string) => {
    try {
      guard()
      const data = await exportDraft(id)
      downloadBlob(JSON.stringify(data, null, 2), `${id}_draft_export.json`, 'application/json')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runOcrReview = async () => {
    setError('')
    try {
      const result = await reviewOcr({ text: ocrText, form_key: ocrFormKey, language })
      setOcrResult(result)
      setOverlayEdits(Object.fromEntries(result.items.map((item) => [item.field, item.raw_value])))
      setNotice(`${result.needs_review_count} field(s) need review.`)
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runOcrUpload = async (file: File | null) => {
    if (!file) return
    try {
      const result = await routeOcrImage(file, language)
      setOcrText(result.normalized_text)
      setNotice('Image read locally. Check the text before review.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runSaveOcr = async () => {
    try {
      guard()
      if (!ocrResult) throw new Error('Run OCR review first.')
      const saved = await saveOcrReviews({
        draft_id: ocrDraftId || draftForm.id || undefined,
        items: ocrResult.items.map((item) => ({ ...item, corrected_value: overlayEdits[item.field] ?? item.raw_value })),
      })
      setNotice(`${saved.saved.length} reviewed value(s) saved.`)
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runGenerateAliases = async () => {
    setError('')
    try {
      const result = await generateAliases({ fact_key: aliasFactKey, value: aliasValue, language })
      setAliasVariants(result.variants)
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runSaveAliases = async () => {
    try {
      guard()
      if (!aliasVariants.length) throw new Error('Generate variants first.')
      await saveAliases({ fact_key: aliasFactKey, variants: aliasVariants })
      setAliases((await getAliases()).aliases)
      setNotice('Alias variants saved locally.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runHandoff = async () => {
    setError('')
    try {
      const packet = await buildHandoff({ ...handoff, completed: lines(handoff.completed), attempts: lines(handoff.attempts), documents: lines(handoff.documents) })
      setHandoffPacket(packet)
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runSaveHandoff = async () => {
    try {
      guard()
      const packet = await saveHandoff({ ...handoff, completed: lines(handoff.completed), attempts: lines(handoff.attempts), documents: lines(handoff.documents) })
      setHandoffPacket(packet)
      setHandoffs((await getHandoffs()).packets)
      setNotice('Handoff packet saved. Nothing was sent.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runDecodeError = async () => {
    setError('')
    try {
      setDecodedError(await decodeError({ error_text: errorTextValue, language }))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runSaveReceipt = async () => {
    try {
      guard()
      await saveReceipt(receiptForm)
      setReceipts((await getReceipts()).receipts)
      setNotice('Receipt recorded as unconfirmed until acknowledgement is attached.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runConfirmReceipt = async () => {
    try {
      guard()
      if (!confirmReceiptId) throw new Error('Choose a receipt to confirm.')
      await confirmReceipt(confirmReceiptId, receiptConfirmation)
      setReceipts((await getReceipts()).receipts)
      setConfirmReceiptId('')
      setReceiptConfirmation('')
      setNotice('Acknowledgement attached.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runFieldCards = async () => {
    setError('')
    try {
      setFieldCards(await buildFieldCards({ form_key: fieldFormKey, language, facts: parseObject(fieldFacts) }))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runCitationLint = async () => {
    setError('')
    try {
      setCitationResult(await lintCitations({ text: citationText, sources: JSON.parse(citationSources) as unknown[] }))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runPreflight = async () => {
    setError('')
    try {
      setPreflight(await buildPreflight({ form_key: preflightFormKey, language }))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runPrivacy = async () => {
    setError('')
    try {
      setPrivacy(await getPrivacy())
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runRecoveryExport = async () => {
    try {
      guard()
      const data = await exportRecovery()
      downloadBlob(JSON.stringify(data, null, 2), 'formease_recovery_export.json', 'application/json')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runDeleteRecovery = async () => {
    try {
      guard()
      if (!window.confirm('Delete all Recovery Lab records for this account? Account credentials stay intact.')) return
      const result = await deleteRecoveryData()
      setNotice(result.notice)
      setDrafts([])
      setAliases([])
      setReceipts([])
      setConsents([])
      setDocuments([])
      setHandoffs([])
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runSaveConsent = async () => {
    try {
      guard()
      await saveConsent(consentForm)
      setConsents((await getConsents()).consents)
      setNotice('Consent entry recorded with purpose and withdrawal note.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runOverlayUpload = async (file: File | null) => {
    if (!file) return
    try {
      setOverlayFile(file)
      const result = await routeOcrImage(file, language)
      setOverlayRoute(result)
      setOverlayEdits(Object.fromEntries(result.items.map((item, index) => [item.text || `line-${index}`, item.text])))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runSaveDocument = async () => {
    try {
      guard()
      await saveDocument(documentForm)
      setDocuments((await getDocuments()).documents)
      setNotice('Document metadata stored locally. No file image is uploaded.')
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runLanguageOverlay = async () => {
    setError('')
    try {
      setLanguageOverlay(await buildLanguageOverlay({ form_key: overlayFormKey, language }))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runAccessibility = async () => {
    setError('')
    try {
      setAccessibility(await buildAccessibilityExport({ ...accessibilityForm, values: parseObject(accessibilityForm.values), language }))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const downloadAccessibilityPdf = async () => {
    if (!accessibility) return
    try {
      await downloadDocumentPdf({
        title: accessibilityForm.title || 'FormEase answer sheet',
        lines: accessibility.text.split('\n'),
        language,
        filename: 'formease_answer_sheet.pdf',
      })
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runDocumentQuestion = async () => {
    setError('')
    try {
      setDocumentAnswer(await askDocument(documentQuery))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runRouter = async () => {
    setError('')
    try {
      setRouterResult(await routeOcr({ text: routerText, language }))
    } catch (value) {
      setError(errorText(value))
    }
  }

  const runModelHealth = async () => {
    setError('')
    try {
      setModelHealth(await getModelHealth())
    } catch (value) {
      setError(errorText(value))
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Recovery lab</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">18 features that keep paperwork recoverable</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">The first five came from the highest-payoff research shortlist. The remaining thirteen harden provenance, consent, accessibility, language, document questions and local model health.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-xs font-medium text-brand">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Local only
          </span>
          <span className="rounded-full border border-line px-3 py-1.5 text-xs text-muted">Language: {language}</span>
        </div>
      </div>

      {!user && (
        <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-warning">
          Analysis tools work without an account. Sign in to save drafts, review decisions, aliases, receipts, consent entries and document metadata.
        </div>
      )}
      {notice && <Status value={notice} />}
      <ErrorLine value={error} />

      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Recovery feature sections">
        {[
          ['draft-state', 'Draft State'],
          ['ocr-review', 'OCR Review'],
          ['alias-vault', 'Alias Vault'],
          ['handoff', 'Handoff'],
          ['error-decoder', 'Error Decoder'],
          ['receipts', 'Receipts'],
          ['field-cards', 'Field Cards'],
          ['citation-lint', 'Citation Linter'],
          ['preflight', 'Preflight'],
          ['privacy', 'Privacy'],
          ['consent', 'Consent'],
          ['overlay', 'Overlay'],
          ['document-ledger', 'Documents'],
          ['language-overlay', 'Language'],
          ['accessible-export', 'Accessibility'],
          ['ask-document', 'Ask Document'],
          ['ocr-router', 'OCR Router'],
          ['model-health', 'Model Health'],
        ].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted hover:border-brand/40 hover:text-brand">{label}</a>
        ))}
      </nav>

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <Section id="draft-state" number={1} title="Draft State Machine with Guaranteed Autosave and Export" icon={<Save className="h-4 w-4" aria-hidden="true" />} open>
          <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="Draft title" value={draftForm.title} onChange={(event) => setDraftForm({ ...draftForm, title: event.target.value })} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <select aria-label="Draft form type" value={draftForm.form_key} onChange={(event) => setDraftForm({ ...draftForm, form_key: event.target.value })} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink">
              {FORM_KEYS.map((key) => <option key={key} value={key}>{key}</option>)}
            </select>
            <select aria-label="Draft state" value={draftForm.state} onChange={(event) => setDraftForm({ ...draftForm, state: event.target.value as DraftState })} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink">
              {['editing', 'saving', 'draft saved', 'incomplete', 'ready', 'submitted'].map((state) => <option key={state} value={state}>{state}</option>)}
            </select>
            <input aria-label="Draft id" value={draftForm.id} onChange={(event) => setDraftForm({ ...draftForm, id: event.target.value })} placeholder="Draft id after first save" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <label className="mt-3 block text-xs text-muted" htmlFor="draft-values">Values JSON</label>
          <textarea id="draft-values" rows={3} value={draftForm.values} onChange={(event) => setDraftForm({ ...draftForm, values: event.target.value })} className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runDraftSave()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Autosave draft</button>
            <button type="button" onClick={() => void getDrafts().then((data) => setDrafts(data.drafts)).catch((value) => setError(errorText(value)))} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-ink"><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />Refresh</button>
          </div>
          {drafts.length > 0 && (
            <ul className="mt-4 space-y-2">
              {drafts.map((draft) => (
                <li key={draft.id} className="rounded-lg border border-line bg-canvas p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-ink">{draft.title}</p>
                      <p className="mt-1 text-[11px] text-muted">{draft.state} · {draft.updated_at}</p>
                    </div>
                    <div className="flex gap-2">
                      {draft.duplicate_guard && <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] text-warning">duplicate guard</span>}
                      <button type="button" onClick={() => void runExportDraft(draft.id)} className="inline-flex items-center gap-1 text-[11px] text-brand"><Download className="h-3 w-3" aria-hidden="true" />Export</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="ocr-review" number={2} title="Show Me What the Machine Read: OCR Confidence Review Queue" icon={<ScanText className="h-4 w-4" aria-hidden="true" />} open>
          <div className="grid gap-2 sm:grid-cols-2">
            <select aria-label="OCR form type" value={ocrFormKey} onChange={(event) => setOcrFormKey(event.target.value)} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink">
              {FORM_KEYS.map((key) => <option key={key} value={key}>{key}</option>)}
            </select>
            <input aria-label="Optional draft id" value={ocrDraftId} onChange={(event) => setOcrDraftId(event.target.value)} placeholder="Draft id (optional)" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <label className="mt-3 block text-xs text-muted" htmlFor="ocr-text">OCR or pasted text</label>
          <textarea id="ocr-text" rows={5} value={ocrText} onChange={(event) => setOcrText(event.target.value)} className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <label className="mt-3 inline-flex items-center gap-2 text-xs text-muted">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Read an image locally
            <input type="file" accept="image/*" aria-label="Upload OCR image" onChange={(event) => void runOcrUpload(event.target.files?.[0] ?? null)} className="text-xs" />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runOcrReview()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Build review queue</button>
            <button type="button" onClick={() => void runSaveOcr()} className="rounded-lg border border-line px-3 py-2 text-xs text-ink">Save review decisions</button>
            <button type="button" onClick={() => void getOcrReviews().then((data) => setNotice(`${data.reviews.length} review record(s) stored.`)).catch((value) => setError(errorText(value)))} className="rounded-lg border border-line px-3 py-2 text-xs text-ink">Count saved</button>
          </div>
          {ocrResult && (
            <div className="mt-4 space-y-3">
              <p className="text-xs text-muted">{ocrResult.needs_review_count} low-confidence value(s). {ocrResult.disclaimer}</p>
              {ocrResult.items.map((item) => (
                <div key={item.field} className="rounded-lg border border-line bg-canvas p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">{item.label}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] ${item.needs_review ? 'bg-amber-50 text-warning' : 'bg-emerald-50 text-success'}`}>{item.confidence}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted">Machine read: {item.raw_value || 'none'}</p>
                  <p className="mt-1 text-[11px] text-muted">Source line: {item.source_line || 'not found'}</p>
                  <input aria-label={`Correct ${item.label}`} value={overlayEdits[item.field] ?? item.raw_value} onChange={(event) => setOverlayEdits({ ...overlayEdits, [item.field]: event.target.value })} className="mt-2 h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink" />
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section id="alias-vault" number={3} title="Alias and Locale-Format Vault" icon={<Fingerprint className="h-4 w-4" aria-hidden="true" />}>
          <div className="grid gap-2 sm:grid-cols-2">
            <select aria-label="Alias fact key" value={aliasFactKey} onChange={(event) => setAliasFactKey(event.target.value)} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink">
              {Object.entries(FACT_KEY_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <input aria-label="Alias source value" value={aliasValue} onChange={(event) => setAliasValue(event.target.value)} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runGenerateAliases()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Generate variants</button>
            <button type="button" onClick={() => void runSaveAliases()} className="rounded-lg border border-line px-3 py-2 text-xs text-ink">Save variants</button>
            <button type="button" onClick={() => void getAliases().then((data) => setAliases(data.aliases)).catch((value) => setError(errorText(value)))} className="rounded-lg border border-line px-3 py-2 text-xs text-ink">Refresh saved</button>
          </div>
          {aliasVariants.length > 0 && (
            <ul className="mt-4 space-y-2">
              {aliasVariants.map((variant, index) => (
                <li key={`${variant.label}-${index}`} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-canvas p-3">
                  <div><p className="text-xs font-semibold text-ink">{variant.label}</p><p className="mt-1 text-xs text-muted">{variant.value}</p></div>
                  <button type="button" onClick={() => void copyText(variant.value)} className="inline-flex items-center gap-1 text-[11px] text-brand"><Copy className="h-3 w-3" aria-hidden="true" />Copy</button>
                </li>
              ))}
            </ul>
          )}
          {aliases.length > 0 && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-xs font-semibold text-ink">Saved variants</p>
              <ul className="mt-2 space-y-2">
                {aliases.map((alias) => (
                  <li key={alias.id} className="flex items-center justify-between gap-3 rounded-lg bg-canvas p-2 text-xs text-muted">
                    <span>{alias.fact_key} · {alias.label}: {alias.value}</span>
                    {alias.id && <button type="button" onClick={() => void deleteAlias(alias.id as string).then(() => getAliases()).then((data) => setAliases(data.aliases)).catch((value) => setError(errorText(value)))} className="text-danger"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></button>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        <Section id="handoff" number={4} title="Stuck-Step Handoff Packet" icon={<Workflow className="h-4 w-4" aria-hidden="true" />} open>
          <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="Handoff application" value={handoff.application} onChange={(event) => setHandoff({ ...handoff, application: event.target.value })} placeholder="Application" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input aria-label="Handoff stage" value={handoff.stage} onChange={(event) => setHandoff({ ...handoff, stage: event.target.value })} placeholder="Stage" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input aria-label="Handoff reference" value={handoff.reference} onChange={(event) => setHandoff({ ...handoff, reference: event.target.value })} placeholder="Reference" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <label className="inline-flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={handoff.redacted} onChange={(event) => setHandoff({ ...handoff, redacted: event.target.checked })} className="h-4 w-4 accent-[var(--color-brand)]" />Redact identifiers</label>
          </div>
          <textarea aria-label="Stuck step" value={handoff.step} onChange={(event) => setHandoff({ ...handoff, step: event.target.value })} rows={2} className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <textarea aria-label="Verbatim error" value={handoff.error_text} onChange={(event) => setHandoff({ ...handoff, error_text: event.target.value })} rows={2} className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <textarea aria-label="Completed steps" value={handoff.completed} onChange={(event) => setHandoff({ ...handoff, completed: event.target.value })} rows={3} placeholder="Completed steps, one per line" className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
            <textarea aria-label="Attempts" value={handoff.attempts} onChange={(event) => setHandoff({ ...handoff, attempts: event.target.value })} rows={3} placeholder="Attempts, one per line" className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
            <textarea aria-label="Documents" value={handoff.documents} onChange={(event) => setHandoff({ ...handoff, documents: event.target.value })} rows={3} placeholder="Documents, one per line" className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runHandoff()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Build packet</button>
            <button type="button" onClick={() => void runSaveHandoff()} className="rounded-lg border border-line px-3 py-2 text-xs text-ink">Save packet</button>
            {handoffPacket && <button type="button" onClick={() => void copyText(handoffPacket.packet)} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs text-ink"><Copy className="h-3.5 w-3.5" aria-hidden="true" />Copy</button>}
          </div>
          {handoffPacket && <pre className="mt-4 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-canvas p-3 text-xs leading-5 text-ink">{handoffPacket.packet}</pre>}
          {handoffs.length > 0 && <p className="mt-3 text-[11px] text-muted">{handoffs.length} handoff packet(s) saved locally. Nothing was auto-sent.</p>}
        </Section>

        <Section id="error-decoder" number={5} title="Explain This Rejection: Error Decoder" icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />} open>
          <label className="block text-xs text-muted" htmlFor="error-input">Verbatim error text</label>
          <textarea id="error-input" rows={4} value={errorTextValue} onChange={(event) => setErrorTextValue(event.target.value)} className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <button type="button" onClick={() => void runDecodeError()} className="mt-3 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Decode error</button>
          {decodedError && (
            <div className="mt-4 space-y-3">
              <p className="text-[11px] text-muted">{decodedError.disclaimer}</p>
              {decodedError.matches.map((match, index) => (
                <div key={index} className="rounded-lg border border-line bg-canvas p-3">
                  <p className="text-xs font-semibold text-ink">{match.confidence} confidence · no auto retry</p>
                  <p className="mt-1 text-xs text-muted">Cause: {match.cause}</p>
                  <p className="mt-1 text-xs text-ink">Next: {match.next_action}</p>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section id="receipts" number={6} title="Submission Receipt Journal: Sent Is Not Confirmed" icon={<ReceiptText className="h-4 w-4" aria-hidden="true" />}>
          <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="Receipt application" value={receiptForm.application} onChange={(event) => setReceiptForm({ ...receiptForm, application: event.target.value })} placeholder="Application" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input aria-label="Receipt reference" value={receiptForm.reference} onChange={(event) => setReceiptForm({ ...receiptForm, reference: event.target.value })} placeholder="Reference" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input aria-label="Receipt sent date" type="date" value={receiptForm.sent_at} onChange={(event) => setReceiptForm({ ...receiptForm, sent_at: event.target.value })} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input aria-label="Receipt notes" value={receiptForm.notes} onChange={(event) => setReceiptForm({ ...receiptForm, notes: event.target.value })} placeholder="Notes" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runSaveReceipt()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Record sent submission</button>
            <button type="button" onClick={() => void getReceipts().then((data) => setReceipts(data.receipts)).catch((value) => setError(errorText(value)))} className="rounded-lg border border-line px-3 py-2 text-xs text-ink">Refresh</button>
          </div>
          {receipts.length > 0 && (
            <ul className="mt-4 space-y-2">
              {receipts.map((receipt) => (
                <li key={receipt.id} className="rounded-lg border border-line bg-canvas p-3">
                  <p className="text-xs font-semibold text-ink">{receipt.application} · {receipt.status}</p>
                  <p className="mt-1 text-[11px] text-muted">{receipt.reference || 'No reference'} · {receipt.sent_at}</p>
                  {receipt.status !== 'confirmed' && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <input aria-label={`Acknowledgement for ${receipt.application}`} value={confirmReceiptId === receipt.id ? receiptConfirmation : ''} onFocus={() => { setConfirmReceiptId(receipt.id); setReceiptConfirmation('') }} onChange={(event) => { setConfirmReceiptId(receipt.id); setReceiptConfirmation(event.target.value) }} placeholder="Acknowledgement text" className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-xs text-ink" />
                      <button type="button" onClick={() => void runConfirmReceipt()} className="rounded-lg border border-line px-3 py-2 text-xs text-ink">Confirm</button>
                    </div>
                  )}
                  <button type="button" onClick={() => void deleteReceipt(receipt.id).then(() => getReceipts()).then((data) => setReceipts(data.receipts)).catch((value) => setError(errorText(value)))} className="mt-2 inline-flex items-center gap-1 text-[11px] text-danger"><Trash2 className="h-3 w-3" aria-hidden="true" />Delete</button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="field-cards" number={7} title="Where Do I Get This? Field Provenance Cards" icon={<MapPin className="h-4 w-4" aria-hidden="true" />}>
          <div className="grid gap-2 sm:grid-cols-2">
            <select aria-label="Field card form type" value={fieldFormKey} onChange={(event) => setFieldFormKey(event.target.value)} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink">
              {FORM_KEYS.map((key) => <option key={key} value={key}>{key}</option>)}
            </select>
            <input aria-label="Field card facts JSON" value={fieldFacts} onChange={(event) => setFieldFacts(event.target.value)} className="h-10 rounded-lg border border-line bg-canvas px-3 text-xs text-ink" />
          </div>
          <button type="button" onClick={() => void runFieldCards()} className="mt-3 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Build field cards</button>
          {fieldCards && (
            <div className="mt-4 space-y-2">
              {fieldCards.cards.map((card) => (
                <div key={card.field} className="rounded-lg border border-line bg-canvas p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">{card.label}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] ${card.have_it ? 'bg-emerald-50 text-success' : 'bg-amber-50 text-warning'}`}>{card.have_it ? 'I have it' : 'Not yet'}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">Where: {card.where_to_get}</p>
                  <p className="mt-1 text-[11px] text-muted">Variants: {card.accepted_variants.join(', ')}</p>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section id="citation-lint" number={8} title="Citation-ID Linter and Source Freshness Gate" icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}>
          <label className="block text-xs text-muted" htmlFor="citation-text">Answer text with markers</label>
          <textarea id="citation-text" rows={3} value={citationText} onChange={(event) => setCitationText(event.target.value)} className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <label className="mt-3 block text-xs text-muted" htmlFor="citation-sources">Sources JSON</label>
          <textarea id="citation-sources" rows={4} value={citationSources} onChange={(event) => setCitationSources(event.target.value)} className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <button type="button" onClick={() => void runCitationLint()} className="mt-3 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Lint citations</button>
          {citationResult && (
            <div className="mt-4 space-y-2 text-xs">
              <p className="text-muted">Resolved: {citationResult.resolved.join(', ') || 'none'} · Unresolved: {citationResult.unresolved.join(', ') || 'none'}</p>
              <p className="text-muted">Claims without citation: {citationResult.claims_without_citation ? 'yes' : 'no'} · Stale: {citationResult.stale_sources.join(', ') || 'none'}</p>
              {citationResult.citation_map.map((source) => (
                <div key={source.id} className="rounded-lg border border-line bg-canvas p-3">
                  <p className="font-semibold text-ink">{source.marker} {source.title}</p>
                  <p className="mt-1 break-all text-[11px] text-brand">{source.url}</p>
                  <p className="mt-1 text-[11px] text-muted">Last checked: {source.last_checked || 'not recorded'} · Stale: {source.stale ? 'yes' : 'no'}</p>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section id="preflight" number={9} title="Preflight Ready-to-Start Card" icon={<ClipboardCheck className="h-4 w-4" aria-hidden="true" />}>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Preflight form type" value={preflightFormKey} onChange={(event) => setPreflightFormKey(event.target.value)} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink">
              {FORM_KEYS.map((key) => <option key={key} value={key}>{key}</option>)}
            </select>
            <button type="button" onClick={() => void runPreflight()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Build card</button>
          </div>
          {preflight && (
            <div className="mt-4 space-y-3">
              <p className="text-xs font-semibold text-ink">{preflight.title} · about {preflight.estimated_minutes} minutes</p>
              <p className="text-xs text-muted">{preflight.language_rule}</p>
              <ul className="grid gap-1 text-xs text-ink sm:grid-cols-2">{preflight.checklist.map((item) => <li key={item}>☐ {item}</li>)}</ul>
              <p className="text-[11px] text-warning">{preflight.partial_template_notice}</p>
            </div>
          )}
        </Section>

        <Section id="privacy" number={10} title="Local-Only Proof and Data Panel" icon={<Database className="h-4 w-4" aria-hidden="true" />}>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void runPrivacy()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Inspect local storage</button>
            <button type="button" onClick={() => void runRecoveryExport()} className="rounded-lg border border-line px-3 py-2 text-xs text-ink">Export recovery data</button>
            <button type="button" onClick={() => void runDeleteRecovery()} className="rounded-lg border border-line px-3 py-2 text-xs text-danger">Delete recovery data</button>
          </div>
          {privacy && (
            <div className="mt-4 space-y-3 text-xs text-muted">
              <p className="text-ink">Local only: {String(privacy.local_only)} · Database: {privacy.database_path}</p>
              <p>AI visibility: {privacy.ai_visibility}</p>
              <div>
                <p className="font-semibold text-ink">Network calls</p>
                <ul className="mt-1 space-y-1">{privacy.network_calls.map((call) => <li key={call.destination}>{call.destination} · {call.purpose} · external: {String(call.external)}</li>)}</ul>
              </div>
              {privacy.stored_categories.length > 0 && (
                <div>
                  <p className="font-semibold text-ink">Stored records</p>
                  <ul className="mt-1 grid gap-1 sm:grid-cols-2">{privacy.stored_categories.map((item) => <li key={item.table}>{item.table}: {item.records}</li>)}</ul>
                </div>
              )}
            </div>
          )}
        </Section>

        <Section id="consent" number={11} title="Consent Ledger with Purpose, Expiry and Withdrawal Checklist" icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}>
          <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="Consent purpose" value={consentForm.purpose} onChange={(event) => setConsentForm({ ...consentForm, purpose: event.target.value })} placeholder="Purpose" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input aria-label="Consent version" value={consentForm.version} onChange={(event) => setConsentForm({ ...consentForm, version: event.target.value })} placeholder="Version" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <textarea aria-label="Consent notice" value={consentForm.notice_text} onChange={(event) => setConsentForm({ ...consentForm, notice_text: event.target.value })} rows={2} className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <input aria-label="Withdrawal notes" value={consentForm.withdrawal_notes} onChange={(event) => setConsentForm({ ...consentForm, withdrawal_notes: event.target.value })} placeholder="Where to withdraw" className="mt-2 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          <label className="mt-2 flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={consentForm.accepted} onChange={(event) => setConsentForm({ ...consentForm, accepted: event.target.checked })} className="h-4 w-4 accent-[var(--color-brand)]" />Accepted</label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runSaveConsent()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Record consent</button>
            <button type="button" onClick={() => void getConsents().then((data) => setConsents(data.consents)).catch((value) => setError(errorText(value)))} className="rounded-lg border border-line px-3 py-2 text-xs text-ink">Refresh</button>
          </div>
          {consents.length > 0 && (
            <ul className="mt-4 space-y-2">
              {consents.map((consent) => (
                <li key={consent.id} className="flex items-start justify-between gap-3 rounded-lg border border-line bg-canvas p-3 text-xs">
                  <div><p className="font-semibold text-ink">{consent.purpose} · v{consent.version}</p><p className="mt-1 text-muted">{consent.notice_text}</p><p className="mt-1 text-[11px] text-muted">Withdraw: {consent.withdrawal_notes || 'not recorded'}</p></div>
                  <button type="button" onClick={() => void deleteConsent(consent.id).then(() => getConsents()).then((data) => setConsents(data.consents)).catch((value) => setError(errorText(value)))} className="text-danger"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="overlay" number={12} title="Human-Correctable OCR and Chunk Overlay" icon={<ScanText className="h-4 w-4" aria-hidden="true" />}>
          <label className="inline-flex items-center gap-2 text-xs text-muted">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Upload form image
            <input type="file" accept="image/*" aria-label="Upload OCR overlay image" onChange={(event) => void runOverlayUpload(event.target.files?.[0] ?? null)} />
          </label>
          {overlayFile && <p className="mt-2 text-[11px] text-muted">Selected: {overlayFile.name}</p>}
          {overlayRoute && (
            <div className="mt-4 space-y-2">
              <p className="text-xs text-muted">{overlayRoute.engine} · {overlayRoute.detected_scripts.join(', ')} · mean confidence {overlayRoute.mean_confidence}</p>
              {overlayRoute.items.map((item, index) => (
                <div key={`${item.text}-${index}`} className="rounded-lg border border-line bg-canvas p-3">
                  <p className="text-[11px] text-muted">Box {index + 1}: {item.box?.length ? JSON.stringify(item.box) : 'text line'}</p>
                  <input aria-label={`Overlay line ${index + 1}`} value={overlayEdits[item.text || `line-${index}`] ?? item.text} onChange={(event) => setOverlayEdits({ ...overlayEdits, [item.text || `line-${index}`]: event.target.value })} className="mt-2 h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink" />
                  <p className="mt-1 text-[10px] text-muted">Confidence: {item.confidence}</p>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section id="document-ledger" number={13} title="Document Provenance and Reuse Ledger" icon={<FileText className="h-4 w-4" aria-hidden="true" />}>
          <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="Document label" value={documentForm.label} onChange={(event) => setDocumentForm({ ...documentForm, label: event.target.value })} placeholder="Document label" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input aria-label="Document issuer" value={documentForm.issuer} onChange={(event) => setDocumentForm({ ...documentForm, issuer: event.target.value })} placeholder="Issuer" className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input aria-label="Issue date" type="date" value={documentForm.issue_date} onChange={(event) => setDocumentForm({ ...documentForm, issue_date: event.target.value })} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input aria-label="Expiry date" type="date" value={documentForm.expiry_date} onChange={(event) => setDocumentForm({ ...documentForm, expiry_date: event.target.value })} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <textarea aria-label="Document summary" value={documentForm.summary_text} onChange={(event) => setDocumentForm({ ...documentForm, summary_text: event.target.value })} rows={2} placeholder="Summary text used to create a local hash" className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runSaveDocument()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Store metadata</button>
            <button type="button" onClick={() => void getDocuments().then((data) => setDocuments(data.documents)).catch((value) => setError(errorText(value)))} className="rounded-lg border border-line px-3 py-2 text-xs text-ink">Refresh</button>
          </div>
          {documents.length > 0 && (
            <ul className="mt-4 space-y-2">
              {documents.map((document) => (
                <li key={document.id} className="rounded-lg border border-line bg-canvas p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-ink">{document.label} · {document.issuer}</p>
                    <button type="button" onClick={() => void deleteDocument(document.id).then(() => getDocuments()).then((data) => setDocuments(data.documents)).catch((value) => setError(errorText(value)))} className="text-danger"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></button>
                  </div>
                  <p className="mt-1 text-muted">Hash {document.document_hash} · last used {document.last_used_form || 'not recorded'} · {document.expired ? 'expired' : 'valid or unknown'}</p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="language-overlay" number={14} title="Content-Language Overlay with Answer-in-Source-Language" icon={<Languages className="h-4 w-4" aria-hidden="true" />}>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Language overlay form type" value={overlayFormKey} onChange={(event) => setOverlayFormKey(event.target.value)} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink">
              {FORM_KEYS.map((key) => <option key={key} value={key}>{key}</option>)}
            </select>
            <button type="button" onClick={() => void runLanguageOverlay()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Build overlay</button>
          </div>
          {languageOverlay && (
            <div className="mt-4 space-y-2">
              <p className="text-xs text-muted">{languageOverlay.note}</p>
              {languageOverlay.labels.map((item) => (
                <div key={item.field} className="rounded-lg border border-line bg-canvas p-3">
                  <p className="text-xs font-semibold text-ink">{item.interface_label}</p>
                  <p className="mt-1 text-[11px] text-muted">{item.hint} · answer stays in {item.answer_language}</p>
                </div>
              ))}
              <p className="text-[11px] text-warning">Not translated: {languageOverlay.legal_terms_not_translated.join(', ')}</p>
            </div>
          )}
        </Section>

        <Section id="accessible-export" number={15} title="Accessible Answer-Sheet Export and Static Axe/Pa11y Gate" icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}>
          <div className="grid gap-2 sm:grid-cols-2">
            <select aria-label="Accessibility form type" value={accessibilityForm.form_key} onChange={(event) => setAccessibilityForm({ ...accessibilityForm, form_key: event.target.value })} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink">
              {FORM_KEYS.map((key) => <option key={key} value={key}>{key}</option>)}
            </select>
            <input aria-label="Accessibility title" value={accessibilityForm.title} onChange={(event) => setAccessibilityForm({ ...accessibilityForm, title: event.target.value })} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <textarea aria-label="Accessibility values JSON" value={accessibilityForm.values} onChange={(event) => setAccessibilityForm({ ...accessibilityForm, values: event.target.value })} rows={3} className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <button type="button" onClick={() => void runAccessibility()} className="mt-3 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Build accessible sheet</button>
          {accessibility && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => downloadBlob(accessibility.html, 'formease_answer_sheet.html', 'text/html')} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs text-ink"><Download className="h-3.5 w-3.5" aria-hidden="true" />Download HTML</button>
                <button type="button" onClick={() => downloadBlob(accessibility.text, 'formease_answer_sheet.txt', 'text/plain')} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs text-ink"><Download className="h-3.5 w-3.5" aria-hidden="true" />Download text</button>
                <button type="button" onClick={() => void downloadAccessibilityPdf()} className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white"><Download className="h-3.5 w-3.5" aria-hidden="true" />Download PDF</button>
              </div>
              <ul className="space-y-1 text-xs">
                {accessibility.checks.map((check) => (
                  <li key={check.name} className={check.passed ? 'text-success' : 'text-danger'}>{check.passed ? 'Pass' : 'Fail'} · {check.name}: {check.detail}</li>
                ))}
              </ul>
              <p className="text-[11px] text-muted">Manual: {accessibility.manual_checks.join(' · ')}</p>
            </div>
          )}
        </Section>

        <Section id="ask-document" number={16} title="Ask-Your-Document Mode with Structured Citations" icon={<FileSearch className="h-4 w-4" aria-hidden="true" />}>
          <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="Document filename" value={documentQuery.filename} onChange={(event) => setDocumentQuery({ ...documentQuery, filename: event.target.value })} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
            <input aria-label="Document question" value={documentQuery.question} onChange={(event) => setDocumentQuery({ ...documentQuery, question: event.target.value })} className="h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink" />
          </div>
          <textarea aria-label="Document text" value={documentQuery.document_text} onChange={(event) => setDocumentQuery({ ...documentQuery, document_text: event.target.value })} rows={5} className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <button type="button" onClick={() => void runDocumentQuestion()} className="mt-3 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Ask document</button>
          {documentAnswer && (
            <div className="mt-4 space-y-3">
              <pre className="whitespace-pre-wrap rounded-lg border border-line bg-canvas p-3 text-xs text-ink">{documentAnswer.answer}</pre>
              {documentAnswer.citations.map((citation) => (
                <div key={citation.chunk_id} className="rounded-lg border border-line bg-canvas p-3 text-xs">
                  <p className="font-semibold text-ink">{citation.chunk_id} · {citation.filename} · page {citation.page} · score {citation.score}</p>
                  <p className="mt-1 text-muted">{citation.excerpt}</p>
                </div>
              ))}
              <p className="text-[11px] text-warning">{documentAnswer.disclaimer}</p>
            </div>
          )}
        </Section>

        <Section id="ocr-router" number={17} title="Script-Aware OCR Router and Normalizer" icon={<Globe2 className="h-4 w-4" aria-hidden="true" />}>
          <textarea aria-label="Router text" value={routerText} onChange={(event) => setRouterText(event.target.value)} rows={4} className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runRouter()} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white">Route text</button>
            <label className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-ink">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />Route image
              <input type="file" accept="image/*" aria-label="Upload image for OCR router" onChange={(event) => { const file = event.target.files?.[0]; if (file) void routeOcrImage(file, language).then(setRouterResult).catch((value) => setError(errorText(value))) }} />
            </label>
          </div>
          {routerResult && (
            <div className="mt-4 space-y-2 text-xs text-muted">
              <p className="text-ink">{routerResult.engine} · {routerResult.detected_scripts.join(', ')} · {routerResult.reason}</p>
              <p>{routerResult.postprocessing.join(' · ')}</p>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-canvas p-3 text-xs text-ink">{routerResult.normalized_text}</pre>
            </div>
          )}
        </Section>

        <Section id="model-health" number={18} title="Offline Model-Health Dashboard" icon={<Activity className="h-4 w-4" aria-hidden="true" />}>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void runModelHealth()} className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white"><Search className="h-3.5 w-3.5" aria-hidden="true" />Check models</button>
          </div>
          {modelHealth && (
            <div className="mt-4 space-y-3 text-xs text-muted">
              <p className={`font-semibold ${modelHealth.status === 'ready' ? 'text-success' : 'text-warning'}`}>{modelHealth.status}</p>
              {modelHealth.models.map((model) => (
                <div key={model.name} className="rounded-lg border border-line bg-canvas p-3">
                  <p className="font-semibold text-ink">{model.name} · {model.available ? 'available' : 'missing'}</p>
                  <p className="mt-1 break-all">{model.path}</p>
                  <p className="mt-1">{model.size_bytes} bytes · checksum {model.checksum_prefix || 'none'}</p>
                </div>
              ))}
              <p>RapidOCR: {String(modelHealth.rapidocr_available)} · RAG records: {modelHealth.rag_records} · Ollama path: {modelHealth.ollama_path || 'not found'}</p>
            </div>
          )}
        </Section>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4 text-xs text-muted">
        <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
        <span>Every feature is advisory, local and reversible. Generated packets, receipts and exports are not official submissions.</span>
        <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
        <History className="h-4 w-4 text-brand" aria-hidden="true" />
      </div>
    </div>
  )
}
