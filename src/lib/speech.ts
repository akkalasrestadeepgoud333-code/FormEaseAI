import { Capacitor } from '@capacitor/core'
import { SpeechRecognition } from '@capacitor-community/speech-recognition'
import { TextToSpeech } from '@capacitor-community/text-to-speech'
import { API_BASE } from './api'
import { preloadLocalWhisper, transcribeLocally } from './localWhisper'
import { digitsFrom } from '../../shared/forms/parse'

type SpeechResult = { isFinal: boolean; 0: { transcript: string } }
type SpeechRecognitionEventLike = {
  resultIndex: number
  results: ArrayLike<SpeechResult>
}
type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onstart: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike
  webkitSpeechRecognition?: new () => SpeechRecognitionLike
}

type RecordingSession = {
  recorder: MediaRecorder
  stream: MediaStream
  language: string
  onResult: (text: string) => void
  onError: (message: string) => void
  handlers: SpeechHandlers
  chunks: Blob[]
  cleanupAudio: () => void
  heardVoice?: boolean
  loudest?: number
}

type RecognitionSession = {
  recognition: SpeechRecognitionLike
  finish: (emitResult: boolean) => void
}

type NativeRecognitionSession = {
  latest: string
  finish: (emitResult: boolean) => void
}

export type ListeningHandle = { stop: () => void }

export type SpeechHandlers = {
  onStart?: () => void
  onEnd?: () => void
  onError?: (message: string) => void
  onTranscribing?: () => void
  onFallback?: () => void
  onPartial?: (text: string) => void
  /** Microphone loudness 0–1 while listening, so people can see the mic hears them. */
  onLevel?: (level: number) => void
  /** The on-device voice model is downloading (first use only), 0–100. */
  onModelProgress?: (percent: number) => void
  /**
   * What answer is expected, so the agent knows when the person has finished their turn
   * (like LiveKit's turn detection): it keeps listening through pauses inside a phone or Aadhaar
   * number ("6303 … 22 … 96") and answers quickly once all the digits are there.
   */
  expect?: { digits?: number; long?: boolean }
  /** Listening ended without any words. */
  onNothingHeard?: (reason: 'silent' | 'unclear' | 'quota', detail?: string) => void
}

type LevelMeter = {
  /** Stops the meter and returns the backup recording (null if nothing usable). */
  stop: () => Promise<Blob | null>
  /** Loudest level seen so far, 0–1. */
  peak: () => number
}

/**
 * Reads the microphone loudness in parallel with the browser's speech recognition (for the
 * on-screen bar) and keeps a backup recording. If the browser's recogniser returns no words
 * even though the mic clearly heard speech (this happens in Microsoft Edge), the backup is
 * sent to the free Whisper model instead, so the person does not have to repeat themselves.
 */
function startLevelMeter(onLevel?: (level: number) => void): LevelMeter {
  if (!navigator.mediaDevices?.getUserMedia) return { stop: async () => null, peak: () => 0 }
  let stopped = false
  let stream: MediaStream | null = null
  let context: AudioContext | null = null
  let recorder: MediaRecorder | null = null
  const chunks: Blob[] = []
  let frame = 0
  let loudest = 0
  void navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then((media) => {
    if (stopped) {
      media.getTracks().forEach((t) => t.stop())
      return
    }
    stream = media
    try {
      if (typeof MediaRecorder !== 'undefined') {
        const mimeType = pickMimeType()
        recorder = new MediaRecorder(media, mimeType ? { mimeType } : undefined)
        recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data) }
        recorder.start(250)
      }
    } catch {
      recorder = null
    }
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    context = new AudioCtx()
    void context.resume().catch(() => undefined)
    const analyser = context.createAnalyser()
    analyser.fftSize = 512
    context.createMediaStreamSource(media).connect(analyser)
    const data = new Uint8Array(analyser.fftSize)
    const tick = () => {
      if (stopped) return
      analyser.getByteTimeDomainData(data)
      let peak = 0
      for (const v of data) peak = Math.max(peak, Math.abs(v - 128))
      const level = Math.min(1, peak / 64)
      loudest = Math.max(loudest, level)
      onLevel?.(level)
      frame = requestAnimationFrame(tick)
    }
    tick()
  }).catch(() => onLevel?.(0))
  return {
    peak: () => loudest,
    stop: () => {
      stopped = true
      cancelAnimationFrame(frame)
      onLevel?.(0)
      const closeAll = () => {
        stream?.getTracks().forEach((t) => t.stop())
        void context?.close().catch(() => undefined)
      }
      const active = recorder
      if (!active || active.state === 'inactive') {
        closeAll()
        return Promise.resolve(chunks.length ? new Blob(chunks, { type: active?.mimeType || 'audio/webm' }) : null)
      }
      return new Promise((resolve) => {
        active.onstop = () => {
          closeAll()
          resolve(chunks.length ? new Blob(chunks, { type: active.mimeType || 'audio/webm' }) : null)
        }
        try { active.stop() } catch { closeAll(); resolve(null) }
      })
    },
  }
}

