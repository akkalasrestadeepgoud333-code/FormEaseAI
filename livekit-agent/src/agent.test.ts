// Tests for the FormEase LiveKit agent logic. Run: npm test
import { llm, voice } from '@livekit/agents'
import { FormAgent } from './agent.js'
import { applyTurn, engineTurn, parseState, voiceSetup, type FormState } from './formease.js'

let passed = 0
let failed = 0
function eq(name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a === e) passed += 1
  else {
    failed += 1
    console.log(`FAIL ${name}\n  expected: ${e}\n  actual:   ${a}`)
  }
}

// voices: Telugu must not use Nova-3 (no Telugu); everything overridable
eq('stt en', voiceSetup('english').stt, { model: 'deepgram/nova-3', language: 'en-IN' })
eq('stt hi', voiceSetup('hindi').stt, { model: 'deepgram/nova-3', language: 'hi' })
eq('stt te', voiceSetup('telugu').stt, { model: 'cartesia/ink-whisper', language: 'te' })
eq('tts te', voiceSetup('telugu').tts.language, 'te')
eq('override voice', voiceSetup('hindi', { FORMEASE_TTS_VOICE_HI: 'Puck' }).tts.voice, 'Puck')

// state from the website, with bad input never crashing
eq('state default', parseState(undefined).form_key, 'aadhaar-card')
eq('state bad json', parseState('{oops').language, 'english')
const site = parseState(JSON.stringify({ form_key: 'pan-card', language: 'telugu', values: { gender: 'Male' }, current: 'full_name', history: [{ role: 'assistant', text: 'Name?' }] }))
eq('state parsed', [site.form_key, site.language, site.values.gender, site.current], ['pan-card', 'telugu', 'Male', 'full_name'])

// engine call: sends voice:true and the state; applies the reply
let sent: Record<string, unknown> = {}
const fakeFetch = (async (_url: string, init: RequestInit) => {
  sent = JSON.parse(String(init.body))
  return new Response(JSON.stringify({ text: 'Okay — RAVI. What is your gender?', speech: 'Okay, Ravi. What is your gender?', values: { full_name: 'RAVI' }, current: 'gender', done: false }))
}) as typeof fetch
const turn = await engineTurn(site, 'my name is ravi', { fetchImpl: fakeFetch })
eq('request voice flag', [sent.voice, sent.message, sent.form_key, sent.current_field, sent.language], [true, 'my name is ravi', 'pan-card', 'full_name', 'telugu'])
const next = applyTurn(site, 'my name is ravi', turn)
eq('applied', [next.values.full_name, next.current, next.history.length], ['RAVI', 'gender', 3])

// the agent hook: person speaks -> engine -> agent says the engine's reply, no LLM reply
const realFetch = globalThis.fetch
globalThis.fetch = fakeFetch
const published: FormState[] = []
const spoken: string[] = []
const agent = new FormAgent(site, (s) => published.push(s))
Object.defineProperty(agent, 'session', { value: { say: (text: string) => spoken.push(text) } })
let stopped = false
try {
  await agent.onUserTurnCompleted(llm.ChatContext.empty(), llm.ChatMessage.create({ role: 'user', content: 'my name is ravi' }))
} catch (error) {
  stopped = error instanceof voice.StopResponse
}
eq('agent spoke engine reply', spoken, ['Okay, Ravi. What is your gender?'])
eq('agent published state', published[0]?.current, 'gender')
eq('agent stopped LLM reply', stopped, true)

// server down: the agent apologises instead of going silent
globalThis.fetch = (async () => new Response('down', { status: 502 })) as typeof fetch
spoken.length = 0
try {
  await agent.onUserTurnCompleted(llm.ChatContext.empty(), llm.ChatMessage.create({ role: 'user', content: 'hello' }))
} catch {
  // StopResponse
}
eq('server down -> sorry', spoken[0]?.startsWith('క్షమించండి'), true)
globalThis.fetch = realFetch

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
