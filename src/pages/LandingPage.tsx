import { useRef, useState, type ChangeEvent } from 'react'
import {
  ArrowRight,
  AudioLines,
  CheckCircle2,
  ClipboardList,
  FileText,
  Globe2,
  Mic,
  Search,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { CameraCapture } from '../components/CameraCapture'
import { applications } from '../data/applications'
import { languageLocale } from '../lib/assistant'
import { analyzeForm, savePendingForm } from '../lib/forms'
import { useLanguage } from '../lib/languageContext'
import { startListening } from '../lib/speech'

const capabilities = [
  {
    icon: AudioLines,
    title: 'Voice and text together',
    body: 'Start by speaking, continue by typing, and switch at any point without losing context.',
  },
  {
    icon: ClipboardList,
    title: 'Field-by-field guidance',
    body: 'Understand what a form field means and where to find the answer, in simple language.',
  },
  {
    icon: ShieldCheck,
    title: 'Source-aware answers',
    body: 'Official links and last-checked notes are shown separately from AI-generated guidance.',
  },
  {
    icon: Globe2,
    title: 'Built for Indian languages',
    body: 'Use English, Telugu or Hindi. More Indian languages can be added as the catalogue grows.',
  },
]

export function LandingPage() {
  const navigate = useNavigate()
  const { language } = useLanguage()
  const [query, setQuery] = useState('')
  const [fileName, setFileName] = useState('')
  const [notice, setNotice] = useState('')
  const [listening, setListening] = useState(false)
  const listenerRef = useRef<{ stop: () => void } | null>(null)

  const openAssistant = (text = query) => {
    const value = text.trim()
    navigate(value ? `/assistant?q=${encodeURIComponent(value)}` : '/assistant')
  }

  const handleVoice = () => {
    if (listening) {
      listenerRef.current?.stop()
      setNotice('Transcribing your voice locally…')
      return
    }
    const recognition = startListening(
      languageLocale[language],
      (transcript) => {
        setQuery(transcript)
        setNotice('Voice input added. You can edit it before continuing.')
        setListening(false)
      },
      (message) => {
        setNotice(message)
        setListening(false)
      },
      {
        onTranscribing: () => setNotice('Transcribing your voice locally…'),
        onEnd: () => setListening(false),
      },
    )
    if (recognition) {
      listenerRef.current = recognition
      setListening(true)
      setNotice('Recording locally — tap the mic again when you are done speaking.')
    }
  }

  const analyzeFormFile = async (file: File) => {
    setFileName(file.name)
    setNotice('Reading the form locally…')
    try {
      const result = await analyzeForm({ file, language })
      savePendingForm(result)
      navigate('/forms')
    } catch {
      setNotice('Could not read this form photo. Open the form workspace to choose a form type.')
    }
  }

  const handleFormFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) void analyzeFormFile(file)
  }

  const handleCapturedPhoto = (blob: Blob, fileName: string) => {
    void analyzeFormFile(new File([blob], fileName, { type: blob.type || 'image/jpeg' }))
  }

  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-24">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand-soft px-3 py-1 text-xs font-medium text-brand">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Application assistance, made simple
            </div>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Every Application. Every Language. Every Step Made Simple.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-muted sm:text-lg">
              Tell FormEase AI what you want to do. It helps you find the right application, understand what you need, and guides you step by step.
            </p>

            <div className="mt-8 rounded-xl border border-line bg-surface p-3 shadow-soft">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                  <Search className="h-5 w-5" aria-hidden="true" />
                </span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') openAssistant()
                  }}
                  placeholder="I want to apply for a learning driving licence…"
                  aria-label="Describe what you want to do"
                  className="min-w-0 flex-1 bg-transparent px-1 text-sm text-ink outline-none placeholder:text-muted/70"
                />
                <button
                  type="button"
                  onClick={() => openAssistant()}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-medium text-white transition-colors hover:bg-brand-hover"
                >
                  Get guidance <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={handleVoice}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                    listening ? 'border-danger/30 bg-red-50 text-danger' : 'border-line text-muted hover:border-brand/40 hover:text-ink'
                  }`}
                >
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  {listening ? 'Listening…' : 'Speak instead'}
                </button>
                <CameraCapture
                  buttonLabel="Take photo"
                  className="inline-flex items-center gap-2 rounded-lg border border-brand/30 bg-brand-soft px-3 py-2 text-sm text-brand transition-colors hover:border-brand"
                  onCapture={handleCapturedPhoto}
                />
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-muted transition-colors hover:border-brand/40 hover:text-ink">
                  <UploadCloud className="h-4 w-4" aria-hidden="true" />
                  {fileName || 'Upload a form'}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    aria-label="Upload a form"
                    className="sr-only"
                    onChange={(event) => void handleFormFile(event)}
                  />
                </label>
                <span className="ml-auto text-xs text-muted">Voice and OCR run locally on this computer.</span>
              </div>
              {notice && <p className="mt-2 text-xs text-muted" role="status">{notice}</p>}
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 rounded-3xl bg-brand-soft/60 blur-2xl" aria-hidden="true" />
            <div className="surface relative overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
                  <span className="text-xs font-medium uppercase tracking-wide text-muted">Assistant workspace</span>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-success">Local assistant</span>
              </div>
              <div className="space-y-4 p-5">
                <div className="ml-auto max-w-[85%] rounded-xl rounded-br-sm bg-brand px-4 py-3 text-sm text-white">
                  I want to apply for a learning driving licence.
                </div>
                <div className="max-w-[92%] rounded-xl rounded-bl-sm border border-line bg-canvas px-4 py-3 text-sm leading-6 text-ink">
                  <p className="font-medium">Likely match: Learning Driving Licence</p>
                  <p className="mt-1 text-muted">Here are the documents usually needed, and the official portal to verify current rules.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {['Identity proof', 'Address proof', 'Age proof', 'Photo'].map((item) => (
                      <span key={item} className="rounded-md bg-surface px-2 py-1 text-xs text-muted ring-1 ring-line">{item}</span>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-xs text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Source shown with official link
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" aria-hidden="true" />
                  Ready for your next question
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8" id="how-it-works">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">How it works</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">From a simple request to a clear plan</h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-muted">The assistant keeps the conversation, requirements and documents together so you do not have to restart.</p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { icon: Mic, title: '1. Describe your goal', body: 'Speak or type in everyday language. No department names needed.' },
            { icon: ClipboardList, title: '2. Check what you need', body: 'Get eligibility, documents and missing-item guidance with sources.' },
            { icon: FileText, title: '3. Complete with confidence', body: 'Upload a form, ask about any field, and follow the official channel.' },
          ].map((step) => (
            <div key={step.title} className="surface rounded-xl p-6">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-soft text-brand">
                <step.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Capabilities</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">A guide, not just a chatbot</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {capabilities.map((item) => (
              <div key={item.title} className="border-l-2 border-brand/20 pl-4">
                <item.icon className="h-5 w-5 text-brand" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Popular applications</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Start with a common request</h2>
            <p className="mt-3 text-sm leading-6 text-muted">These are example starting points. Requirements must be checked against official sources.</p>
            <button
              type="button"
              onClick={() => navigate('/applications')}
              className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-brand hover:text-brand-hover"
            >
              Browse all applications <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {applications.slice(0, 6).map((application) => (
              <button
                key={application.id}
                type="button"
                onClick={() => openAssistant(`I want to apply for ${application.name}`)}
                className="surface flex items-start gap-3 rounded-xl p-4 text-left transition-colors hover:border-brand/40"
              >
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-ink">{application.name}</span>
                  <span className="mt-1 block text-xs leading-5 text-muted">{application.description}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Questions</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Good to know</h2>
          <div className="mt-6 divide-y divide-line rounded-xl border border-line bg-surface px-5">
            {[
              ['Does FormEase AI submit applications?', 'No. It guides you and directs you to the official channel. Nothing is submitted without your explicit action.'],
              ['Is the guidance verified?', 'Answers show indicative guidance with official links and last-checked notes. Always verify the current requirement on the official source.'],
              ['Can I switch language mid-conversation?', 'You can change the selected language. The conversation context stays in place across pages.'],
              ['What happens to uploaded documents?', 'Form photos are read locally with OCR, then shown in the form workspace for you to review before downloading a draft.'],
            ].map(([question, answer]) => (
              <details key={question} className="group py-4">
                <summary className="cursor-pointer list-none text-sm font-medium text-ink marker:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {question}
                    <span className="text-muted transition-transform group-open:rotate-45">+</span>
                  </span>
                </summary>
                <p className="mt-2 text-sm leading-6 text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