/** The mic picked up something louder than room noise (level is 0–1). */
const HEARD_VOICE_LEVEL = 0.12

/** Microsoft Edge's online recogniser is reliable in single-sentence mode. */
/** How long to wait after the last word before treating the answer as finished (ms). */
function endOfTurnDelay(preview: string, settled: boolean, expect?: SpeechHandlers['expect']): number {
  if (expect?.digits) {
    const count = digitsFrom(preview).length
    if (count >= expect.digits) return 600 // all digits are there: answer right away
    if (count > 0) return 4000 // mid-number pause: keep listening for the rest
  }
  const base = settled ? 1200 : 2200
  return expect?.long ? base + 600 : base
}

function isEdge(): boolean {
  return /Edg\//.test(navigator.userAgent)
}

const SPEECH_VOLUME_KEY = 'formease_speech_volume'
const SPEECH_RATE_KEY = 'formease_speech_rate'

let activeRecognition: RecognitionSession | null = null
let activeRecording: RecordingSession | null = null
let activeNativeRecognition: NativeRecognitionSession | null = null
const ttsInstallPrompted: Record<string, boolean> = {}

function clampVolume(value: number) {
  if (!Number.isFinite(value)) return 1
  return Math.min(1, Math.max(0, value))
}

function loadSpeechVolume() {
  try {
    const stored = Number(localStorage.getItem(SPEECH_VOLUME_KEY))
    return stored > 0 ? clampVolume(stored) : 1
  } catch {
    return 1
  }
}

let speechVolume = loadSpeechVolume()

function clampRate(value: number) {
  if (!Number.isFinite(value)) return 1
  return Math.min(1.3, Math.max(0.7, value))
}

function loadSpeechRate() {
  try {
    const stored = Number(localStorage.getItem(SPEECH_RATE_KEY))
    return stored > 0 ? clampRate(stored) : 1
  } catch {
    return 1
  }
}

let speechRate = loadSpeechRate()

function normalizeLanguage(value: string) {
  const language = value.toLowerCase()
  if (language.startsWith('te') || language.includes('telugu')) return 'telugu'
  if (language.startsWith('hi') || language.includes('hindi')) return 'hindi'
  return 'english'
}

function matchesExpectedScript(locale: string, text: string) {
  const language = normalizeLanguage(locale)
  if (language === 'telugu') return /[\u0C00-\u0C7F]/.test(text)
  if (language === 'hindi') return /[\u0900-\u097F]/.test(text)
  return true
}

function audioExtension(mime: string) {
  if (mime.includes('mp4')) return 'm4a'
  if (mime.includes('ogg')) return 'ogg'
  return 'webm'
}

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return ''
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ]
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? ''
}

export function getSpeechVolume() {
  return speechVolume
}

export function setSpeechVolume(value: number) {
  speechVolume = clampVolume(value)
  try {
    localStorage.setItem(SPEECH_VOLUME_KEY, String(speechVolume))
  } catch {
    return
  }
}

export function getSpeechRate() {
  return speechRate
}

export function setSpeechRate(value: number) {
  speechRate = clampRate(value)
  try {
    localStorage.setItem(SPEECH_RATE_KEY, String(speechRate))
  } catch {
    return
  }
}

export async function transcribeAudioFile(file: File, language: string) {
  const body = new FormData()
  body.append('file', file)
  body.append('language', normalizeLanguage(language))

  const response = await fetch(`${API_BASE}/api/speech/transcribe`, {
    method: 'POST',
    credentials: 'include',
    body,
  })

  if (!response.ok) {
    const failure = await response.clone().json().catch(() => ({ detail: '' })) as { detail?: string }
    if (/4006|daily free allocation|neurons/i.test(failure.detail ?? '')) throw new Error(VOICE_ERRORS.quota)
    if (response.status >= 500) {
      throw new Error('Speech service is unavailable right now')
    }
    const detail = await response.json().catch(() => ({ detail: '' })) as { detail?: string }
    throw new Error(detail.detail || 'Voice note could not be read')
  }

  const data = (await response.json()) as { text: string; engine: string }
  return data.text
}

