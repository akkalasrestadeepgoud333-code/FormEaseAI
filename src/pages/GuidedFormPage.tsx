import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  Download,
  ExternalLink,
  Gauge,
  Keyboard,
  Loader2,
  LogOut,
  Mic,
  Pencil,
  Repeat2,
  RotateCcw,
  Send,
  SkipForward,
  Volume2,
  VolumeX,
  WifiOff,
  AudioLines,
  PhoneOff,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLanguage } from '../lib/languageContext'
import { languageLocale } from '../lib/assistant'
import { uiCopy, fillCopy, voiceErrorText, nothingHeardText, voiceModelText } from '../lib/uiCopy'
import { agentTurn, clearGuidedSession, loadGuidedSession, saveGuidedSession, type ChatLine } from '../lib/formAgent'
import { cancelSpeech, speak, startListening, stopListening, type ListeningHandle } from '../lib/speech'
import { LiveError, liveTalkAvailable, startLiveTalk, type LiveHandle, type LiveState } from '../lib/liveTalk'
import { fieldOptions, isRequired, missingRequired, progressOf, questionFor, visibleFields, type ChoiceOption } from '../../shared/forms/engine'
import { pick, say, toLang } from '../../shared/forms/i18n'
import { displayValue } from '../../shared/forms/parse'
import { findTemplate, isKnownTemplate } from '../../shared/forms/templates'
import type { FormField, Values } from '../../shared/forms/types'
import { ServiceGrid } from '../components/ServiceGrid'
import { LevelBar } from './HomePage'

type Phase = 'idle' | 'thinking' | 'speaking' | 'listening'

const RATE_KEY = 'formease_guided_rate'
const VOICE_KEY = 'formease_guided_voice'

function readFlag(key: string, fallback: boolean) {
  try {
    const v = localStorage.getItem(key)
    return v === null ? fallback : v === '1'
  } catch {
    return fallback
  }
}

const DIGITS_EXPECTED: Partial<Record<string, number>> = { mobile_in: 10, aadhaar: 12, pincode: 6 }

/** Tells the microphone what kind of answer is coming, so it waits through natural pauses. */
function expectFor(field: { kind: string; id: string } | undefined): { digits?: number; long?: boolean } | undefined {
  if (!field) return undefined
  if (DIGITS_EXPECTED[field.kind]) return { digits: DIGITS_EXPECTED[field.kind] }
  if (field.kind === 'name' || field.kind === 'email' || /address|street|locality|landmark/.test(field.id)) return { long: true }
  return undefined
}

export function GuidedFormPage() {
  const { key = '' } = useParams()
  if (!isKnownTemplate(key)) return <FormPicker />
  return <GuidedForm key={key} formKey={findTemplate(key).key} />
}

function FormPicker() {
  const { language } = useLanguage()
  const ui = uiCopy[language]
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{ui.nav.fill}</h1>
      <p className="mt-1 text-base text-muted">{ui.home.pickService}</p>
      <div className="mt-6">
        <ServiceGrid />
      </div>
    </div>
  )
}

