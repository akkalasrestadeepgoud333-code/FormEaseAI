// Small, pure audio helpers for Live talk (no browser APIs, so they are unit-tested in Node).
// Gemini Live takes 16-bit PCM, 16 kHz, mono, little-endian, base64; it answers with 24 kHz PCM.

/** Averages samples down to the target rate ("box" resampling — fine for speech). */
export function downsample(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input
  if (fromRate < toRate) throw new Error('upsampling is not supported')
  const ratio = fromRate / toRate
  const length = Math.floor(input.length / ratio)
  const out = new Float32Array(length)
  for (let i = 0; i < length; i += 1) {
    const start = Math.floor(i * ratio)
    const end = Math.min(input.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = start; j < end; j += 1) sum += input[j]
    out[i] = end > start ? sum / (end - start) : 0
  }
  return out
}

export function floatToPcm16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length)
  for (let i = 0; i < input.length; i += 1) {
    const s = Math.max(-1, Math.min(1, input[i]))
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff)
  }
  return out
}

export function pcm16ToFloat(input: Int16Array): Float32Array {
  const out = new Float32Array(input.length)
  for (let i = 0; i < input.length; i += 1) out[i] = input[i] / 0x8000
  return out
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

export function bytesToBase64(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0
    out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)]
    out += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '='
    out += i + 2 < bytes.length ? B64[c & 63] : '='
  }
  return out
}

export function base64ToBytes(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/]/g, '')
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4))
  let o = 0
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]) << 18) | (B64.indexOf(clean[i + 1]) << 12) | ((B64.indexOf(clean[i + 2] ?? 'A') & 63) << 6) | (B64.indexOf(clean[i + 3] ?? 'A') & 63)
    if (o < out.length) out[o++] = (n >> 16) & 255
    if (o < out.length && clean[i + 2] !== undefined) out[o++] = (n >> 8) & 255
    if (o < out.length && clean[i + 3] !== undefined) out[o++] = n & 255
  }
  return out.slice(0, o)
}

/** Little-endian 16-bit samples → bytes, as Gemini expects. */
export function pcm16ToBytes(samples: Int16Array): Uint8Array {
  const out = new Uint8Array(samples.length * 2)
  const view = new DataView(out.buffer)
  for (let i = 0; i < samples.length; i += 1) view.setInt16(i * 2, samples[i], true)
  return out
}

export function bytesToPcm16(bytes: Uint8Array): Int16Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const out = new Int16Array(Math.floor(bytes.byteLength / 2))
  for (let i = 0; i < out.length; i += 1) out[i] = view.getInt16(i * 2, true)
  return out
}

/** Microphone chunk (any rate) → base64 PCM16 at 16 kHz, ready for sendRealtimeInput. */
export function encodeMicChunk(input: Float32Array, rate: number): string {
  return bytesToBase64(pcm16ToBytes(floatToPcm16(downsample(input, rate, 16000))))
}

/** Gemini audio (base64 PCM16) → float samples for the speaker. */
export function decodeModelAudio(base64: string): Float32Array {
  return pcm16ToFloat(bytesToPcm16(base64ToBytes(base64)))
}

/** Loudness of a chunk, 0–1, for the on-screen ring. */
export function levelOf(input: Float32Array): number {
  let sum = 0
  for (let i = 0; i < input.length; i += 1) sum += input[i] * input[i]
  return Math.min(1, Math.sqrt(sum / Math.max(1, input.length)) * 6)
}