const SERVER_VOICE_OFF_KEY = 'formease_server_voice_off_until'
const BROWSER_RECOGNITION_FAILS_KEY = 'formease_browser_recognition_fails'

function serverVoiceOff(): boolean {
  try {
    return Number(localStorage.getItem(SERVER_VOICE_OFF_KEY)) > Date.now()
  } catch {
    return false
  }
}

function markServerVoiceOff() {
  try {
    // Try the server again in 3 hours (its free allowance resets daily at 5:30 AM IST).
    localStorage.setItem(SERVER_VOICE_OFF_KEY, String(Date.now() + 3 * 60 * 60 * 1000))
  } catch {
    return
  }
}

/** The browser's own recogniser heard voice but gave no words (seen in Microsoft Edge). */
function browserRecognitionUnreliable(locale = 'english'): boolean {
  // Microsoft Edge's free recogniser mishears Indian English badly ("PAN card" → "Fan Cut",
  // "Aadhaar card" → "other cut"). Whisper understands Indian accents far better, so Edge on a
  // computer records the voice and uses Whisper (server while its free allowance lasts, else on-device).
  // (Telugu and Hindi stay on Edge's own recogniser: the small on-device Whisper is weak in those.)
  if (isEdge() && !Capacitor.isNativePlatform() && normalizeLanguage(locale) === 'english') return true
  try {
    return Number(localStorage.getItem(BROWSER_RECOGNITION_FAILS_KEY)) >= 1
  } catch {
    return false
  }
}

function noteBrowserRecognition(worked: boolean) {
  try {
    if (worked) localStorage.removeItem(BROWSER_RECOGNITION_FAILS_KEY)
    else localStorage.setItem(BROWSER_RECOGNITION_FAILS_KEY, String(Number(localStorage.getItem(BROWSER_RECOGNITION_FAILS_KEY) || 0) + 1))
  } catch {
    return
  }
}

/**
 * Turns a voice recording into text. Uses the server's Whisper model while its free daily
 * allowance lasts, and otherwise the free on-device Whisper model, so voice never stops working.
 */
async function transcribeRecording(blob: Blob, locale: string, handlers: SpeechHandlers): Promise<string> {
  const language = normalizeLanguage(locale) as 'english' | 'telugu' | 'hindi'
  if (!serverVoiceOff()) {
    try {
      const file = new File([blob], `formease-${language}.${audioExtension(blob.type)}`, { type: blob.type })
      return await transcribeAudioFile(file, language)
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (message.includes(VOICE_ERRORS.quota)) markServerVoiceOff()
      // Any server problem: fall through to the on-device model.
    }
  }
  return transcribeLocally(blob, language, handlers.onModelProgress)
}

function notifySpeechError(
  onError: (message: string) => void,
  handlers: SpeechHandlers,
  message: string,
) {
  onError(message)
  handlers.onError?.(message)
}

// Stable codes the screens translate into the person's language (see voiceErrorText in uiCopy.ts).
export const VOICE_ERRORS = {
  quota: 'VOICE_QUOTA',
  browser: 'VOICE_BROWSER',
  mic: 'VOICE_MIC',
} as const

function friendlySpeechError(message: string): string {
  if (message.includes(VOICE_ERRORS.quota)) return VOICE_ERRORS.quota
  if (/permission|denied|not allowed/i.test(message)) return 'Microphone access was blocked. Allow microphone access, or type instead.'
  if (/network|failed to fetch|offline/i.test(message)) return 'Voice input could not reach the service. Please try again or type instead.'
  if (/unavailable|could not be read|no speech|no voice/i.test(message)) return message
  return 'Voice input could not be completed. Please try again or type instead.'
}

function hasBrowserRecognition() {
  const speechWindow = window as SpeechWindow
  // Brave exposes the speech API but blocks Google's free speech service, so it always fails.
  if ((navigator as Navigator & { brave?: unknown }).brave) return false
  return Boolean(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition)
}

export function stopListening() {
  if (activeNativeRecognition) {
    const session = activeNativeRecognition
    activeNativeRecognition = null
    void SpeechRecognition.stop()
      .catch(() => undefined)
      .then(() => new Promise((resolve) => window.setTimeout(resolve, 750)))
      .then(() => session.finish(true))
    return false
  }
  if (activeRecording) {
    const session = activeRecording
    activeRecording = null
    if (session.recorder.state !== 'inactive') session.recorder.stop()
    return true
  }
  if (!activeRecognition) return false
  const session = activeRecognition
  activeRecognition = null
  try {
    session.recognition.stop()
  } catch {
    return false
  }
  return false
}

