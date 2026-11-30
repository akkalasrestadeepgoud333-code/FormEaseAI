import { isRequired, isVisible } from '../../shared/forms/engine'
import type { FormField as SharedField } from '../../shared/forms/types'
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Download, FileCheck2, FileText, Mic, Sparkles, Square, UploadCloud, Volume2 } from 'lucide-react'
import { CameraCapture } from '../components/CameraCapture'
import { languageLocale } from '../lib/assistant'
import { useAgent } from '../lib/agentContext'
import {
  analyzeForm,
  downloadFilledPdf,
  getFormTemplates,
  loadPendingForm,
  subscribePendingForm,
  type AgentFieldUpdate,
  type FormAnalysis,
  type FormField,
  type FormTemplate,
} from '../lib/forms'
import { useAuth } from '../lib/authContext'
import { FACT_TO_FORM_FIELD, getFacts, type FactRecord } from '../lib/features'
import { useLanguage } from '../lib/languageContext'
import { cancelSpeech, speak, startListening } from '../lib/speech'

function fieldLabel(field: FormField, code: string) {
  return field.labels[code] ?? field.labels.en
}

function fieldHint(field: FormField, code: string) {
  return field.hints?.[code] ?? field.hints?.en ?? ''
}

function selectedValues(value?: string) {
  return (value ?? '').split(',').map((item) => item.trim()).filter(Boolean)
}

function fieldTypeBadge(type: FormField['type']) {
  if (type === 'checkbox') return 'Checkboxes'
  if (type === 'mcq' || type === 'select') return 'Choose one'
  if (type === 'true_false') return 'True / False'
  if (type === 'rating') return 'Rating'
  if (type === 'feedback') return 'Long answer'
  if (type === 'date') return 'Date'
  if (type === 'tel') return 'Phone'
  return 'Text'
}

const CHOICE_FIELD_TYPES = new Set(['select', 'mcq', 'checkbox', 'true_false', 'rating'])

