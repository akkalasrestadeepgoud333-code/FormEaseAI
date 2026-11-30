// Talk live (LiveKit): the server's config and token endpoints.
import { liveConfig, liveToken, stateMetadata } from '../worker/src/live'
import type { Env } from '../worker/src/types'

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

// switched off without keys, never a crash
const off = {} as Env
eq('config off', ((await liveConfig(off).json()) as { enabled: boolean }).enabled, false)
const denied = await liveToken(new Request('https://x/api/live/token', { method: 'POST', body: '{}' }), off)
eq('token 503 without keys', [denied.status, ((await denied.json()) as { code: string }).code], [503, 'LIVE_DISABLED'])

// with keys: a signed token for a new room, the FormEase agent dispatched into it, the form state attached
const env = { LIVEKIT_URL: 'wss://demo.livekit.cloud', LIVEKIT_API_KEY: 'APIdemo', LIVEKIT_API_SECRET: 'secret-secret-secret-secret-secret-1234' } as Env
eq('config on', ((await liveConfig(env).json()) as { enabled: boolean }).enabled, true)
const state = { form_key: 'pan-card', language: 'telugu', values: { full_name: 'RAVI', _bad: 5 }, current: 'gender', history: [{ role: 'assistant', text: 'Gender?' }, { role: 'hacker', text: 'x' }] }
const res = await liveToken(new Request('https://x/api/live/token', { method: 'POST', body: JSON.stringify(state), headers: { 'cf-connecting-ip': '1.2.3.4' } }), env)
const data = (await res.json()) as { url: string; token: string; room: string }
eq('token ok', [res.status, data.url, data.room.startsWith('formease-')], [200, 'wss://demo.livekit.cloud', true])
const claims = JSON.parse(Buffer.from(data.token.split('.')[1], 'base64url').toString())
eq('issuer is the API key', claims.iss, 'APIdemo')
eq('room grant', [claims.video.roomJoin, claims.video.room === data.room, claims.video.canPublish, claims.video.canPublishData], [true, true, true, true])
eq('agent dispatched', claims.roomConfig.agents[0].agentName, 'formease')
const meta = JSON.parse(claims.metadata)
eq('state in metadata', [meta.form_key, meta.language, meta.values.full_name, meta.current], ['pan-card', 'telugu', 'RAVI', 'gender'])
eq('junk dropped', [meta.values._bad, meta.history.length], [undefined, 1])
eq('expires', claims.exp - claims.nbf <= 30 * 60 + 5, true)
// signature checks out with the secret
const [h, p, sig] = data.token.split('.')
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.LIVEKIT_API_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
eq('signature valid', await crypto.subtle.verify('HMAC', key, Buffer.from(sig, 'base64url'), new TextEncoder().encode(`${h}.${p}`)), true)

// one visitor can't use up the shared free minutes
let last = 200
for (let i = 0; i < 8; i += 1) last = (await liveToken(new Request('https://x', { method: 'POST', body: '{}', headers: { 'cf-connecting-ip': '9.9.9.9' } }), env)).status
eq('rate limit', last, 429)
eq('metadata language default', JSON.parse(stateMetadata({ language: 'klingon' })).language, 'english')

console.log(`\n${passed} passed, ${failed} failed`)
if (failed) process.exit(1)