function startBrowserRecognition(
  locale: string,
  onResult: (text: string) => void,
  onError: (message: string) => void,
  handlers: SpeechHandlers = {},
): ListeningHandle | null {
  if (!hasBrowserRecognition()) {
    const message = 'Voice input is not supported in this browser. Please type instead.'
    notifySpeechError(onError, handlers, message)
    return null
  }

  const speechWindow = window as SpeechWindow
  const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
  if (!Recognition) return null

  const recognition = new Recognition()
  let finalText = ''
  // Words shown on screen so far (final + not-yet-final). Kept so that tapping stop never loses them.
  let lastPreview = ''
  let processedResults = 0
  let finished = false
  let silenceTimer: ReturnType<typeof setTimeout> | null = null

  const meter = startLevelMeter(handlers.onLevel)
  // The browser's speech service failed (offline, blocked, language missing): Whisper takes over.
  let serviceFailed = false
  let stoppedByUser = false
  const finish = (emitResult: boolean) => {
    if (finished) return
    finished = true
    // stopListening() clears activeRecognition before stopping: that means the person tapped stop.
    if (activeRecognition?.recognition !== recognition) stoppedByUser = true
    if (silenceTimer) clearTimeout(silenceTimer)
    if (activeRecognition?.recognition === recognition) activeRecognition = null
    // Chrome often keeps words "not final" until a pause; if the person stops first, use what was shown.
    const transcript = (finalText.trim() || lastPreview).trim()
    const recording = meter.stop()
    if (emitResult && transcript) {
      noteBrowserRecognition(true)
      onResult(transcript)
      handlers.onEnd?.()
      return
    }
    if (!emitResult) {
      handlers.onEnd?.()
      return
    }
    const heardVoice = meter.peak() >= HEARD_VOICE_LEVEL
    if (serviceFailed && !heardVoice && !stoppedByUser) {
      // Nothing useful was recorded yet: listen again, this time straight into Whisper.
      handlers.onFallback?.()
      void recording.catch(() => undefined)
      startMediaRecording(locale, onResult, onError, handlers)
      return
    }
    if (!heardVoice) {
      // The microphone itself stayed silent: wrong input device or muted mic.
      handlers.onNothingHeard?.(meter.peak() < 0.02 ? 'silent' : 'unclear', `browser peak ${meter.peak().toFixed(2)}`)
      handlers.onEnd?.()
      return
    }
    // The mic heard speech but the browser returned no words: read the backup recording instead.
    noteBrowserRecognition(false)
    handlers.onTranscribing?.()
    void recording
      .then((blob) => {
        if (!blob || blob.size < 1500) throw new Error('empty')
        return transcribeRecording(blob, locale, handlers)
      })
      .then((text) => {
        if (text.trim()) onResult(text.trim())
        else handlers.onNothingHeard?.('unclear', `backup empty, peak ${meter.peak().toFixed(2)}`)
      })
      .catch((error: unknown) => handlers.onNothingHeard?.('unclear', `backup failed: ${error instanceof Error ? error.message : String(error)}`))
      .finally(() => handlers.onEnd?.())
  }

  activeRecognition = { recognition, finish }
  recognition.lang = locale
  recognition.continuous = !isEdge()
  recognition.interimResults = true
  recognition.onresult = (event) => {
    let interim = ''
    const startIndex = Math.max(event.resultIndex, processedResults)
    for (let index = startIndex; index < event.results.length; index += 1) {
      const result = event.results[index]
      const transcript = result[0]?.transcript ?? ''
      if (result.isFinal) finalText += `${transcript} `
      else interim += `${transcript} `
    }
    processedResults = event.results.length
    const preview = `${finalText}${interim}`.trim()
    if (preview) {
      lastPreview = preview
      handlers.onPartial?.(preview)
    }
    // Send automatically once the person pauses, so nobody has to tap the mic again.
    if (silenceTimer) clearTimeout(silenceTimer)
    if (preview) {
      silenceTimer = setTimeout(() => {
        if (!finished) {
          if (!finalText.trim()) finalText = preview
          recognition.stop()
        }
      }, endOfTurnDelay(preview, Boolean(finalText.trim() && !interim.trim()), handlers.expect))
    }
  }
  recognition.onerror = (event) => {
    if (event.error === 'no-speech' || event.error === 'aborted') return
    const micProblem = event.error === 'not-allowed' || event.error === 'audio-capture'
    if (!micProblem && typeof MediaRecorder !== 'undefined') {
      // Speech service problem, not a microphone problem: switch to Whisper instead of failing.
      serviceFailed = true
      noteBrowserRecognition(false)
      return
    }
    const friendly =
      event.error === 'network'
        ? VOICE_ERRORS.browser
        : event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? VOICE_ERRORS.mic
        : event.error === 'audio-capture'
          ? 'No microphone was found. Connect a microphone, or type instead.'
          : event.error === 'language-not-supported'
            ? 'This language is not supported by device voice input. Try English, or type instead.'
            : `Voice input failed: ${event.error}. Please try again or type instead.`
    notifySpeechError(onError, handlers, friendly)
  }
  recognition.onstart = () => handlers.onStart?.()
  recognition.onend = () => finish(true)

  try {
    recognition.start()
  } catch (error) {
    finished = true
    if (activeRecognition?.recognition === recognition) activeRecognition = null
    void meter.stop()
    if (typeof MediaRecorder !== 'undefined') {
      noteBrowserRecognition(false)
      handlers.onFallback?.()
      return startMediaRecording(locale, onResult, onError, handlers)
    }
    const message = error instanceof Error ? error.message : 'Voice input could not start'
    notifySpeechError(onError, handlers, `${message}. Please type instead.`)
    return null
  }
  return { stop: () => { stoppedByUser = true; if (!finished) recognition.stop() } }
}

