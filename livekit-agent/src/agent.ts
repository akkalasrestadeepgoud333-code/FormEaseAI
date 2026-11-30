// FormEase voice agent on LiveKit.
//
//   person ──voice──▶ LiveKit (noise handling, voice activity, semantic turn detection)
//                         │ speech-to-text (Deepgram Nova-3 / Cartesia Ink Whisper for Telugu)
//                         ▼
//                   FormEase form engine  ◀── decides every reply, checks every answer
//                         │ text-to-speech
//   person ◀──voice──────┘
//
// No chat LLM is used: the form engine writes each reply, so answers are always checked and the
// free LiveKit credits last much longer. The person can interrupt the agent at any time.
import { fileURLToPath } from 'node:url'
import { cli, defineAgent, inference, ServerOptions, voice, type JobContext, type llm } from '@livekit/agents'
import { applyTurn, DEFAULT_API, engineTurn, KEY_TERMS, lastQuestion, parseState, sorry, voiceSetup, type FormState } from './formease.js'

const API = process.env.FORMEASE_API_URL ?? DEFAULT_API
export const AGENT_NAME = process.env.FORMEASE_AGENT_NAME ?? 'formease'

export class FormAgent extends voice.Agent {
  private state: FormState
  private readonly publish: (state: FormState) => void

  constructor(state: FormState, publish: (state: FormState) => void) {
    super({ instructions: 'FormEase form assistant. Replies come from the FormEase form engine.' })
    this.state = state
    this.publish = publish
  }

  /** The website changed the form (typed answer, tapped an option): follow it. */
  sync(next: Partial<FormState>) {
    this.state = { ...this.state, ...next }
  }

  async onUserTurnCompleted(_chatCtx: llm.ChatContext, newMessage: llm.ChatMessage): Promise<void> {
    const heard = (newMessage.textContent ?? '').trim()
    if (!heard) throw new voice.StopResponse()
    let reply: string
    try {
      const turn = await engineTurn(this.state, heard, { api: API })
      this.state = applyTurn(this.state, heard, turn)
      this.publish(this.state)
      reply = turn.speech || turn.text
    } catch (error) {
      console.warn('formease_turn_failed', error instanceof Error ? error.message : error)
      reply = sorry(this.state.language)
    }
    this.session.say(reply, { allowInterruptions: true })
    // the reply has been spoken by the form engine: no LLM reply
    throw new voice.StopResponse()
  }
}

export default defineAgent({
  entry: async (ctx: JobContext) => {
    await ctx.connect()
    const participant = await ctx.waitForParticipant()
    let state = parseState(participant.metadata)
    const setup = voiceSetup(state.language, process.env)

    const publish = (next: FormState) => {
      state = next
      // the website updates the form on screen from this
      void ctx.room.localParticipant
        ?.sendText(JSON.stringify({ values: next.values, current: next.current, done: next.done, history: next.history }), { topic: 'formease.state' })
        .catch((error: unknown) => console.warn('formease_publish_failed', error))
    }

    const session = new voice.AgentSession({
      stt: new inference.STT({
        model: setup.stt.model as never,
        language: setup.stt.language as never,
        // Deepgram: expect these words (Aadhaar, MeeSeva, ...)
        ...(setup.stt.model.startsWith('deepgram/') ? { modelOptions: { keyterm: KEY_TERMS } as never } : {}),
      }),
      tts: new inference.TTS({ model: setup.tts.model, voice: setup.tts.voice, language: setup.tts.language as never }),
      // People pause inside long numbers ("6303 … 22 … 96"): allow up to 3 s before answering.
      turnHandling: { endpointing: { minDelay: 700, maxDelay: 3000 } },
    })

    const agent = new FormAgent(state, publish)

    // the website sends form changes made by tapping or typing while live
    ctx.room.registerTextStreamHandler('formease.sync', async (reader) => {
      try {
        const next = JSON.parse(await reader.readAll()) as Partial<FormState>
        state = { ...state, ...next }
        agent.sync(next)
      } catch (error) {
        console.warn('formease_sync_failed', error)
      }
    })

    await session.start({ agent, room: ctx.room })

    // start by asking the current question (or starting the form)
    let opening = lastQuestion(state)
    if (!opening) {
      try {
        const first = await engineTurn(state, '', { api: API, start: true })
        publish(applyTurn(state, '', first))
        agent.sync(state)
        opening = first.speech || first.text
      } catch {
        opening = sorry(state.language)
      }
    }
    session.say(opening, { allowInterruptions: true })
  },
})

// `node dist/agent.js dev|start|download-files` (LiveKit Cloud runs `start`)
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url), agentName: AGENT_NAME }))
}