function GuidedForm({ formKey }: { formKey: string }) {
  const { language } = useLanguage()
  const lang = toLang(language)
  const ui = uiCopy[language].guided
  const locale = languageLocale[language]
  const template = useMemo(() => findTemplate(formKey), [formKey])
  const navigate = useNavigate()

  const saved = useMemo(() => loadGuidedSession(formKey), [formKey])
  const [values, setValues] = useState<Values>(saved?.values ?? {})
  const [current, setCurrent] = useState<string | null>(saved?.current ?? null)
  const [history, setHistory] = useState<ChatLine[]>(saved?.history ?? [])
  const [done, setDone] = useState(saved?.done ?? false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [heard, setHeard] = useState('')
  const [notice, setNotice] = useState('')
  const [noticeDetail, setNoticeDetail] = useState('')
  const [level, setLevel] = useState(0)
  const [offline, setOffline] = useState(false)
  const [typed, setTyped] = useState('')
  const [showKeyboard, setShowKeyboard] = useState(false)
  const [voiceOn, setVoiceOn] = useState(() => readFlag(VOICE_KEY, true))
  const [slow, setSlow] = useState(() => readFlag(RATE_KEY, false))
  const [handsFree, setHandsFree] = useState(false)
  const [consent, setConsent] = useState(false)
  const [pdfState, setPdfState] = useState<'idle' | 'working' | 'done' | 'error'>('idle')
  const [pdfError, setPdfError] = useState('')
  const [live, setLive] = useState<LiveState | null>(null)
  const [liveAvailable, setLiveAvailable] = useState(false)
  const [liveLevel, setLiveLevel] = useState(0)
  const [liveHeard, setLiveHeard] = useState('')
  const liveRef = useRef<LiveHandle | null>(null)
  const listenRef = useRef<ListeningHandle | null>(null)
  const busyRef = useRef(false)
  const startedRef = useRef(false)
  const stateRef = useRef({ values, current, history })
  useLayoutEffect(() => {
    stateRef.current = { values, current, history }
  }, [values, current, history])
  const sendRef = useRef<(message: string) => void>(() => undefined)

  const currentField: FormField | null = current ? template.fields.find((f) => f.id === current) ?? null : null
  const progress = progressOf(template, values)
  const lastAgent = [...history].reverse().find((h) => h.role === 'assistant')
  const lastUser = [...history].reverse().find((h) => h.role === 'user')

  useEffect(() => {
    saveGuidedSession({ key: formKey, values, current, history, done, updatedAt: Date.now() })
  }, [formKey, values, current, history, done])

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_KEY, voiceOn ? '1' : '0')
      localStorage.setItem(RATE_KEY, slow ? '1' : '0')
    } catch {
      return
    }
  }, [voiceOn, slow])

  const cardRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!done) cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [lastAgent?.at, done])

  useEffect(() => () => {
    cancelSpeech()
    stopListening()
  }, [])

  // tap-to-answer buttons, derived again when the asked field or values change (e.g. after PIN lookup)
  const options: ChoiceOption[] = currentField ? fieldOptions(currentField, values, lang) : []

  const listen = useCallback(() => {
    if (busyRef.current) return
    cancelSpeech()
    setHeard('')
    setNotice('')
    setNoticeDetail('')
    setPhase('listening')
    listenRef.current = startListening(
      locale,
      (transcript) => {
        listenRef.current = null
        setHeard(transcript)
        sendRef.current(transcript)
      },
      (message) => {
        listenRef.current = null
        setPhase('idle')
        setNotice(voiceErrorText(message, language))
        setShowKeyboard(true)
      },
      {
        expect: expectFor(template.fields.find((f) => f.id === stateRef.current.current)),
        onPartial: (text) => setHeard(text),
        onLevel: setLevel,
        onNothingHeard: (reason, detail) => {
          setNoticeDetail(detail ?? '')
          setPhase('idle')
          setHeard('')
          setNotice(nothingHeardText(reason, language))
          setShowKeyboard(true)
        },
        onTranscribing: () => setPhase('thinking'),
        onModelProgress: (p) => setHeard(voiceModelText(p, language)),
        onEnd: () => setPhase((p) => (p === 'listening' ? 'idle' : p)),
      },
    )
    if (!listenRef.current) setPhase('idle')
  }, [language, locale, template])

  const talk = useCallback(
    (text: string, pace = 1, thenListen = false) => {
      if (!voiceOn || !text) {
        setPhase('idle')
        return
      }
      setPhase('speaking')
      speak(
        text,
        locale,
        {
          onEnd: () => {
            setPhase('idle')
            if (thenListen) setTimeout(() => listen(), 250)
          },
          onError: () => setPhase('idle'),
        },
        pace * (slow ? 0.8 : 1),
      )
    },
    [listen, locale, slow, voiceOn],
  )

  const send = useCallback(
    async (message: string, opts: { start?: boolean; voice?: boolean; silent?: boolean } = {}) => {
      const text = message.trim()
      if (!text && !opts.start) return null
      if (busyRef.current) return null
      busyRef.current = true
      setPhase('thinking')
      const snapshot = stateRef.current
      const nextHistory: ChatLine[] = text ? [...snapshot.history, { role: 'user', text, at: Date.now() }] : snapshot.history
      if (text) setHistory(nextHistory)
      try {
        const turn = await agentTurn({
          key: formKey,
          values: snapshot.values,
          message: text,
          lang,
          current: snapshot.current,
          history: snapshot.history,
          start: opts.start,
          voice: opts.voice,
        })
        setOffline(Boolean(turn.offline))
        setValues(turn.values)
        setCurrent(turn.current)
        setDone(turn.done)
        // Name read back for a spelling check: open the text box so it can be typed instead.
        if (turn.intent === 'confirm_name' || turn.intent === 'spell_name') setShowKeyboard(true)
        setHistory([...nextHistory, { role: 'assistant', text: turn.text, at: Date.now() }])
        busyRef.current = false
        if (opts.silent) {
          // Live talk speaks the reply itself
          setPhase('idle')
          return turn
        }
        if (turn.exit) {
          talk(turn.speech, turn.pace)
          setTimeout(() => navigate('/'), 2500)
          return turn
        }
        talk(turn.speech, turn.pace, handsFree && !turn.done)
        return turn
      } catch {
        busyRef.current = false
        setPhase('idle')
        setNotice(ui.saveError)
        return null
      }
    },
    [formKey, handsFree, lang, navigate, talk, ui.saveError],
  )
  useLayoutEffect(() => {
    sendRef.current = (message: string) => void send(message, { voice: true })
  }, [send])

  // first visit: greet and ask the first question
  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    if (!saved || !saved.history.length) void send('', { start: true })
    else if (!saved.current && !saved.done) void send('', { start: true })
  }, [saved, send])

  // --- Live talk (Gemini Live): a natural, interruptible voice conversation -----------------
  useEffect(() => {
    let active = true
    void liveTalkAvailable().then((ok) => active && setLiveAvailable(ok))
    return () => {
      active = false
      liveRef.current?.stop()
    }
  }, [])

  // Changes made on screen during Talk live (typed answer, tapped option) go to the agent too.
  const liveEchoRef = useRef('')
  useEffect(() => {
    if (!liveRef.current) return
    const key = JSON.stringify([values, current])
    if (key === liveEchoRef.current) return
    liveEchoRef.current = key
    liveRef.current.sync({ values, current, done, history: history.map((h) => ({ role: h.role, text: h.text })) })
  }, [values, current, done, history])

  const startLive = async () => {
    cancelSpeech()
    stopListening()
    listenRef.current = null
    setPhase('idle')
    setNotice('')
    setLive('connecting')
    const snapshot = stateRef.current
    try {
      liveRef.current = await startLiveTalk({
        state: {
          form_key: formKey,
          language: lang === 'te' ? 'telugu' : lang === 'hi' ? 'hindi' : 'english',
          values: snapshot.values,
          current: snapshot.current,
          history: snapshot.history.map((h) => ({ role: h.role, text: h.text })),
          done,
        },
        onFormState: (next) => {
          // the agent saved an answer or moved on: show it
          liveEchoRef.current = JSON.stringify([next.values, next.current])
          setValues(next.values)
          setCurrent(next.current)
          setDone(next.done)
          setLiveHeard('')
          setHistory(next.history.map((h) => ({ role: h.role, text: h.text, at: Date.now() })))
        },
        onState: (state) => {
          setLive(state === 'ended' ? null : state)
          if (state === 'ended') {
            liveRef.current = null
            setLiveLevel(0)
            setNotice(ui.live.ended)
          }
          if (state === 'error') {
            liveRef.current?.stop()
            liveRef.current = null
            setLive(null)
            setNotice(ui.live.errConnect)
          }
        },
        onUserText: setLiveHeard,
        onLevel: setLiveLevel,
      })
    } catch (error) {
      liveRef.current = null
      setLive(null)
      const code = error instanceof LiveError ? error.code : 'LIVE_CONNECT'
      setNotice(code === 'LIVE_MIC' ? ui.live.errMic : code === 'LIVE_DISABLED' || code === 'LIVE_AGENT' ? ui.live.errOff : code === 'LIVE_BUSY' ? ui.live.errBusy : ui.live.errConnect)
      setNoticeDetail(error instanceof Error ? error.message.slice(0, 120) : '')
    }
  }

  const endLive = () => {
    liveRef.current?.stop()
    liveRef.current = null
    setLive(null)
    setLiveLevel(0)
  }

  const onMic = () => {
    if (live) endLive()
    if (phase === 'listening') {
      listenRef.current?.stop()
      stopListening()
      setPhase('idle')
      return
    }
    setHandsFree(true)
    listen()
  }

  const onTyped = (event: FormEvent) => {
    event.preventDefault()
    const value = typed
    setTyped('')
    void send(value)
  }

  const jumpTo = (field: FormField) => {
    cancelSpeech()
    setDone(false)
    setCurrent(field.id)
    setPdfState('idle')
    const lead = say('backTo', lang, { label: pick(field.labels, lang) })
    const q = questionFor(field, lang, values)
    const text = `${lead} ${q}`
    setHistory((h) => [...h, { role: 'assistant', text, at: Date.now() }])
    window.scrollTo({ top: 0, behavior: 'smooth' })
    talk(text, 1, handsFree)
  }

  const restart = () => {
    if (!window.confirm(ui.restartConfirm)) return
    cancelSpeech()
    clearGuidedSession(formKey)
    setValues({})
    setCurrent(null)
    setHistory([])
    setDone(false)
    setConsent(false)
    setPdfState('idle')
    busyRef.current = false
    setTimeout(() => void send('', { start: true }), 50)
  }

  const download = async () => {
    setPdfState('working')
    setPdfError('')
    const fileName = `${template.key}-filled-${new Date().toISOString().slice(0, 10)}.pdf`
    const makeOnDevice = async () => {
      const { buildFormPdf, savePdf } = await import('../lib/pdf')
      const blob = await buildFormPdf({
        template,
        values,
        lang,
        nextSteps: template.next_steps?.[lang] ?? template.next_steps?.en,
        consentText: uiCopy.English.guided.consent,
        draftNote: uiCopy.English.guided.draftNote,
      })
      await savePdf(blob, fileName)
    }
    try {
      try {
        await makeOnDevice()
      } catch (first) {
        if (String(first).includes('APP_TOO_OLD')) throw first
        // one retry covers a module that was still loading (slow network / first run)
        console.error('pdf_first_attempt_failed', first)
        await new Promise((resolve) => setTimeout(resolve, 800))
        try {
          await makeOnDevice()
        } catch (second) {
          // last resort: simpler PDF made by the server (English letters only)
          console.error('pdf_device_failed', second)
          const { downloadServerPdf } = await import('../lib/forms')
          await downloadServerPdf(template.key, values, fileName)
        }
      }
      setPdfState('done')
      talk(ui.downloaded)
    } catch (error) {
      console.error('pdf_failed', error)
      const message = error instanceof Error ? error.message : String(error)
      setPdfError(message.includes('APP_TOO_OLD') ? ui.appTooOld : message)
      setPdfState('error')
    }
  }

  const missing = missingRequired(template, values)
  const canDownload = done && missing.length === 0 && consent

  return (
    <div className="mx-auto max-w-3xl px-4 pb-32 pt-4 sm:pt-8">
      {/* title + progress */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-brand">{pick(template.title, lang)}</p>
          <p className="mt-0.5 text-sm text-muted">
            {done ? ui.reviewTitle : fillCopy(ui.step, { n: Math.min(progress.filled + 1, progress.total), total: progress.total })}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <IconToggle on={voiceOn} onClick={() => { if (voiceOn) cancelSpeech(); setVoiceOn(!voiceOn) }} label={voiceOn ? ui.voiceOn : ui.voiceOff} icon={voiceOn ? Volume2 : VolumeX} />
          <IconToggle on={slow} onClick={() => setSlow(!slow)} label={slow ? ui.slower : ui.normal} icon={Gauge} />
        </div>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-success transition-all duration-500" style={{ width: `${progress.percent}%` }} />
      </div>

      {offline && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-warning">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" /> {ui.offline}
        </p>
      )}

      {/* the agent speaking */}
      <section ref={cardRef} className="mt-5 scroll-mt-20 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-7" aria-live="polite">
        <div className="flex items-center gap-2 text-sm font-medium text-muted">
          <span className={`grid h-8 w-8 place-items-center rounded-full ${phase === 'speaking' ? 'bg-brand text-white' : 'bg-brand-soft text-brand'}`}>
            {phase === 'thinking' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
          </span>
          {ui.agent}
          {phase === 'thinking' && <span className="text-brand">· {ui.thinking}</span>}
        </div>
        <p className="mt-3 text-xl leading-relaxed text-ink sm:text-2xl">
          {lastAgent?.text ?? '…'}
        </p>
        {lastUser && (
          <p className="mt-4 rounded-2xl bg-canvas px-4 py-2 text-base text-muted">
            <span className="font-medium text-ink">{ui.you}:</span> {lastUser.text}
          </p>
        )}
      </section>

      {!done && (
        <>
          {/* tap answers */}
          {options.length > 0 && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  disabled={phase === 'thinking'}
                  onClick={() => void send(option.label)}
                  className={`min-h-14 rounded-2xl border-2 px-4 py-3 text-left text-lg font-medium transition-colors disabled:opacity-50 ${
                    currentField && values[currentField.id] === option.value
                      ? 'border-brand bg-brand-soft text-brand'
                      : 'border-line bg-surface text-ink hover:border-brand hover:bg-brand-soft'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}

          {/* Live talk: natural conversation, interruptible */}
          {live ? (
            <LivePanel state={live} level={liveLevel} heard={liveHeard} copy={ui.live} onEnd={endLive} />
          ) : (
          <>
          {/* big microphone */}
          <div className="mt-6 flex flex-col items-center">
            <button
              type="button"
              onClick={onMic}
              disabled={phase === 'thinking'}
              aria-label={phase === 'listening' ? ui.stop : ui.speak}
              className={`relative grid h-28 w-28 place-items-center rounded-full text-white shadow-lg transition-transform active:scale-95 disabled:opacity-60 ${
                phase === 'listening' ? 'bg-danger' : 'bg-brand hover:bg-brand-hover'
              }`}
            >
              {phase === 'listening' && <span className="absolute inset-0 animate-ping rounded-full bg-danger/40" aria-hidden="true" />}
              <Mic className="relative h-12 w-12" aria-hidden="true" />
            </button>
            {phase === 'listening' && <LevelBar level={level} />}
            <p className="mt-3 text-lg font-medium text-ink">{phase === 'listening' ? ui.listening : ui.speak}</p>
            {phase === 'listening' && heard && <p className="mt-1 text-base text-muted">“{heard}”</p>}
            {notice && <p className="mt-2 max-w-md text-center text-sm text-danger">{notice}</p>}
            {notice && noticeDetail && <p className="mt-1 text-center text-[10px] text-muted">({noticeDetail})</p>}
            {liveAvailable && (
              <button
                type="button"
                onClick={() => void startLive()}
                className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-brand bg-brand-soft px-5 text-base font-semibold text-brand hover:bg-brand hover:text-white"
              >
                <AudioLines className="h-5 w-5" aria-hidden="true" /> {ui.live.start}
              </button>
            )}
          </div>
          </>
          )}

          {/* typing */}
          {showKeyboard || !('MediaRecorder' in window) || (currentField && ['mobile_in', 'pincode', 'aadhaar', 'number', 'email', 'pan', 'ifsc'].includes(currentField.kind)) ? (
            <form onSubmit={onTyped} className="mt-5 flex gap-2">
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={ui.typeAnswer}
                inputMode={currentField && ['mobile_in', 'pincode', 'aadhaar', 'number'].includes(currentField.kind) ? 'numeric' : currentField?.kind === 'email' ? 'email' : 'text'}
                className="min-h-14 flex-1 rounded-2xl border-2 border-line bg-surface px-4 text-lg text-ink outline-none focus:border-brand"
                aria-label={ui.typeAnswer}
                autoFocus={showKeyboard}
              />
              <button type="submit" disabled={!typed.trim() || phase === 'thinking'} className="grid min-h-14 min-w-14 place-items-center rounded-2xl bg-brand px-4 text-white disabled:opacity-50" aria-label={ui.send}>
                <Send className="h-6 w-6" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <div className="mt-4 flex justify-center">
              <button type="button" onClick={() => setShowKeyboard(true)} className="inline-flex min-h-12 items-center gap-2 rounded-xl px-4 text-base text-muted hover:bg-brand-soft hover:text-ink">
                <Keyboard className="h-5 w-5" aria-hidden="true" /> {ui.typeAnswer}
              </button>
            </div>
          )}

          {/* helper actions */}
          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Helper icon={CircleHelp} label={ui.why} onClick={() => void send(lang === 'te' ? 'ఎందుకు' : lang === 'hi' ? 'क्यों' : 'why')} disabled={phase === 'thinking' || !currentField} />
            <Helper icon={Repeat2} label={ui.repeat} onClick={() => lastAgent && talk(lastAgent.text)} disabled={!lastAgent} />
            <Helper icon={ArrowLeft} label={ui.back} onClick={() => void send(lang === 'te' ? 'వెనక్కి' : lang === 'hi' ? 'पीछे' : 'go back')} disabled={phase === 'thinking' || progress.filled === 0} />
            {currentField && !isRequired(currentField, values) ? (
              <Helper icon={SkipForward} label={ui.skip} onClick={() => void send(lang === 'te' ? 'వదిలేయి' : lang === 'hi' ? 'छोड़ो' : 'skip')} disabled={phase === 'thinking'} />
            ) : (
              <Helper icon={LogOut} label={ui.exit} onClick={() => { cancelSpeech(); navigate('/') }} />
            )}
          </div>
        </>
      )}

      {/* review */}
      <ReviewList template={template} values={values} lang={lang} onEdit={jumpTo} done={done} emptyLabel={ui.empty} editLabel={ui.edit} hint={ui.reviewHint} title={ui.reviewTitle} />

      {done && (
        <section className="mt-6 rounded-3xl border border-line bg-surface p-5 sm:p-7">
          {missing.length > 0 ? (
            <button type="button" onClick={() => jumpTo(missing[0])} className="w-full rounded-2xl bg-amber-50 px-4 py-3 text-left text-base text-warning">
              {pick(missing[0].labels, lang)} — {ui.empty}
            </button>
          ) : (
            <>
              <label className="flex cursor-pointer items-start gap-3 text-base text-ink">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-6 w-6 shrink-0 accent-brand" />
                <span>{ui.consent}</span>
              </label>
              <button
                type="button"
                onClick={() => void download()}
                disabled={!canDownload || pdfState === 'working'}
                className="mt-5 inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-success px-6 text-xl font-semibold text-white shadow disabled:opacity-40"
              >
                {pdfState === 'working' ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> : <Download className="h-6 w-6" aria-hidden="true" />}
                {pdfState === 'working' ? ui.downloading : ui.download}
              </button>
              {pdfState === 'done' && (
                <p className="mt-3 flex items-center gap-2 text-base font-medium text-success">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> {ui.downloaded}
                </p>
              )}
              {pdfState === 'error' && (
                <p className="mt-3 text-base text-danger">
                  {ui.saveError}
                  {pdfError && <span className="mt-1 block text-sm text-ink">{pdfError}</span>}
                </p>
              )}
              <p className="mt-3 text-sm text-muted">{ui.draftNote}</p>
            </>
          )}

          {(template.next_steps?.[lang] ?? template.next_steps?.en)?.length ? (
            <div className="mt-6">
              <h2 className="text-lg font-semibold text-ink">{ui.nextSteps}</h2>
              <ol className="mt-2 list-decimal space-y-2 pl-6 text-base leading-relaxed text-ink">
                {(template.next_steps?.[lang] ?? template.next_steps?.en ?? []).map((step) => <li key={step}>{step}</li>)}
              </ol>
            </div>
          ) : null}
          <div className="mt-6 flex flex-wrap gap-2">
            {template.source_url && (
              <a href={template.source_url} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-line px-4 text-base text-ink hover:bg-brand-soft">
                <ExternalLink className="h-5 w-5" aria-hidden="true" /> {ui.official}
              </a>
            )}
            <Link to="/fill" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-line px-4 text-base text-ink hover:bg-brand-soft">
              {ui.startOver}
            </Link>
          </div>
        </section>
      )}

      <div className="mt-8 flex justify-center">
        <button type="button" onClick={restart} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm text-muted hover:text-danger">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> {ui.restart}
        </button>
      </div>
    </div>
  )
}

function IconToggle({ on, onClick, label, icon: Icon }: { on: boolean; onClick: () => void; label: string; icon: typeof Mic }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} title={label} aria-label={label} className={`grid h-11 w-11 place-items-center rounded-xl border ${on ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-surface text-muted'}`}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  )
}

function Helper({ icon: Icon, label, onClick, disabled }: { icon: typeof Mic; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 text-base font-medium text-ink hover:bg-brand-soft disabled:opacity-40">
      <Icon className="h-5 w-5 text-brand" aria-hidden="true" /> {label}
    </button>
  )
}

function ReviewList({
  template,
  values,
  lang,
  onEdit,
  done,
  emptyLabel,
  editLabel,
  hint,
  title,
}: {
  template: ReturnType<typeof findTemplate>
  values: Values
  lang: ReturnType<typeof toLang>
  onEdit: (field: FormField) => void
  done: boolean
  emptyLabel: string
  editLabel: string
  hint: string
  title: string
}) {
  const fields = visibleFields(template, values).filter((f) => f.kind !== 'consent')
  if (!done) return null
  const shown = fields
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="text-sm text-muted">{hint}</p>
      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {shown.map((field) => (
          <li key={field.id}>
            <button type="button" onClick={() => onEdit(field)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-brand-soft">
              <span className="min-w-0">
                <span className="block text-sm text-muted">{pick(field.labels, lang)}</span>
                <span className={`block break-words text-lg ${values[field.id] ? 'font-medium text-ink' : 'text-muted'}`}>
                  {values[field.id] ? displayValue(field, values[field.id], lang) : emptyLabel}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-sm text-brand">
                <Pencil className="h-4 w-4" aria-hidden="true" /> {editLabel}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function LivePanel({ state, level, heard, copy, onEnd }: {
  state: LiveState
  level: number
  heard: string
  copy: { hint: string; end: string; connecting: string; listening: string; thinking: string; speaking: string; you: string }
  onEnd: () => void
}) {
  const label = state === 'connecting' ? copy.connecting : state === 'thinking' ? copy.thinking : state === 'speaking' ? copy.speaking : copy.listening
  const tone = state === 'speaking' ? 'bg-brand' : state === 'thinking' ? 'bg-amber-500' : state === 'connecting' ? 'bg-muted' : 'bg-success'
  const ring = state === 'listening' ? 1 + Math.min(0.35, level * 0.6) : 1
  return (
    <div className="mt-6 flex flex-col items-center" aria-live="polite">
      <div className="relative grid h-36 w-36 place-items-center">
        <span className={`absolute inset-0 rounded-full ${tone} opacity-20 transition-transform duration-100`} style={{ transform: `scale(${ring})` }} aria-hidden="true" />
        {state === 'speaking' && <span className={`absolute inset-2 animate-ping rounded-full ${tone} opacity-25`} aria-hidden="true" />}
        <span className={`relative grid h-28 w-28 place-items-center rounded-full text-white shadow-lg ${tone}`}>
          <AudioLines className={`h-12 w-12 ${state === 'connecting' || state === 'thinking' ? 'animate-pulse' : ''}`} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-lg font-semibold text-ink">{label}</p>
      {heard && state === 'listening' && (
        <p className="mt-1 max-w-md text-center text-base text-muted">
          {copy.you}: “{heard}”
        </p>
      )}
      <p className="mt-2 max-w-md text-center text-sm text-muted">{copy.hint}</p>
      <button
        type="button"
        onClick={onEnd}
        className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-danger px-5 text-base font-semibold text-white hover:opacity-90"
      >
        <PhoneOff className="h-5 w-5" aria-hidden="true" /> {copy.end}
      </button>
    </div>
  )
}