function startMediaRecording(
  locale: string,
  onResult: (text: string) => void,
  onError: (message: string) => void,
  handlers: SpeechHandlers = {},
): ListeningHandle | null {
  const language = normalizeLanguage(locale)
  let stream: MediaStream | null = null
  let recorder: MediaRecorder | null = null
  let audioContext: AudioContext | null = null
  let animationFrame = 0
  let maxTimer = 0

  if (
    typeof MediaRecorder === 'undefined' ||
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    const message = 'Voice input is not supported in this browser. Please type instead.'
    notifySpeechError(onError, handlers, message)
    handlers.onEnd?.()
    return null
  }

  const cleanupAudio = () => {
    if (animationFrame) cancelAnimationFrame(animationFrame)
    animationFrame = 0
    if (maxTimer) window.clearTimeout(maxTimer)
    maxTimer = 0
    if (audioContext) void audioContext.close().catch(() => undefined)
    audioContext = null
  }

  const fail = (message: string) => {
    stream?.getTracks().forEach((track) => track.stop())
    activeRecording = null
    cleanupAudio()
    notifySpeechError(onError, handlers, message)
    handlers.onEnd?.()
  }

  navigator.mediaDevices
    .getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
    })
    .then((granted) => {
      stream = granted
      const mimeType = pickMimeType()
      recorder = new MediaRecorder(granted, mimeType ? { mimeType } : undefined)
      const session: RecordingSession = {
        recorder,
        stream: granted,
        language,
        onResult,
        onError,
        handlers,
        chunks: [],
        cleanupAudio,
      }
      activeRecording = session

      const AudioContextClass =
        window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (AudioContextClass) {
        audioContext = new AudioContextClass()
        void audioContext.resume().catch(() => undefined)
        const source = audioContext.createMediaStreamSource(granted)
        const analyser = audioContext.createAnalyser()
        analyser.fftSize = 1024
        source.connect(analyser)
        const samples = new Uint8Array(analyser.fftSize)
        session.heardVoice = false
        // Recording can't see the words yet, so allow longer pauses for numbers and addresses.
        const silenceLimit = handlers.expect?.digits ? 2200 : handlers.expect?.long ? 1600 : 1000
        let speechStarted = false
        let lastVoiceAt = Date.now()
        const monitor = () => {
          if (activeRecording !== session || recorder?.state !== 'recording') return
          analyser.getByteTimeDomainData(samples)
          let sum = 0
          for (const sample of samples) {
            const value = (sample - 128) / 128
            sum += value * value
          }
          const level = Math.sqrt(sum / samples.length)
          handlers.onLevel?.(Math.min(1, level * 6))
          session.loudest = Math.max(session.loudest ?? 0, level)
          if (level > 0.012) session.heardVoice = true
          if (level > 0.02) {
            speechStarted = true
            lastVoiceAt = Date.now()
          } else if (speechStarted && Date.now() - lastVoiceAt > silenceLimit) {
            stopListening()
            return
          }
          animationFrame = requestAnimationFrame(monitor)
        }
        animationFrame = requestAnimationFrame(monitor)
      }

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) session.chunks.push(event.data)
      }
      recorder.onerror = () => fail('Voice recording failed. Please try again or type instead.')
      recorder.onstop = () => {
        granted.getTracks().forEach((track) => track.stop())
        if (activeRecording === session) activeRecording = null
        session.cleanupAudio()
        const type = recorder?.mimeType || mimeType || 'audio/webm'
        handlers.onLevel?.(0)
        if (session.chunks.length === 0 || session.heardVoice === false) {
          activeRecording = null
          // Truly zero sound = muted/wrong mic. Some room noise but no speech = the person just didn't talk.
          const micDead = (session.loudest ?? 0) < 0.002
          handlers.onNothingHeard?.(micDead ? 'silent' : 'unclear', `level ${(session.loudest ?? 0).toFixed(3)}`)
          handlers.onEnd?.()
          return
        }
        handlers.onTranscribing?.()
        void transcribeRecording(new Blob(session.chunks, { type }), locale, handlers)
          .then((text) => {
            if (!text.trim()) {
              handlers.onNothingHeard?.('unclear', 'recorder text empty')
              handlers.onEnd?.()
              return
            }
            session.onResult(text.trim())
            handlers.onEnd?.()
          })
          .catch((error: unknown) => {
            const message = friendlySpeechError(error instanceof Error ? error.message : 'Transcription failed')
            notifySpeechError(session.onError, handlers, message)
            handlers.onEnd?.()
          })
      }
      recorder.start(250)
      maxTimer = window.setTimeout(() => {
        if (activeRecording === session && recorder?.state === 'recording') stopListening()
      }, 15000)
      handlers.onStart?.()
    })
    .catch((error: unknown) => {
      const message = friendlySpeechError(error instanceof Error ? error.message : 'Microphone access was denied')
      fail(message)
    })

  return { stop: () => stopListening() }
}

