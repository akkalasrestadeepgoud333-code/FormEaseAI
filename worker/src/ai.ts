import type { Env } from './types'
import { bytesToBase64, extractJson, languageCode } from './util'

// ---------------------------------------------------------------------------
// Zero-budget model routing
//
// 1. Google Gemini (free tier)  — only if GEMINI_API_KEY secret is set. Best Telugu/Hindi quality.
// 2. Groq (free tier)           — only if GROQ_API_KEY secret is set. Very fast.
// 3. Cloudflare Workers AI      — always available, 10,000 free neurons per day.
//    Gemma 4 26B-A4B costs ~1/4 of Llama 3.3 70B per turn and is strong in Indian languages,
//    so the free daily allowance lasts about four times longer.
//
// A provider that reports a quota / rate limit is skipped for a while instead of being retried
// on every request. When everything is unavailable the caller falls back to the rule engine.
// ---------------------------------------------------------------------------

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string }
export type ChatOptions = {
  json?: boolean
  maxTokens?: number
  temperature?: number
  /** Per-model time limit. */
  timeoutMs?: number
  /** Give up on the AI altogether after this long (the caller then answers with the rules). */
  deadlineMs?: number
}
export type ChatResult = { text: string; model: string }

// Fastest first: a voice conversation needs a reply in a second or two. Every value the model
// proposes is checked again by the form rules, so a small model is safe here. (Also uses far
// fewer of the free daily "neurons" than the big models.)
const DEFAULT_WORKERS_MODELS = [
  '@cf/meta/llama-3.1-8b-instruct-fast',
  '@cf/meta/llama-4-scout-17b-16e-instruct',
  '@cf/google/gemma-4-26b-a4b-it',
]

const cooldownUntil = new Map<string, number>()
const lastError = new Map<string, string>()

function coolingDown(name: string): boolean {
  return (cooldownUntil.get(name) ?? 0) > Date.now()
}

function coolDown(name: string, detail: string) {
  lastError.set(name, detail.replace(/Bearer\s+\S+/gi, 'Bearer ***').slice(0, 160))
  const quota = /quota|free allocation|rate.?limit|429|4006|exceeded|daily|neurons/i.test(detail)
  // quota: wait 30 min; model missing / bad request: 6 h; other transient errors: 1 min
  const missing = /not found|no such model|unknown model|5007|invalid model|does not exist/i.test(detail)
  cooldownUntil.set(name, Date.now() + (missing ? 6 * 3600_000 : quota ? 30 * 60_000 : 60_000))
}

export function providerStatus(env: Env): Array<{ name: string; available: boolean }> {
  const names = [
    ...(env.GEMINI_API_KEY ? geminiModels(env).map((m) => `gemini:${m}`) : []),
    ...(env.GROQ_API_KEY ? [`groq:${env.GROQ_MODEL || 'llama-3.3-70b-versatile'}`] : []),
    ...workersModels(env),
  ]
  return names.map((name) => ({ name, available: !coolingDown(name), ...(lastError.has(name) ? { last_error: lastError.get(name) } : {}) }))
}

function geminiModels(env: Env): string[] {
  const list = [env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-flash-lite-latest'].filter((m): m is string => Boolean(m))
  return [...new Set(list)]
}

function workersModels(env: Env): string[] {
  const configured = (env.AI_MODELS ?? '').split(',').map((m) => m.trim()).filter(Boolean)
  return configured.length ? configured : DEFAULT_WORKERS_MODELS
}

/**
 * Calls Workers AI. It must be called as a method (env.AI.run(...)): copying `run` into a variable
 * loses `this` and every call crashes with "Cannot set properties of undefined (setting '#options')".
 */
function runAi(env: Env, model: string, input: Record<string, unknown>): Promise<unknown> {
  const ai = env.AI as unknown as { run: (model: string, input: Record<string, unknown>) => Promise<unknown> }
  return ai.run(model, input)
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null
  return value as Record<string, unknown>
}

function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^\s*<\|?channel\|?>[\s\S]*?<\|?message\|?>/i, '').trim()
}

