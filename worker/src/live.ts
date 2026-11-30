// "Talk live": a real-time voice conversation on LiveKit (free LiveKit Cloud "Build" plan).
//
// The website joins a LiveKit room; the FormEase LiveKit agent (livekit-agent/) joins the same
// room, listens, and speaks the replies of the FormEase form engine. This server only hands out
// short-lived room tokens, so the LiveKit API secret never reaches the browser.
//
// Switched on by three secrets (see setup-livekit.bat):
//   LIVEKIT_URL (wss://<project>.livekit.cloud), LIVEKIT_API_KEY, LIVEKIT_API_SECRET
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from 'livekit-server-sdk'
import { json } from './http'
import type { Env } from './types'

export const AGENT_NAME = 'formease'

function liveEnabled(env: Env): boolean {
  return Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET)
}

export function liveConfig(env: Env): Response {
  return json({ enabled: liveEnabled(env), provider: 'livekit' })
}

// One conversation needs one token. Stops one visitor from using up the shared free minutes.
const recent = new Map<string, number[]>()
function tooMany(ip: string): boolean {
  const now = Date.now()
  const times = (recent.get(ip) ?? []).filter((t) => now - t < 60_000)
  times.push(now)
  recent.set(ip, times)
  if (recent.size > 5000) recent.clear()
  return times.length > 6
}

type LiveStateBody = {
  form_key?: unknown
  language?: unknown
  values?: unknown
  current?: unknown
  history?: unknown
  done?: unknown
}

/** The form state the agent starts from (kept small: metadata travels in the token). */
export function stateMetadata(body: LiveStateBody): string {
  const language = body.language === 'telugu' || body.language === 'hindi' ? body.language : 'english'
  const values: Record<string, string> = {}
  if (body.values && typeof body.values === 'object') {
    for (const [key, value] of Object.entries(body.values as Record<string, unknown>)) {
      if (typeof value === 'string' && key.length < 60) values[key] = value.slice(0, 300)
    }
  }
  const history = Array.isArray(body.history)
    ? (body.history as Array<{ role?: unknown; text?: unknown }>)
        .filter((h) => (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string')
        .slice(-6)
        .map((h) => ({ role: h.role, text: String(h.text).slice(0, 400) }))
    : []
  return JSON.stringify({
    form_key: typeof body.form_key === 'string' ? body.form_key.slice(0, 60) : 'aadhaar-card',
    language,
    values,
    current: typeof body.current === 'string' ? body.current.slice(0, 60) : null,
    history,
    done: body.done === true,
  })
}

export async function liveToken(request: Request, env: Env): Promise<Response> {
  if (!liveEnabled(env)) {
    return json({ detail: 'Talk live is not set up on this server (no LiveKit keys).', code: 'LIVE_DISABLED' }, 503)
  }
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'
  if (tooMany(ip)) return json({ detail: 'Too many live sessions. Please wait a minute.', code: 'LIVE_BUSY' }, 429)

  const body = ((await request.json().catch(() => ({}))) ?? {}) as LiveStateBody
  const metadata = stateMetadata(body)
  const room = `formease-${crypto.randomUUID()}`
  const identity = `person-${crypto.randomUUID().slice(0, 8)}`

  const token = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, { identity, ttl: '30m', metadata })
  token.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true })
  // ask LiveKit to send the FormEase agent into this new room
  token.roomConfig = new RoomConfiguration({ agents: [new RoomAgentDispatch({ agentName: AGENT_NAME })] })
  return json({ url: env.LIVEKIT_URL, token: await token.toJwt(), room })
}