function recognitionLocales(locale: string): string[] {
  const language = normalizeLanguage(locale)
  // Indian English: understands Indian accents and words like "Aadhaar" far better than en-US.
  if (language === 'telugu') return ['te-IN', 'en-IN']
  if (language === 'hindi') return ['hi-IN', 'en-IN']
  return ['en-IN']
}

async function startNativeRecognition(
  locale: string,
  onResult: (text: string) => void,
  onError: (message: string) => void,
  handlers: SpeechHandlers,
): Promise<ListeningHandle | null> {
  try {
    const permission = await SpeechRecognition.requestPermissions()
    if (permission.speechRecognition !== 'granted') {
      const message = 'Microphone permission was blocked. Allow microphone access, or type instead.'
      notifySpeechError(onError, handlers, message)
      return null
    }
    const availability = await SpeechRecognition.available()
    if (!availability.available) {
      const message = 'Speech recognition is not available on this device. Please type instead.'
      notifySpeechError(onError, handlers, message)
      return null
    }

    const session: NativeRecognitionSession = { latest: '', finish: () => undefined }
    let finished = false
    let stopped = false
    let finalizeTimer: number | undefined
    let watchdogTimer: number | undefined
    let activity = false
    let partialHandle: { remove: () => Promise<void> } | undefined
    let stateHandle: { remove: () => Promise<void> } | undefined

    const clearFinalizeTimer = () => {
      if (finalizeTimer === undefined) return
      window.clearTimeout(finalizeTimer)
      finalizeTimer = undefined
    }
    const scheduleFinalize = (delay: number) => {
      clearFinalizeTimer()
      finalizeTimer = window.setTimeout(() => {
        finalizeTimer = undefined
        session.finish(true)
      }, delay)
    }
    const finish = (emitResult: boolean) => {
      if (finished) return
      finished = true
      clearFinalizeTimer()
      if (watchdogTimer !== undefined) window.clearTimeout(watchdogTimer)
      activeNativeRecognition = null
      void partialHandle?.remove().catch(() => undefined)
      void stateHandle?.remove().catch(() => undefined)
      const transcript = session.latest.trim()
      if (emitResult && transcript) onResult(transcript)
      handlers.onEnd?.()
    }
    session.finish = finish

    partialHandle = await SpeechRecognition.addListener('partialResults', (data) => {
      if (finished) return
      const match = data.matches?.[0]?.trim() ?? ''
      if (!match) return
      activity = true
      session.latest = match
      handlers.onPartial?.(match)
      if (stopped) scheduleFinalize(450)
    })
    stateHandle = await SpeechRecognition.addListener('listeningState', (data) => {
      if (finished) return
      if (data.status === 'started') {
        activity = true
        handlers.onStart?.()
      }
      if (data.status === 'stopped') {
        stopped = true
        scheduleFinalize(700)
      }
    })

    const language = recognitionLocales(locale)[0]
    const prompt = language === 'te-IN' ? 'మాట్లాడండి…' : language === 'hi-IN' ? 'बोलिए…' : 'Speak now…'
    activeNativeRecognition = session
    await SpeechRecognition.start({ language, maxResults: 5, prompt, partialResults: true, popup: false })
    watchdogTimer = window.setTimeout(() => {
      if (activity || finished) return
      const message = 'No speech was detected. Please try again or type instead.'
      notifySpeechError(onError, handlers, message)
      finish(false)
    }, 9000)
    handlers.onStart?.()
    return { stop: () => { void SpeechRecognition.stop().catch(() => undefined) } }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Voice input could not start'
    notifySpeechError(onError, handlers, `${message}. Please try again or type instead.`)
    return null
  }
}

