import { Capacitor } from '@capacitor/core'
import { SpeechRecognition } from '@capacitor-community/speech-recognition'
import { TextToSpeech } from '@capacitor-community/text-to-speech'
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
  cleanupAudio: () => void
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
    if (response.status >= 500) {
      throw new Error('Speech service is unavailable right now')
    }
    const detail = await response.json().catch(() => ({ detail: '' })) as { detail?: string }
    throw new Error(detail.detail || 'Voice note could not be read')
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

function friendlySpeechError(message: string): string {
  if (/permission|denied|not allowed/i.test(message)) return 'Microphone access was blocked. Allow microphone access, or type instead.'
  if (/network|failed to fetch|offline/i.test(message)) return 'Voice input could not reach the service. Please try again or type instead.'
  if (/unavailable|could not be read|no speech|no voice/i.test(message)) return message
  return 'Voice input could not be completed. Please try again or type instead.'
}

function hasBrowserRecognition() {
  const speechWindow = window as SpeechWindow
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
            ? 'This language is not supported by device voice input. Try English, or type instead.'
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
          if (level > 0.02) {
            speechStarted = true
            lastVoiceAt = Date.now()
          } else if (speechStarted && Date.now() - lastVoiceAt > 1000) {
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
  if (language === 'telugu') return ['te-IN', 'en-US']
  if (language === 'hindi') return ['hi-IN', 'en-US']
  return ['en-US']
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

  if (normalizeLanguage(locale) !== 'english') {
    if (Capacitor.isNativePlatform()) return startHybridRecognition(locale, onResult, onError, handlers)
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

  const message = 'Voice input is not supported in this browser. Please type instead.'
  notifySpeechError(onError, handlers, message)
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
