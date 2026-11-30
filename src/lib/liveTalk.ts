// Talk live: a real-time voice conversation on LiveKit.
//
//   this page ──microphone──▶ LiveKit room ◀── FormEase agent (livekit-agent/)
//             ◀──agent voice──              │  hears (Deepgram / Ink Whisper), speaks the
//             ◀──form updates (text stream)─┘  FormEase form engine's reply
//
// LiveKit handles echo and noise, knows when the person has finished their turn, and lets them
// interrupt the agent at any time. The page only plays the agent's voice and shows the form.
import { API_BASE } from './api'

export type LiveState = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ended' | 'error'
export type LiveLanguage = 'english' | 'telugu' | 'hindi'

export type LiveFormState = {
  form_key: string
  language: LiveLanguage
  values: Record<string, string>
  current: string | null
  history: Array<{ role: 'user' | 'assistant'; text: string }>
  done: boolean
}

export type LiveOptions = {
  state: LiveFormState
  onState: (state: LiveState, detail?: string) => void
  /** The agent changed the form (saved an answer, moved to the next question). */
  onFormState: (state: Pick<LiveFormState, 'values' | 'current' | 'history' | 'done'>) => void
  /** Live transcript of what the person is saying. */
  onUserText?: (text: string) => void
  onLevel?: (level: number) => void
}

export type LiveHandle = {
  stop: () => void
  /** Tell the agent about a change made on screen (typed answer, tapped option). */
  sync: (state: Pick<LiveFormState, 'values' | 'current' | 'history' | 'done'>) => void
}

export type LiveErrorCode = 'LIVE_DISABLED' | 'LIVE_BUSY' | 'LIVE_TOKEN_FAILED' | 'LIVE_CONNECT' | 'LIVE_MIC' | 'LIVE_AGENT'

export class LiveError extends Error {
  code: LiveErrorCode
  constructor(code: LiveErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

/** Is Talk live switched on for this site? (Needs the free LiveKit keys on the server.) */
export async function liveTalkAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') return false
  try {
    const response = await fetch(`${API_BASE}/api/live/config`, { signal: AbortSignal.timeout(6000) })
    const data = (await response.json()) as { enabled?: boolean }
    return Boolean(data.enabled)
  } catch {
    return false
  }
}

async function getToken(state: LiveFormState): Promise<{ url: string; token: string }> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}/api/live/token`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    })
  } catch {
    throw new LiveError('LIVE_TOKEN_FAILED', 'Could not reach the FormEase server.')
  }
  const data = (await response.json().catch(() => ({}))) as { url?: string; token?: string; detail?: string; code?: string }
  if (!response.ok || !data.url || !data.token) {
    const code = data.code === 'LIVE_DISABLED' || data.code === 'LIVE_BUSY' ? data.code : 'LIVE_TOKEN_FAILED'
    throw new LiveError(code, data.detail ?? `Server returned ${response.status}`)
  }
  return { url: data.url, token: data.token }
}

const AGENT_STATES: Record<string, LiveState> = { listening: 'listening', thinking: 'thinking', speaking: 'speaking', initializing: 'connecting', idle: 'listening' }

export async function startLiveTalk(options: LiveOptions): Promise<LiveHandle> {
  const { Room, RoomEvent, Track } = await import('livekit-client')
  const room = new Room({
    adaptiveStream: true,
    audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  })
  let stopped = false
  let agentJoined = false
  const audioElements: HTMLMediaElement[] = []
  let levelTimer = 0
  const transcripts = new Map<string, string>()

  const stop = () => {
    if (stopped) return
    stopped = true
    window.clearInterval(levelTimer)
    for (const el of audioElements) el.remove()
    void room.disconnect()
  }

  room.on(RoomEvent.TrackSubscribed, (track) => {
    if (track.kind !== Track.Kind.Audio) return
    const el = track.attach()
    el.style.display = 'none'
    document.body.appendChild(el)
    audioElements.push(el)
  })
  room.on(RoomEvent.ParticipantConnected, (participant) => {
    if (participant.isAgent) agentJoined = true
  })
  // the agent tells us whether it is listening, thinking or speaking
  room.on(RoomEvent.ParticipantAttributesChanged, (_changed, participant) => {
    if (!participant.isAgent) return
    agentJoined = true
    const next = AGENT_STATES[participant.attributes['lk.agent.state'] ?? '']
    if (next && !stopped) options.onState(next)
  })
  room.on(RoomEvent.Disconnected, () => {
    if (!stopped) {
      stopped = true
      window.clearInterval(levelTimer)
      options.onState('ended')
    }
  })

  // form updates from the agent
  room.registerTextStreamHandler('formease.state', async (reader) => {
    try {
      options.onFormState(JSON.parse(await reader.readAll()))
    } catch {
      // ignore a broken update
    }
  })
  // what the person is saying, as the agent hears it
  room.registerTextStreamHandler('lk.transcription', async (reader, participantInfo) => {
    const mine = participantInfo.identity === room.localParticipant.identity
    if (!mine) return
    const id = reader.info.id
    for await (const chunk of reader) {
      transcripts.set(id, (transcripts.get(id) ?? '') + chunk)
      options.onUserText?.(transcripts.get(id)!.trim())
    }
  })

  try {
    options.onState('connecting')
    const { url, token } = await getToken(options.state)
    await room.connect(url, token)
    try {
      await room.localParticipant.setMicrophoneEnabled(true)
    } catch {
      throw new LiveError('LIVE_MIC', 'Microphone is blocked or missing.')
    }
    await room.startAudio().catch(() => undefined)
    for (const participant of room.remoteParticipants.values()) if (participant.isAgent) agentJoined = true
    levelTimer = window.setInterval(() => options.onLevel?.(Math.min(1, room.localParticipant.audioLevel * 3)), 120)
    // the agent normally joins within a few seconds; if it never does, it isn't deployed
    const waitedFor = Date.now()
    while (!agentJoined && !stopped && Date.now() - waitedFor < 20000) await new Promise((r) => setTimeout(r, 250))
    if (!agentJoined && !stopped) throw new LiveError('LIVE_AGENT', 'The FormEase voice agent did not join. Is it deployed to LiveKit Cloud?')
  } catch (error) {
    stop()
    if (error instanceof LiveError) throw error
    throw new LiveError('LIVE_CONNECT', error instanceof Error ? error.message : 'Could not start Talk live.')
  }

  return {
    stop: () => {
      stop()
      options.onState('ended')
    },
    sync: (state) => {
      if (stopped) return
      void room.localParticipant.sendText(JSON.stringify(state), { topic: 'formease.sync' }).catch(() => undefined)
    },
  }
}
