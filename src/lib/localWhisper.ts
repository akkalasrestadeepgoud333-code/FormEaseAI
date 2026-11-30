// On-device speech-to-text with OpenAI's Whisper model running inside the browser
// (Transformers.js + WebAssembly/WebGPU). It is free, has no daily limit and works even when
// the server's free AI allowance is used up. The model (~80 MB) downloads once from the public
// Hugging Face CDN and is then cached by the browser, so later uses start in a second or two.

type Transcriber = (
  audio: Float32Array,
  options: Record<string, unknown>,
) => Promise<{ text?: string } | Array<{ text?: string }>>

type TransformersModule = {
  pipeline: (task: string, model: string, options: Record<string, unknown>) => Promise<Transcriber>
  env: { allowLocalModels: boolean }
}

const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm'
// Multilingual model: English, Hindi and Telugu.
const MODEL_ID = 'onnx-community/whisper-base'

let loading: Promise<Transcriber> | null = null

export type LoadProgress = (percent: number) => void

function hasWebGpu(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator
}

async function loadTranscriber(onProgress?: LoadProgress): Promise<Transcriber> {
  const transformers = (await import(/* @vite-ignore */ TRANSFORMERS_URL)) as TransformersModule
  transformers.env.allowLocalModels = false
  const files = new Map<string, { loaded: number; total: number }>()
  const progress_callback = (event: { status?: string; file?: string; loaded?: number; total?: number }) => {
    if (event.status !== 'progress' || !event.file || !event.total) return
    files.set(event.file, { loaded: event.loaded ?? 0, total: event.total })
    let loaded = 0
    let total = 0
    for (const file of files.values()) {
      loaded += file.loaded
      total += file.total
    }
    if (total > 0) onProgress?.(Math.min(99, Math.round((loaded / total) * 100)))
  }
  const attempt = (device: 'webgpu' | 'wasm') =>
    transformers.pipeline('automatic-speech-recognition', MODEL_ID, {
      device,
      dtype: device === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8',
      progress_callback,
    })
  if (hasWebGpu()) {
    try {
      return await attempt('webgpu')
    } catch {
      // Some laptops report WebGPU but can't run the model on it; the CPU path always works.
    }
  }
  return attempt('wasm')
}

/** Starts loading the model in the background (e.g. while the person is still talking). */
export function preloadLocalWhisper(onProgress?: LoadProgress): Promise<Transcriber> {
  if (!loading) {
    loading = loadTranscriber(onProgress).catch((error: unknown) => {
      loading = null
      throw error
    })
  }
  return loading
}

/** Whisper needs 16 kHz mono samples. */
async function decodeTo16k(blob: Blob): Promise<Float32Array> {
  const buffer = await blob.arrayBuffer()
  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const context = new AudioCtx({ sampleRate: 16000 })
  try {
    const decoded = await context.decodeAudioData(buffer)
    if (decoded.numberOfChannels === 1) return decoded.getChannelData(0)
    const left = decoded.getChannelData(0)
    const right = decoded.getChannelData(1)
    const mono = new Float32Array(left.length)
    for (let i = 0; i < left.length; i += 1) mono[i] = (left[i] + right[i]) / 2
    return mono
  } finally {
    void context.close().catch(() => undefined)
  }
}

/** Whisper sometimes "hears" these stock phrases in silence; treat them as nothing heard. */
const HALLUCINATIONS = /^(thank you\.?|thanks for watching!?|you|\.|\[.*\]|\(.*\))$/i

export async function transcribeLocally(
  blob: Blob,
  language: 'english' | 'telugu' | 'hindi',
  onProgress?: LoadProgress,
): Promise<string> {
  const [transcriber, audio] = await Promise.all([preloadLocalWhisper(onProgress), decodeTo16k(blob)])
  const output = await transcriber(audio, {
    language,
    task: 'transcribe',
    chunk_length_s: 30,
  })
  const text = (Array.isArray(output) ? output.map((part) => part.text ?? '').join(' ') : output.text ?? '').trim()
  return HALLUCINATIONS.test(text) ? '' : text
}