function modelText(result: unknown): string {
  const value = asRecord(result)
  if (!value) return typeof result === 'string' ? result : ''
  if (typeof value.response === 'string') return value.response
  if (value.response && typeof value.response === 'object') return JSON.stringify(value.response)
  const output = asRecord(value.output)
  if (typeof output?.text === 'string') return output.text
  if (Array.isArray(value.choices)) {
    const choice = asRecord(value.choices[0])
    const message = asRecord(choice?.message)
    if (typeof message?.content === 'string') return message.content
  }
  return ''
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

async function openAiCompatible(
  url: string,
  key: string,
  model: string,
  messages: ChatMessage[],
  options: ChatOptions,
): Promise<string> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 600,
      ...(options.json ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 12000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`)
  return modelText(await response.json())
}

/** Multi-turn chat with automatic provider fallback. Throws only when every provider failed. */
export async function chat(env: Env, messages: ChatMessage[], options: ChatOptions = {}): Promise<ChatResult> {
  const errors: string[] = []
  const attempts: Array<{ name: string; run: (opts: ChatOptions) => Promise<string> }> = []
  if (env.GEMINI_API_KEY) {
    // Free-tier Flash models; if Google renames one, the next is tried automatically.
    for (const model of geminiModels(env)) {
      attempts.push({
        name: `gemini:${model}`,
        run: (opts) => openAiCompatible('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', env.GEMINI_API_KEY!, model, messages, opts),
      })
    }
  }
  if (env.GROQ_API_KEY) {
    const model = env.GROQ_MODEL || 'llama-3.3-70b-versatile'
    attempts.push({
      name: `groq:${model}`,
      run: (opts) => openAiCompatible('https://api.groq.com/openai/v1/chat/completions', env.GROQ_API_KEY!, model, messages, opts),
    })
  }
  for (const model of workersModels(env)) {
    attempts.push({
      name: model,
      run: async (opts) => {
        const result = await withTimeout(
          runAi(env, model, { messages, max_tokens: opts.maxTokens ?? 600, temperature: opts.temperature ?? 0.3 }),
          opts.timeoutMs ?? 15000,
          model,
        )
        return modelText(result)
      },
    })
  }

  const startedAt = Date.now()
  for (const attempt of attempts) {
    if (coolingDown(attempt.name)) continue
    // Never let the whole AI step run past the deadline: each try only gets the time that is left.
    let attemptOptions = options
    if (options.deadlineMs) {
      const remaining = options.deadlineMs - (Date.now() - startedAt)
      if (remaining < 1200) {
        errors.push('deadline reached')
        break
      }
      attemptOptions = { ...options, timeoutMs: Math.min(options.timeoutMs ?? remaining, remaining) }
    }
    try {
      const text = stripThinking(await attempt.run(attemptOptions))
      if (!text) throw new Error('empty response')
      if (options.json) extractJson(text) // throws if not JSON, so we try the next model
      lastError.delete(attempt.name)
      return { text, model: attempt.name.replace(/^@cf\/[^/]+\//, '') }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      errors.push(`${attempt.name}: ${detail}`)
      console.warn('llm_provider_failed', attempt.name, detail.slice(0, 200))
      if (!/not valid json|unexpected token|json/i.test(detail)) coolDown(attempt.name, detail)
    }
  }
  throw new Error(`All AI providers failed. ${errors.join(' | ').slice(0, 600)}`)
}

export async function chatJsonMessages<T>(env: Env, messages: ChatMessage[], options: ChatOptions = {}): Promise<{ data: T; model: string }> {
  const result = await chat(env, messages, { ...options, json: true })
  return { data: extractJson(result.text) as T, model: result.model }
}

// Older single-prompt helpers, kept for the other API modules. They now use the same fallback chain.
export async function chatText(env: Env, system: string, prompt: string): Promise<string> {
  const result = await chat(env, [
    { role: 'system', content: system },
    { role: 'user', content: prompt },
  ], { maxTokens: 1024, temperature: 0.25 })
  return result.text
}

export async function chatJson<T>(env: Env, system: string, prompt: string): Promise<T> {
  const { data } = await chatJsonMessages<T>(env, [
    { role: 'system', content: `${system}\nReturn only valid JSON. No markdown.` },
    { role: 'user', content: prompt },
  ], { maxTokens: 1024, temperature: 0.25 })
  return data
}

export async function transcribeAudio(env: Env, audio: Uint8Array, language: string): Promise<string> {
  const code = languageCode(language)
  const prompts: Record<string, string> = {
    en: 'Transcribe exactly. Names, numbers, PIN codes and Aadhaar numbers must be written as digits.',
    te: 'తెలుగులో ఉన్నది ఉన్నట్లు రాయండి. అంకెలను సంఖ్యలుగా రాయండి. Aadhaar, PIN code, mobile number.',
    hi: 'हिंदी में जैसा बोला गया वैसा लिखें। अंक संख्याओं में लिखें। Aadhaar, PIN code, mobile number.',
  }
  const input: Record<string, unknown> = {
    audio: bytesToBase64(audio),
    task: 'transcribe',
    vad_filter: true,
    initial_prompt: prompts[code] ?? prompts.en,
  }
  if (code === 'en' || code === 'hi' || code === 'te') input.language = code
  const result = await runAi(env, '@cf/openai/whisper-large-v3-turbo', input)
  const value = asRecord(result)
  if (typeof value?.text === 'string') return value.text
  const info = asRecord(value?.transcription_info)
  if (typeof info?.text === 'string') return info.text
  throw new Error('Speech recognition returned no text')
}
