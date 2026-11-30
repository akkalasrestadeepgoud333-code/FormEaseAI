// Pure logic for the FormEase LiveKit agent (no LiveKit imports, so it is unit-tested).
//
// The agent is only the ears and the voice. What to say next is decided by the FormEase form
// engine on the FormEase server (/api/forms/converse): it checks every answer (Aadhaar checksum,
// name spelling check, place names, number edits, "go back", ...) exactly like the website does.

export type Language = 'english' | 'telugu' | 'hindi'

export type FormState = {
  form_key: string
  language: Language
  values: Record<string, string>
  current: string | null
  history: Array<{ role: 'user' | 'assistant'; text: string }>
  done: boolean
}

export type EngineTurn = {
  text: string
  speech?: string
  values: Record<string, string>
  current?: string | null
  current_field?: string | null
  done?: boolean
  intent?: string
}

export const DEFAULT_API = 'https://formeaseai.callora-relay-prototype.workers.dev'

/** Words the speech engine should expect, so "Aadhaar" isn't heard as "other". */
export const KEY_TERMS = ['Aadhaar', 'PAN card', 'MeeSeva', 'Tahsildar', 'Hyderabad', 'Secunderabad', 'Telangana', 'Andhra Pradesh', 'PIN code', 'OTP']

export type VoiceSetup = { stt: { model: string; language: string }; tts: { model: string; voice: string; language: string } }

/**
 * Speech models from LiveKit Inference (paid from LiveKit Cloud's free monthly credits):
 * - hearing: Deepgram Nova-3 for English/Hindi; Cartesia Ink Whisper for Telugu (Nova-3 has no Telugu)
 * - voice:   a multilingual voice that speaks English, Hindi and Telugu
 * All of it can be changed with environment variables when deploying, without code changes.
 */
export function voiceSetup(language: Language, env: Record<string, string | undefined> = {}): VoiceSetup {
  const code = language === 'telugu' ? 'te' : language === 'hindi' ? 'hi' : 'en'
  const sttModel = env[`FORMEASE_STT_MODEL_${code.toUpperCase()}`] ?? (code === 'te' ? 'cartesia/ink-whisper' : 'deepgram/nova-3')
  return {
    stt: { model: sttModel, language: code === 'en' ? 'en-IN' : code },
    tts: {
      model: env.FORMEASE_TTS_MODEL ?? 'google/gemini-3.8-flash-lite-tts',
      voice: env[`FORMEASE_TTS_VOICE_${code.toUpperCase()}`] ?? env.FORMEASE_TTS_VOICE ?? 'Kore',
      language: code,
    },
  }
}

/** Reads the form state the website puts in the participant's metadata. */
export function parseState(metadata: string | undefined): FormState {
  let raw: Partial<FormState> = {}
  try {
    raw = metadata ? (JSON.parse(metadata) as Partial<FormState>) : {}
  } catch {
    raw = {}
  }
  const language: Language = raw.language === 'telugu' || raw.language === 'hindi' ? raw.language : 'english'
  return {
    form_key: typeof raw.form_key === 'string' && raw.form_key ? raw.form_key : 'aadhaar-card',
    language,
    values: raw.values && typeof raw.values === 'object' ? { ...raw.values } : {},
    current: typeof raw.current === 'string' ? raw.current : null,
    history: Array.isArray(raw.history) ? raw.history.slice(-12) : [],
    done: Boolean(raw.done),
  }
}

/** The last thing the agent asked (to say again when the conversation starts). */
export function lastQuestion(state: FormState): string {
  return [...state.history].reverse().find((h) => h.role === 'assistant')?.text ?? ''
}

/** One turn of the FormEase form engine. */
export async function engineTurn(
  state: FormState,
  heard: string,
  opts: { api?: string; fetchImpl?: typeof fetch; start?: boolean } = {},
): Promise<EngineTurn> {
  const doFetch = opts.fetchImpl ?? fetch
  const response = await doFetch(`${opts.api ?? DEFAULT_API}/api/forms/converse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      form_key: state.form_key,
      values: state.values,
      message: heard,
      language: state.language,
      current_field: state.current,
      history: state.history.slice(-12),
      start: Boolean(opts.start),
      voice: true,
    }),
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw new Error(`FormEase server returned ${response.status}`)
  const turn = (await response.json()) as EngineTurn
  if (typeof turn.text !== 'string' || typeof turn.values !== 'object') throw new Error('Bad reply from FormEase server')
  return turn
}

/** Applies a turn to the state (what the website does with the same reply). */
export function applyTurn(state: FormState, heard: string, turn: EngineTurn): FormState {
  const history = [...state.history]
  if (heard) history.push({ role: 'user', text: heard })
  history.push({ role: 'assistant', text: turn.text })
  return {
    ...state,
    values: turn.values,
    current: turn.current ?? turn.current_field ?? null,
    done: Boolean(turn.done),
    history: history.slice(-24),
  }
}

/** What to say when the server can't be reached: never silence. */
export function sorry(language: Language): string {
  if (language === 'telugu') return 'క్షమించండి, ఒక్క క్షణం సమస్య వచ్చింది. దయచేసి మళ్ళీ చెప్పండి.'
  if (language === 'hindi') return 'माफ़ कीजिए, एक पल के लिए दिक्कत आई। कृपया फिर से बोलिए।'
  return 'Sorry, something went wrong for a moment. Please say that again.'
}
