import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Mic, Send, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { LanguagePills } from '../components/LanguagePills'
import { ServiceGrid } from '../components/ServiceGrid'
import { languageLocale } from '../lib/assistant'
import { latestUnfinishedSession } from '../lib/formAgent'
import { useLanguage } from '../lib/languageContext'
import { cancelSpeech, speak, startListening, stopListening, type ListeningHandle } from '../lib/speech'
import { uiCopy, voiceErrorText, nothingHeardText, voiceModelText } from '../lib/uiCopy'
import { pick, toLang } from '../../shared/forms/i18n'
import { detectFormRequest, findTemplate } from '../../shared/forms/templates'

/** Shows that the microphone is hearing the person. */
export function LevelBar({ level }: { level: number }) {
  return (
    <div className="mt-4 h-3 w-48 overflow-hidden rounded-full bg-line" aria-hidden="true">
      <div className="h-full rounded-full bg-success transition-[width] duration-75" style={{ width: `${Math.max(4, Math.round(level * 100))}%` }} />
    </div>
  )
}

export function HomePage() {
  const { language } = useLanguage()
  const ui = uiCopy[language]
  const lang = toLang(language)
  const navigate = useNavigate()
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const [typed, setTyped] = useState('')
  const [notice, setNotice] = useState('')
  const [noticeDetail, setNoticeDetail] = useState('')
  const [level, setLevel] = useState(0)
  const handle = useRef<ListeningHandle | null>(null)
  const unfinished = latestUnfinishedSession()

  useEffect(() => () => {
    stopListening()
    cancelSpeech()
  }, [])

  const route = (text: string) => {
    const value = text.trim()
    if (!value) return
    const key = detectFormRequest(value)
    if (key) navigate(`/fill/${key}`)
    else navigate(`/assistant?q=${encodeURIComponent(value)}`)
  }

  const onMic = () => {
    if (listening) {
      handle.current?.stop()
      stopListening()
      setListening(false)
      return
    }
    cancelSpeech()
    setNotice('')
    setNoticeDetail('')
    setHeard('')
    setListening(true)
    handle.current = startListening(
      languageLocale[language],
      (text) => {
        setListening(false)
        setHeard(text)
        route(text)
      },
      (message) => {
        setListening(false)
        setNotice(voiceErrorText(message, language))
      },
      {
        onPartial: setHeard,
        onEnd: () => setListening(false),
        onLevel: setLevel,
        onNothingHeard: (reason, detail) => { setHeard(''); setNotice(nothingHeardText(reason, language)); setNoticeDetail(detail ?? '') },
        onTranscribing: () => setHeard(voiceErrorText('VOICE_WORKING', language)),
        onModelProgress: (p) => setHeard(voiceModelText(p, language)),
      },
    )
    if (!handle.current) setListening(false)
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    route(typed)
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 pt-6 sm:pt-10">
      <section className="text-center">
        <div className="flex justify-center">
          <LanguagePills label={ui.languageTitle} />
        </div>
        <p className="mt-8 text-2xl font-semibold text-brand">{ui.home.hello}</p>
        <h1 className="mx-auto mt-2 max-w-2xl text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">{ui.home.title}</h1>
        <p className="mx-auto mt-3 max-w-xl text-lg text-muted">{ui.home.subtitle}</p>

        <div className="mt-8 flex flex-col items-center">
          <button
            type="button"
            onClick={onMic}
            aria-label={listening ? ui.home.micListening : ui.home.micIdle}
            className={`relative grid h-32 w-32 place-items-center rounded-full text-white shadow-xl transition-transform active:scale-95 ${listening ? 'bg-danger' : 'bg-brand hover:bg-brand-hover'}`}
          >
            {listening && <span className="absolute inset-0 animate-ping rounded-full bg-danger/40" aria-hidden="true" />}
            <Mic className="relative h-14 w-14" aria-hidden="true" />
          </button>
          {listening && <LevelBar level={level} />}
          <p className="mt-4 text-xl font-semibold text-ink">{listening ? ui.home.micListening : ui.home.micIdle}</p>
          <p className="mt-1 text-base text-muted">{heard ? `“${heard}”` : ui.home.micHint}</p>
          {notice && <p className="mt-2 max-w-md text-sm text-danger">{notice}</p>}
          {notice && noticeDetail && <p className="mt-1 text-[10px] text-gray-400">({noticeDetail})</p>}
          <button type="button" onClick={() => speak(`${ui.home.title} ${ui.home.micHint}`, languageLocale[language])} className="mt-2 text-sm text-brand underline-offset-4 hover:underline">
            🔊 {ui.guided.repeat}
          </button>
        </div>

        <form onSubmit={onSubmit} className="mx-auto mt-6 flex max-w-xl gap-2">
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={ui.home.typePlaceholder}
            aria-label={ui.home.typePlaceholder}
            className="min-h-14 flex-1 rounded-2xl border-2 border-line bg-surface px-4 text-lg text-ink outline-none focus:border-brand"
          />
          <button type="submit" disabled={!typed.trim()} className="inline-flex min-h-14 items-center gap-2 rounded-2xl bg-brand px-5 text-lg font-semibold text-white disabled:opacity-50">
            <Send className="h-5 w-5" aria-hidden="true" /> {ui.home.go}
          </button>
        </form>
      </section>

      {unfinished && (
        <section className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
          <p className="text-base text-ink">
            {ui.home.resume} <strong>{pick(findTemplate(unfinished.key).title, lang)}</strong>
          </p>
          <Link to={`/fill/${unfinished.key}`} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-warning px-4 text-base font-semibold text-white no-underline">
            {ui.home.resumeButton} <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-xl font-semibold text-ink">{ui.home.pickService}</h2>
        <div className="mt-4">
          <ServiceGrid />
        </div>
      </section>

      <section className="mt-12" id="how-it-works">
        <h2 className="text-xl font-semibold text-ink">{ui.home.howTitle}</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {ui.home.how.map((step, index) => (
            <li key={step} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-lg font-bold text-white">{index + 1}</span>
              <span className="text-base leading-relaxed text-ink">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-6 flex items-start gap-2 text-sm text-muted">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" /> {ui.home.privacy}
        </p>
      </section>
    </div>
  )
}
