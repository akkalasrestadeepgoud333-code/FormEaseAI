import { API_BASE } from './api'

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
}

type RecognitionSession = {
  recognition: SpeechRecognitionLike
  finish: (emitResult: boolean) => void
}

export type ListeningHandle = { stop: () => void }

export type SpeechHandlers = {
  onStart?: () => void
  onEnd?: () => void
  onError?: (message: string) => void
  onTranscribing?: () => void
  onPartial?: (text: string) => void
}

const SPEECH_VOLUME_KEY = 'formease_speech_volume'
const SPEECH_RATE_KEY = 'formease_speech_rate'

let activeRecognition: RecognitionSession | null = null
let activeRecording: RecordingSession | null = null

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

function audioExtension(mime: string) {
  if (mime.includes('mp4')) return 'm4a'
  if (mime.includes('ogg')) return 'ogg'
  return 'webm'
}

function pickMimeType() {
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
    const detail = await response.json().catch(() => ({ detail: 'Transcription failed' }))
    throw new Error(detail.detail ?? 'Transcription failed')
  }

  const data = (await response.json()) as { text: string; engine: string }
  return data.text
}

function notifySpeechError(
  onError: (message: string) => void,
  handlers: SpeechHandlers,
  message: string,
) {
  onError(message)
  handlers.onError?.(message)
}

function hasBrowserRecognition() {
  const speechWindow = window as SpeechWindow
  return Boolean(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition)
}

export function stopListening() {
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
  let processedResults = 0
  let finished = false

  const finish = (emitResult: boolean) => {
    if (finished) return
    finished = true
    if (activeRecognition?.recognition === recognition) activeRecognition = null
    const transcript = finalText.trim()
    if (emitResult && transcript) onResult(transcript)
    handlers.onEnd?.()
  }

  activeRecognition = { recognition, finish }
  recognition.lang = locale
  recognition.continuous = true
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
    if (preview) handlers.onPartial?.(preview)
  }
  recognition.onerror = (event) => {
    if (event.error === 'no-speech' || event.error === 'aborted') return
    const friendly =
      event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'Microphone permission was blocked. Allow microphone access in your browser settings, or type instead.'
        : event.error === 'audio-capture'
          ? 'No microphone was found. Connect a microphone, or type instead.'
          : event.error === 'language-not-supported'
            ? 'This language is not supported by device voice input. Switching to local voice recognition.'
            : `Voice input failed: ${event.error}. Please try again or type instead.`
    notifySpeechError(onError, handlers, friendly)
  }
  recognition.onstart = () => handlers.onStart?.()
  recognition.onend = () => finish(true)

  try {
    recognition.start()
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Voice input could not start'
    notifySpeechError(onError, handlers, `${message}. Please type instead.`)
    return null
  }
  return { stop: () => { if (!finished) recognition.stop() } }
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

  const fail = (message: string) => {
    stream?.getTracks().forEach((track) => track.stop())
    activeRecording = null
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
      }
      activeRecording = session

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) session.chunks.push(event.data)
      }
      recorder.onerror = () => fail('Voice recording failed. Please try again or type instead.')
      recorder.onstop = () => {
        granted.getTracks().forEach((track) => track.stop())
        if (activeRecording === session) activeRecording = null
        const type = recorder?.mimeType || mimeType || 'audio/webm'
        if (session.chunks.length === 0) {
          fail('No voice was recorded. Speak for at least a second, or type instead.')
          return
        }
        handlers.onTranscribing?.()
        const file = new File(
          [new Blob(session.chunks, { type })],
          `formease-${language}.${audioExtension(type)}`,
          { type },
        )
        void transcribeAudioFile(file, language)
          .then((text) => {
            if (!text.trim()) {
              fail('No speech was detected. Please speak clearly again, or type instead.')
              return
            }
            session.onResult(text.trim())
            handlers.onEnd?.()
          })
          .catch((error: unknown) => {
            const message = error instanceof Error ? error.message : 'Transcription failed'
            notifySpeechError(session.onError, handlers, `${message}. Please try again or type instead.`)
            handlers.onEnd?.()
          })
      }
      recorder.start(250)
      handlers.onStart?.()
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'Microphone access was denied'
      fail(`Voice input could not start: ${message}. Please allow microphone access or type instead.`)
    })

  return { stop: () => stopListening() }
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

  const canRecord = typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

  if (canRecord) return startMediaRecording(locale, onResult, onError, handlers)

  if (hasBrowserRecognition()) {
    const handle = startBrowserRecognition(locale, onResult, onError, handlers)
    if (handle) return handle
  }

  const message = 'Voice input is not supported in this browser. Please type instead.'
  notifySpeechError(onError, handlers, message)
  return null
}

export function cancelSpeech() {
  if (!('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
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
  if (!('speechSynthesis' in window)) {
    handlers.onError?.('Speech output is not supported in this browser.')
    return false
  }
  cancelSpeech()
  const utterance = new SpeechSynthesisUtterance(text)
  const voice = findVoice(locale)
  utterance.lang = voice?.lang ?? locale
  if (voice) utterance.voice = voice
  utterance.volume = speechVolume
  utterance.rate = clampRate(speechRate * rateMultiplier)
  utterance.pitch = 1
  utterance.onstart = () => handlers.onStart?.()
  utterance.onend = () => handlers.onEnd?.()
  utterance.onerror = (event) => handlers.onError?.(`Speech output failed: ${event.error}`)
  window.speechSynthesis.speak(utterance)
  return true
}