export function FormFillerPage() {
  const { language } = useLanguage()
  const { user } = useAuth()
  const agent = useAgent()
  const code = language === 'Telugu' ? 'te' : language === 'Hindi' ? 'hi' : 'en'
  const locale = languageLocale[language]

  const [facts, setFacts] = useState<FactRecord[]>([])
  const [templates, setTemplates] = useState<FormTemplate[]>([])
  const [selectedKey, setSelectedKey] = useState('')
  const [analysis, setAnalysis] = useState<FormAnalysis | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState<string | null>(null)
  const [voicePreview, setVoicePreview] = useState('')
  const [readIndex, setReadIndex] = useState(0)
  const [readingPart, setReadingPart] = useState(false)
  const recognitionRef = useRef<{ stop: () => void } | null>(null)

  const applyAnalysis = useCallback((result: FormAnalysis) => {
    setAnalysis(result)
    setSelectedKey(result.template.key)
    setValues(result.values)
    setReadIndex(0)
    setStatus(
      result.template.is_generic
        ? `${result.ocr_engine} read an anonymous form and detected ${result.template.fields.length} fields. Verify every field.`
        : `Form read with ${result.ocr_engine}; form type identified by ${result.form_engine}.`,
    )
  }, [])

  useEffect(() => {
    const pending = loadPendingForm()
    if (pending) applyAnalysis(pending)
    const unsubscribe = subscribePendingForm(applyAnalysis)
    getFormTemplates()
      .then(setTemplates)
      .catch((error: Error) => setStatus(error.message))
    return unsubscribe
  }, [applyAnalysis])

  useEffect(() => {
    if (!user) {
      setFacts([])
      return
    }
    getFacts()
      .then((data) => setFacts(data.facts))
      .catch(() => setFacts([]))
  }, [user])

  const template = analysis?.template ?? templates.find((item) => item.key === selectedKey) ?? null
  // Only fields that apply to this person's answers (e.g. Aadhaar "update" questions only for updates).
  const activeFields = template
    ? template.fields.filter((field) => isVisible(field as unknown as SharedField, values))
    : []
  const missing = template
    ? activeFields
        .filter((field) => isRequired(field as unknown as SharedField, values) && !values[field.id]?.trim())
        .map((field) => ({
          id: field.id,
          label: fieldLabel(field, code),
          question:
            analysis?.missing.find((item) => item.id === field.id)?.question ??
            `Please provide your ${fieldLabel(field, code).toLowerCase()}.`,
        }))
    : []

  useEffect(() => {
    setReadIndex((current) => (missing.length === 0 ? 0 : Math.min(current, missing.length - 1)))
  }, [missing.length])

  const applyAgentUpdates = useCallback(
    (updates: AgentFieldUpdate[]) => {
      if (updates.length === 0) return
      setValues((current) => {
        const next = { ...current }
        updates.forEach((item) => {
          next[item.field] = item.value
        })
        return next
      })
      agent.invalidateReview()
      setStatus(`Voice agent filled ${updates.map((item) => item.field.replaceAll('_', ' ')).join(', ')}. Check the values before downloading.`)
    },
    [agent],
  )

  useEffect(() => {
    if (!template) return
    agent.registerForm({
      key: template.key,
      template,
      values,
      applyUpdates: applyAgentUpdates,
    })
  }, [agent, applyAgentUpdates, template, values])

  const startForm = async (key: string) => {
    if (!key) return
    setSelectedKey(key)
    setBusy(true)
    setStatus('')
    try {
      const result = await analyzeForm({ formKey: key, language })
      setAnalysis(result)
      setSelectedKey(result.template.key)
      setValues(result.values)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not load the form')
    } finally {
      setBusy(false)
    }
  }

  const readFormImage = async (file: File) => {
    setBusy(true)
    setStatus('')
    try {
      const result = await analyzeForm({ language, file })
      applyAnalysis(result)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not read this form photo')
    } finally {
      setBusy(false)
    }
  }

  const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) void readFormImage(file)
  }

  const handleCapturedPhoto = (blob: Blob, fileName: string) => {
    void readFormImage(new File([blob], fileName, { type: blob.type || 'image/jpeg' }))
  }

  const updateValue = (id: string, value: string) => {
    setValues((current) => ({ ...current, [id]: value }))
    agent.invalidateReview()
  }

  const applyFacts = () => {
    if (!template || facts.length === 0) {
      setStatus('No saved facts are available yet. Save them in the Power Suite.')
      return
    }
    const next = { ...values }
    facts.forEach((fact) => {
      const fieldId = FACT_TO_FORM_FIELD[fact.key]
      if (fieldId && template.fields.some((field) => field.id === fieldId)) next[fieldId] = fact.value
    })
    setValues(next)
    agent.invalidateReview()
    setStatus('Saved facts applied. Check every value before downloading.')
  }

  const hearBeforeSend = () => {
    if (!template) return
    const text = template.fields
      .map((field) => `${fieldLabel(field, code)}: ${values[field.id] || 'not provided'}`)
      .join('. ')
    if (!speak(`Hear before you send. ${text}`, locale)) {
      setStatus('Speech is not supported in this browser.')
      return
    }
    if (window.confirm('Have you heard and checked every value?')) agent.confirmReview()
  }

  const startFieldVoice = (field: FormField) => {
    recognitionRef.current?.stop()
    setListening(field.id)
    setVoicePreview('')
    setStatus('Recording locally — speak your answer, then tap the mic button again.')
    const handle = startListening(
      locale,
      (transcript) => {
        updateValue(field.id, transcript)
        setListening(null)
        setVoicePreview('')
        setStatus('Voice captured. You can edit the answer below before downloading.')
        speak(transcript, locale)
      },
      (message) => {
        setStatus(message)
        setListening(null)
        setVoicePreview('')
      },
      {
        onStart: () => setStatus('Listening… speak your answer, then stop the microphone.'),
        onPartial: (text) => setVoicePreview(text),
        onTranscribing: () => setStatus('Transcribing your voice locally…'),
        onEnd: () => {
          setListening(null)
          setVoicePreview('')
        },
      },
    )
    recognitionRef.current = handle
    if (!handle) setListening(null)
  }

  const speakPart = (index: number) => {
    if (!missing.length) {
      if (!speak('All form fields are complete.', locale)) setStatus('Speech is not supported in this browser.')
      return
    }
    const safeIndex = Math.min(Math.max(index, 0), missing.length - 1)
    const item = missing[safeIndex]
    setReadIndex(safeIndex)
    const message = `Missing information, part ${safeIndex + 1} of ${missing.length}. ${item.question}`
    if (!speak(message, locale, {
      onStart: () => setReadingPart(true),
      onEnd: () => setReadingPart(false),
      onError: (error) => {
        setReadingPart(false)
        setStatus(error)
      },
    })) {
      setReadingPart(false)
      setStatus('Speech is not supported in this browser.')
    }
  }

  const stopPartReading = () => {
    cancelSpeech()
    setReadingPart(false)
  }

  const download = async () => {
    if (!template) return
    if (!agent.confirmed && !window.confirm('Please review and confirm the values before creating the final draft. Continue?')) {
      return
    }
    if (missing.length > 0) {
      const prompt =
        language === 'Telugu'
          ? 'మిగిలిన ఫీల్డ్\u200cలను ఒక్కొక్కటిగా అడిగి ఈ ఫారమ్\u200cను పూర్తి చేయండి.'
          : language === 'Hindi'
            ? 'शेष फ़ील्ड्स एक-एक करके पूछकर यह फ़ॉर्म पूरा करें।'
            : 'Ask me the remaining fields one by one and fill this form.'
      setStatus(`I will ask the remaining ${missing.length} fields one by one before making the PDF.`)
      await agent.sendMessage(prompt, { speak: true })
      return
    }
    setBusy(true)
    setStatus('')
    try {
      await downloadFilledPdf(template.key, values, language)
      setStatus('Filled PDF draft downloaded. Verify it before submitting on the official portal.')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not create the PDF')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Form workspace</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Upload any form photo, or choose a known form</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
        FormEase reads known and anonymous forms locally, shows the detected fields, asks for anything missing out loud, and creates a filled PDF draft you can review.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="surface rounded-xl p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-ink" htmlFor="form-type">
                Choose a known form type
              </label>
              <select
                id="form-type"
                value={selectedKey}
                onChange={(event) => void startForm(event.target.value)}
                className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
              >
                <option value="">Select a known form</option>
                {analysis?.template.is_generic && (
                  <option value={analysis.template.key}>Uploaded form (detected fields)</option>
                )}
                {templates.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.title[code] ?? item.title.en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="text-sm font-medium text-ink">Upload any form photo</span>
              <div className="mt-2 flex flex-wrap gap-2">
                <CameraCapture
                  buttonLabel={busy ? 'Reading…' : 'Take photo'}
                  className="flex items-center gap-2 rounded-lg border border-brand/30 bg-brand-soft px-3 py-2 text-sm text-brand hover:border-brand"
                  onCapture={handleCapturedPhoto}
                />
                <label
                  htmlFor="form-photo"
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink hover:border-brand"
                >
                  <UploadCloud className="h-4 w-4 text-brand" aria-hidden="true" />
                  {busy ? 'Reading…' : 'Choose from gallery'}
                </label>
              </div>
              <input
                id="form-photo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(event) => void handlePhoto(event)}
              />
              <p className="mt-2 text-xs text-muted">
                On a phone or laptop, “Take photo” opens a camera preview. Use “Choose from gallery” for a saved image.
              </p>
            </div>
          </div>

          {status && (
            <p className="mt-4 rounded-lg border border-brand-200 bg-brand-soft px-3 py-2 text-xs text-brand">{status}</p>
          )}

          {analysis?.ocr_text && (
            <details className="mt-5 rounded-lg border border-line bg-canvas p-3">
              <summary className="cursor-pointer text-xs font-medium text-ink">Text read from the photo</summary>
              <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap text-xs leading-5 text-muted">
                {analysis.ocr_text}
              </pre>
            </details>
          )}

          {template && (
            <div className="mt-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <FileText className="h-4 w-4 text-brand" aria-hidden="true" />
                  {template.title[code] ?? template.title.en}
                  {template.is_generic && (
                    <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-700 ring-1 ring-amber-200">
                      Anonymous form
                    </span>
                  )}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={hearBeforeSend}
                    className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hear before send
                  </button>
                  <button
                    type="button"
                    onClick={applyFacts}
                    disabled={!user || facts.length === 0}
                    className="inline-flex items-center gap-2 rounded-lg border border-brand/30 bg-brand-soft px-3 py-2 text-xs font-medium text-brand disabled:opacity-50"
                  >
                    <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Use saved facts
                  </button>
                </div>
              </div>
              <div className="mt-3 rounded-lg border border-line bg-canvas p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-ink">Hear required details one part at a time</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakPart(readIndex)}
                      disabled={missing.length === 0}
                      className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-canvas disabled:opacity-50"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {readingPart ? 'Repeat part' : 'Read part'}
                    </button>
                    <button
                      type="button"
                      onClick={() => speakPart(readIndex - 1)}
                      disabled={missing.length === 0 || readIndex === 0}
                      className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink hover:bg-canvas disabled:opacity-50"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => speakPart(readIndex + 1)}
                      disabled={missing.length === 0 || readIndex >= missing.length - 1}
                      className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink hover:bg-canvas disabled:opacity-50"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={stopPartReading}
                      disabled={!readingPart}
                      className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink hover:bg-canvas disabled:opacity-50"
                    >
                      <Square className="h-3.5 w-3.5" aria-hidden="true" />
                      Stop
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-xs text-muted" aria-live="polite">
                  {missing.length === 0
                    ? 'All required details are filled.'
                    : `Part ${readIndex + 1} of ${missing.length}: ${missing[readIndex]?.label}. ${missing[readIndex]?.question}`}
                </p>
              </div>
              {agent.reviewRequested && !agent.confirmed && (
                <p className="mt-3 flex items-center gap-2 text-xs text-warning">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Voice agent is waiting for a review. Check every field before confirming.
                </p>
              )}
              {agent.confirmed && (
                <p className="mt-3 flex items-center gap-2 text-xs text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Values read back and confirmed. Nothing has been submitted.
                </p>
              )}

              <div className="mt-4 space-y-4">
                {activeFields.map((field) => (
                  <div key={field.id} className="rounded-lg border border-line bg-canvas p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor={`field-${field.id}`} className="text-sm font-medium text-ink">
                          {fieldLabel(field, code)}
                        </label>
                        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-medium text-brand">
                          {fieldTypeBadge(field.type)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => startFieldVoice(field)}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
                          listening === field.id ? 'bg-brand text-white' : 'bg-brand-soft text-brand'
                        }`}
                      >
                        <Mic className="h-3 w-3" aria-hidden="true" />
                        {listening === field.id ? 'Listening' : 'Speak answer'}
                      </button>
                    </div>
                    {fieldHint(field, code) && <p className="mt-1 text-xs text-muted">{fieldHint(field, code)}</p>}
                    {listening === field.id && voicePreview && (
                      <p className="mt-2 rounded-md bg-brand-soft px-2 py-1 text-[11px] text-brand" aria-live="polite">
                        Hearing: {voicePreview}
                      </p>
                    )}
                    {field.type === 'checkbox' && field.options?.length ? (
                      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={fieldLabel(field, code)}>
                        {field.options.map((option, optionIndex) => {
                          const current = selectedValues(values[field.id])
                          const checked = current.includes(option)
                          return (
                            <label
                              key={option}
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs ${
                                checked ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-surface text-ink'
                              }`}
                            >
                              <input
                                id={optionIndex === 0 ? `field-${field.id}` : undefined}
                                type="checkbox"
                                name={`field-${field.id}`}
                                value={option}
                                checked={checked}
                                onChange={(event) => {
                                  const next = event.target.checked
                                    ? [...current, option]
                                    : current.filter((item) => item !== option)
                                  updateValue(field.id, next.join(', '))
                                }}
                                className="h-3.5 w-3.5 accent-brand"
                              />
                              {option}
                            </label>
                          )
                        })}
                      </div>
                    ) : CHOICE_FIELD_TYPES.has(field.type) && field.options?.length ? (
                      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={fieldLabel(field, code)}>
                        {field.options.map((option, optionIndex) => (
                          <label
                            key={option}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs ${
                              values[field.id] === option
                                ? 'border-brand bg-brand-soft text-brand'
                                : 'border-line bg-surface text-ink'
                            }`}
                          >
                            <input
                              id={optionIndex === 0 ? `field-${field.id}` : undefined}
                              type="radio"
                              name={`field-${field.id}`}
                              value={option}
                              checked={values[field.id] === option}
                              onChange={(event) => updateValue(field.id, event.target.value)}
                              className="h-3.5 w-3.5 accent-brand"
                            />
                            {field.type === 'rating' ? `${option} / 5` : option}
                          </label>
                        ))}
                      </div>
                    ) : field.type === 'feedback' ? (
                      <textarea
                        id={`field-${field.id}`}
                        rows={3}
                        value={values[field.id] ?? ''}
                        onChange={(event) => updateValue(field.id, event.target.value)}
                        className="mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
                        placeholder={fieldHint(field, code)}
                      />
                    ) : (
                      <input
                        id={`field-${field.id}`}
                        type={field.type === 'date' || field.type === 'tel' ? field.type : 'text'}
                        value={values[field.id] ?? ''}
                        onChange={(event) => updateValue(field.id, event.target.value)}
                        className="mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
                        placeholder={fieldHint(field, code)}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <section className="surface rounded-xl p-6">
            <h2 className="text-sm font-semibold text-ink">Missing information</h2>
            {template && missing.length === 0 ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-success">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                All detected fields have a value. Review them before downloading.
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {missing.map((item) => (
                  <li key={item.id} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <p className="text-xs font-medium text-warning">{item.label}</p>
                    <p className="mt-1 text-xs leading-5 text-muted">{item.question}</p>
                  </li>
                ))}
                {!template && <li className="text-sm text-muted">Choose a form or upload a photo to begin.</li>}
              </ul>
            )}
            {template && (
              <button
                type="button"
                onClick={() => void download()}
                disabled={busy}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {missing.length > 0 ? 'Ask agent to fill remaining fields' : 'Download filled PDF draft'}
              </button>
            )}
          </section>

          <section className="surface rounded-xl p-6">
            <h2 className="text-sm font-semibold text-ink">How this feature works</h2>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-muted">
              <li className="flex gap-2"><Sparkles className="mt-1 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" /> Local OCR reads the photo, and local AI helps identify the form type.</li>
              <li className="flex gap-2"><Mic className="mt-1 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" /> You can answer by typing or speaking in your selected language.</li>
              <li className="flex gap-2"><Volume2 className="mt-1 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" /> The agent can speak missing fields one part at a time.</li>
            </ul>
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-line bg-canvas p-3 text-xs leading-5 text-muted">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              The PDF is a draft, not an official government form. Submit the final application only through the official portal.
            </div>
            {template && (
              <a href={template.source_url} target="_blank" rel="noreferrer" className="mt-4 inline-block text-xs font-medium text-brand hover:underline">
                View official source
              </a>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
