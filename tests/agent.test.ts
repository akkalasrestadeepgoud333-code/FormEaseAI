// Run with: npm test
// Tests the Worker voice agent with a fake AI model (no network, no Cloudflare account needed).
import { formTurn, redact } from '../worker/src/agent'
import { findTemplate } from '../shared/forms/templates'
import type { Env } from '../worker/src/types'

let passed = 0
let failed = 0
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) passed += 1
  else {
    failed += 1
    console.log(`FAIL ${name}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`)
  }
}
function truthy(name: string, value: unknown) { eq(name, Boolean(value), true) }

let calls = 0
let nextReply: unknown = {}
let fail = false
// Like the real Workers AI binding, run() uses a private field, so it only works when it is
// called as a method. (A detached call crashed every AI request once — this test guards it.)
class FakeAi {
  #options = { ready: true }
  async run() {
    if (!this.#options.ready) throw new Error('not ready')
    calls += 1
    if (fail) throw new Error('4006: you have used up your daily free allocation of 10,000 neurons')
    return { response: JSON.stringify(nextReply) }
  }
}
const env = {
  AI: new FakeAi(),
  DB: null,
  ASSETS: null,
  AI_MODELS: '@cf/test/model-a',
} as unknown as Env

const aadhaar = findTemplate('aadhaar-card')
const base = { purpose: 'Enrolment', resident_status: 'Resident Indian' }

async function main() {
  // 0. the AI binding must really be called (not crash before reaching it)
  calls = 0
  nextReply = { intent: 'question', updates: [], emotion: 'curious', reply: 'ok' }
  await formTurn(env, { template: aadhaar, values: base, message: 'why do you need my name, what is it used for?', lang: 'en', current: 'full_name' })
  eq('binding: AI actually called', calls, 1)

  // privacy: numbers and emails from earlier turns are hidden from the AI provider
  eq('redact numbers', redact('my aadhaar is 4991 1866 5246 and mobile 98480-12345'), 'my aadhaar is [12 digits] and mobile [10 digits]')
  eq('redact email', redact('mail ravi.k@gmail.com'), 'mail [email]')

  // 1. several details in one sentence
  calls = 0
  nextReply = { intent: 'answer', updates: [{ field: 'full_name', value: 'Ravi Kumar' }, { field: 'date_of_birth', value: '1990-05-05' }], emotion: 'neutral', reply: 'Thank you!' }
  let turn = await formTurn(env, { template: aadhaar, values: base, message: 'My name is Ravi Kumar and I was born on 5th May 1990', lang: 'en', current: 'full_name' })
  eq('multi: name', turn.values.full_name, 'RAVI KUMAR')
  eq('multi: dob', turn.values.date_of_birth, '1990-05-05')
  eq('multi: next is gender', turn.current, 'gender')
  eq('multi: model called once', calls, 1)
  truthy('multi: reads back name', turn.text.includes('RAVI KUMAR'))

  // 2. clean short answer => no model call (saves free quota)
  calls = 0
  turn = await formTurn(env, { template: aadhaar, values: { ...base, full_name: 'RAVI' }, message: 'male', lang: 'en', current: 'gender' })
  eq('clean answer: no AI call', calls, 0)
  eq('clean answer: value', turn.values.gender, 'Male')

  // 3. side question keeps the same field
  const atMobile = { ...base, full_name: 'RAVI', gender: 'Male', date_of_birth: '1990-05-05', dob_type: 'Declared' }
  nextReply = { intent: 'question', updates: [], emotion: 'curious', reply: 'OTPs for Aadhaar come to this number. Nobody will call you.' }
  turn = await formTurn(env, { template: aadhaar, values: atMobile, message: 'why do you need my phone? will they call me?', lang: 'en', current: 'mobile' })
  eq('question: still mobile', turn.current, 'mobile')
  truthy('question: answer included', turn.text.includes('OTPs'))
  truthy('question: re-asks', turn.text.includes('10-digit'))

  // 4. model proposes an invalid number => engine rejects it
  nextReply = { intent: 'answer', updates: [{ field: 'mobile', value: '98480123' }], emotion: 'neutral', reply: '' }
  turn = await formTurn(env, { template: aadhaar, values: atMobile, message: 'my number is nine eight four eight zero one two three', lang: 'en', current: 'mobile' })
  eq('invalid: not saved', turn.values.mobile, undefined)
  eq('invalid: issue type', turn.issues[0]?.type, 'mobile_length')
  eq('invalid: stays', turn.current, 'mobile')

  // 5. emotion merge: lexicon catches fear even if the model says neutral
  nextReply = { intent: 'answer', updates: [], emotion: 'neutral', reply: '' }
  turn = await formTurn(env, { template: aadhaar, values: atMobile, message: 'I am really scared I will make a mistake', lang: 'en', current: 'mobile' })
  eq('emotion: worried', turn.emotion, 'worried')
  eq('emotion: slower speech', turn.pace, 0.88)

  // 6. Telugu reply language and Telugu numbers
  nextReply = { intent: 'answer', updates: [{ field: 'mobile', value: '9848012345' }], emotion: 'neutral', reply: 'సరే.' }
  turn = await formTurn(env, { template: aadhaar, values: atMobile, message: 'నా నంబర్ తొమ్మిది ఎనిమిది నాలుగు ఎనిమిది సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు అండి', lang: 'te', current: 'mobile' })
  eq('telugu: mobile saved', turn.values.mobile, '9848012345')
  truthy('telugu: telugu text', /[ఀ-౿]/.test(turn.text))

  // 7. correction by voice
  nextReply = { intent: 'correction', updates: [], target_field: 'full_name', emotion: 'neutral', reply: '' }
  turn = await formTurn(env, { template: aadhaar, values: { ...atMobile, mobile: '9848012345' }, message: 'wait, I spelled my name wrong earlier', lang: 'en', current: 'email' })
  eq('correction: jumps to name', turn.current, 'full_name')

  // 8. all AI providers out of quota => rule engine still works
  fail = true
  calls = 0
  turn = await formTurn(env, { template: aadhaar, values: atMobile, message: 'my mobile number is 98480 12345 okay?', lang: 'hi', current: 'mobile' })
  eq('fallback: value saved', turn.values.mobile, '9848012345')
  eq('fallback: engine', turn.model, 'rules')
  calls = 0
  turn = await formTurn(env, { template: aadhaar, values: atMobile, message: 'mera number 98480 12345 hai, theek?', lang: 'hi', current: 'mobile' })
  eq('fallback: provider on cooldown, no retry', calls, 0)
  fail = false

  // 9. the reported bug through the AI path: model wrongly proposes "2222", engine rebuilds the number
  calls = 0
  nextReply = { intent: 'answer', updates: [{ field: 'mobile', value: '63032296' }], emotion: 'neutral', reply: '' }
  turn = await formTurn(env, { template: aadhaar, values: atMobile, message: 'my number is 630322 96', lang: 'en', current: 'mobile' })
  eq('ai repair: first try rejected', turn.current, 'mobile')
  calls = 0
  turn = await formTurn(env, { template: aadhaar, values: turn.values, message: 'exactly like I said 22 22', lang: 'en', current: 'mobile' })
  eq('ai repair: no AI call needed', calls, 0)
  eq('ai repair: proposes', turn.values._pending_mobile, '6303222296')
  turn = await formTurn(env, { template: aadhaar, values: turn.values, message: 'haan sahi hai', lang: 'hi', current: 'mobile' })
  eq('ai repair: confirmed in Hindi', turn.values.mobile, '6303222296')

  console.log(`\n${passed} passed, ${failed} failed`)
  if (failed) process.exit(1)
}
void main()