function startHybridRecognition(
  locale: string,
  onResult: (text: string) => void,
  onError: (message: string) => void,
  handlers: SpeechHandlers,
): ListeningHandle {
  let gotResult = false
  let finished = false
  let fallbackStarted = false
  let nativeHandle: ListeningHandle | null = null
  let fallbackHandle: ListeningHandle | null = null

  const emitResult = (text: string) => {
    if (finished || gotResult || !text.trim()) return
    gotResult = true
    if (fallbackHandle) fallbackHandle.stop()
    onResult(text.trim())
  }

  const emitNativeResult = (text: string) => {
    if (!matchesExpectedScript(locale, text)) {
      startFallback()
      return
    }
    emitResult(text)
  }

  const startFallback = () => {
    if (gotResult || finished || fallbackStarted) return
    fallbackStarted = true
    handlers.onFallback?.()
    fallbackHandle = startMediaRecording(locale, emitResult, onError, handlers)
  }

  const nativeHandlers: SpeechHandlers = {
    ...handlers,
    onEnd: () => {
      if (gotResult || finished) return
      window.setTimeout(() => {
        if (!gotResult && !finished) startFallback()
      }, 250)
    },
    onError: () => {
      if (gotResult || finished) return
      startFallback()
    },
  }

  void startNativeRecognition(locale, emitNativeResult, () => undefined, nativeHandlers).then((handle) => {
    nativeHandle = handle
    if (!handle && !gotResult) startFallback()
  })

  return {
    stop: () => {
      finished = true
      if (fallbackHandle) fallbackHandle.stop()
      else if (nativeHandle) nativeHandle.stop()
      else void SpeechRecognition.stop().catch(() => undefined)
    },
  }
}

export function startListening(
  locale: string,
  onResult: (text: string) => void,
  onError: (message: string) => void,
  handlers: SpeechHandlers = {},
): ListeningHandle | null {
  stopListening()
  if ('isSecureContext' in window && !window.isSecureContext) {
    const message = 'Microphone access needs localhost or HTTPS. Open this app through localhost or HTTPS, or type instead.'
    notifySpeechError(onError, handlers, message)
    return null
  }

  const canRecordAudio = typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)
  if (!Capacitor.isNativePlatform() && canRecordAudio && (browserRecognitionUnreliable(locale) || !hasBrowserRecognition())) {
    // This browser's own recogniser doesn't work here: record and use Whisper (server or on-device).
    if (serverVoiceOff() || isEdge()) void preloadLocalWhisper(serverVoiceOff() ? handlers.onModelProgress : undefined).catch(() => undefined)
    return startMediaRecording(locale, onResult, onError, handlers)
  }

  if (normalizeLanguage(locale) !== 'english') {
    if (Capacitor.isNativePlatform()) return startHybridRecognition(locale, onResult, onError, handlers)
    // Chrome/Edge recognise Telugu (te-IN) and Hindi (hi-IN) for free. Use that first, and only
    // record audio for the cloud Whisper model when the browser can't, so voice keeps working
    // even when the free AI allowance for the day is used up.
    if (hasBrowserRecognition()) {
      let fellBack = false
      let fallbackHandle: ListeningHandle | null = null
      const indianLocale = normalizeLanguage(locale) === 'telugu' ? 'te-IN' : 'hi-IN'
      const handle = startBrowserRecognition(
        indianLocale,
        (text) => {
          onResult(text)
          handlers.onEnd?.()
        },
        (message) => {
          if (fellBack) return
          const unsupported = /not supported|language|network|service/i.test(message)
          if (unsupported && typeof MediaRecorder !== 'undefined') {
            fellBack = true
            handlers.onFallback?.()
            fallbackHandle = startMediaRecording(locale, onResult, onError, handlers)
            return
          }
          onError(message)
          handlers.onError?.(message)
        },
        { ...handlers, onError: () => undefined },
      )
      if (handle) return { stop: () => (fallbackHandle ? fallbackHandle.stop() : handle.stop()) }
    }
    return startMediaRecording(locale, onResult, onError, handlers)
  }

  if (Capacitor.isNativePlatform()) {
    return startHybridRecognition(locale, onResult, onError, handlers)
  }

  if (hasBrowserRecognition()) {
    const locales = recognitionLocales(locale)
    let cancelled = false
    let index = 0
    let retryScheduled = false
    const attempt = (): ListeningHandle | null => {
      if (cancelled || index >= locales.length) return null
      retryScheduled = false
      const handle = startBrowserRecognition(
        locales[index],
        (text) => {
          cancelled = true
          onResult(text)
          handlers.onEnd?.()
        },
        (message) => {
          const retryable = message.includes('not supported') || message.includes('Voice input failed')
          if (retryable && index + 1 < locales.length) {
            retryScheduled = true
            index += 1
            attempt()
            return
          }
          cancelled = true
          onError(message)
          handlers.onError?.(message)
        },
        {
          ...handlers,
          onError: () => undefined,
          onEnd: () => {
            if (cancelled || retryScheduled) return
            if (index + 1 < locales.length) {
              retryScheduled = true
              index += 1
              attempt()
              return
            }
            cancelled = true
            handlers.onEnd?.()
          },
        },
      )
      return handle ? { stop: () => { cancelled = true; handle.stop() } } : null
    }
    const handle = attempt()
    if (handle) return handle
  }

  const canRecord = typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)
  if (canRecord) return startMediaRecording(locale, onResult, onError, handlers)

  notifySpeechError(onError, handlers, VOICE_ERRORS.browser)
  return null
}

