import type { Env } from './types'
import { bytesToBase64, extractJson, languageCode } from './util'

const PRIMARY_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null
  return value as Record<string, unknown>
}

function modelText(result: unknown): string {
  const value = asRecord(result)
  if (!value) return ''
  if (typeof value.response === 'string') return value.response
  const output = asRecord(value.output)
  if (typeof output?.text === 'string') return output.text
  if (Array.isArray(value.choices)) {
    const choice = asRecord(value.choices[0])
    const message = asRecord(choice?.message)
    if (typeof message?.content === 'string') return message.content
  }
  return ''
}

export async function chatText(env: Env, system: string, prompt: string): Promise<string> {
  const result = await env.AI.run(PRIMARY_MODEL, {
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: prompt },
    ],
    max_tokens: 2048,
    temperature: 0.2,
  })
  const text = modelText(result)
  if (!text.trim()) throw new Error('Workers AI returned an empty response')
  return text
}

export async function chatJson<T>(env: Env, system: string, prompt: string): Promise<T> {
  const text = await chatText(env, `${system}\nReturn only valid JSON. No markdown.`, prompt)
  return extractJson(text) as T
}

export async function transcribeAudio(env: Env, audio: Uint8Array, language: string): Promise<string> {
  const code = languageCode(language)
  const input: Record<string, unknown> = {
    audio: bytesToBase64(audio),
    task: 'transcribe',
    vad_filter: true,
    initial_prompt: 'Transcribe exactly in the spoken language. Do not translate names or document numbers.',
  }
  if (code === 'en' || code === 'hi' || code === 'te') input.language = code
  const run = env.AI.run as (model: string, input: Record<string, unknown>) => Promise<unknown>
  const result = await run('@cf/openai/whisper-large-v3-turbo', input)
  const value = asRecord(result)
  if (typeof value?.text === 'string') return value.text
  const info = asRecord(value?.transcription_info)
  if (typeof info?.text === 'string') return info.text
  throw new Error('Speech recognition returned no text')
}