function speechLocale(locale: string) {
  const language = normalizeLanguage(locale)
  if (language === 'telugu') return 'te-IN'
  if (language === 'hindi') return 'hi-IN'
  return 'en-IN'
}

/** Split long replies into sentence-sized pieces; some browsers stop speaking after ~15 seconds. */
function speechChunks(text: string): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?।]+[.!?।]*\s*/g) ?? [text]
  const chunks: string[] = []
  let current = ''
  for (const sentence of sentences) {
    if ((current + sentence).length > 180 && current) {
      chunks.push(current.trim())
      current = ''
    }
    current += sentence
  }
  if (current.trim()) chunks.push(current.trim())
  return chunks
}

export function cancelSpeech() {
  if (Capacitor.isNativePlatform()) void TextToSpeech.stop().catch(() => undefined)
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}

function findVoice(locale: string) {
  if (!('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  if (voices.length === 0) return null
  const wanted = locale.toLowerCase()
  const code = wanted.split('-')[0]
  return (
    voices.find((voice) => voice.lang.toLowerCase() === wanted && voice.localService) ??
    voices.find((voice) => voice.lang.toLowerCase() === wanted) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(`${code}-`) && voice.localService) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(`${code}-`)) ??
    voices.find((voice) => voice.lang.toLowerCase() === code) ??
    null
  )
}

export function speak(text: string, locale: string, handlers: SpeechHandlers = {}, rateMultiplier = 1) {
  const targetLocale = speechLocale(locale)
  cancelSpeech()
  if (Capacitor.isNativePlatform()) {
    handlers.onStart?.()
    void (async () => {
      try {
        const supported = await TextToSpeech.isLanguageSupported({ lang: targetLocale })
        if (!supported && !ttsInstallPrompted[targetLocale]) {
          ttsInstallPrompted[targetLocale] = true
          await TextToSpeech.openInstall().catch(() => undefined)
        }
        await TextToSpeech.speak({
          text,
          lang: targetLocale,
          rate: clampRate(speechRate * rateMultiplier),
          pitch: 1,
          volume: speechVolume,
        })
        handlers.onEnd?.()
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Speech output failed'
        handlers.onError?.(message)
      }
    })()
    return true
  }
  if (!('speechSynthesis' in window)) {
    handlers.onError?.('Speech output is not supported in this browser.')
    return false
  }
  const voice = findVoice(targetLocale)
  const chunks = speechChunks(text)
  chunks.forEach((chunk, index) => {
    const utterance = new SpeechSynthesisUtterance(chunk)
    utterance.lang = voice?.lang ?? targetLocale
    if (voice) utterance.voice = voice
    utterance.volume = speechVolume
    utterance.rate = clampRate(speechRate * rateMultiplier)
    utterance.pitch = 1
    if (index === 0) utterance.onstart = () => handlers.onStart?.()
    if (index === chunks.length - 1) utterance.onend = () => handlers.onEnd?.()
    utterance.onerror = (event) => {
      if (event.error === 'interrupted' || event.error === 'canceled') return
      handlers.onError?.(`Speech output failed: ${event.error}`)
    }
    window.speechSynthesis.speak(utterance)
  })
  return true
}
