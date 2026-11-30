#!/usr/bin/env node
// Live quality check for the deployed voice agent ("training without training").
// Plays realistic conversations — messy speech, mixed languages, feelings, side questions,
// corrections — against a Worker URL and checks what the agent understood.
//
// Usage:  node scripts/eval-agent.mjs [https://your-worker.workers.dev]
// Run it after every prompt or model change, and add a case whenever a real user gets stuck.

const BASE = (process.argv[2] || process.env.FORMEASE_API || 'https://formeaseai.callora-relay-prototype.workers.dev').replace(/\/+$/, '')

const ENROL = { purpose: 'Enrolment', resident_status: 'Resident Indian' }
const AT_MOBILE = { ...ENROL, full_name: 'RAVI KUMAR', gender: 'Male', date_of_birth: '1995-08-15', dob_type: 'Declared' }

const CASES = [
  { name: 'EN: two details in one breath', lang: 'en', values: ENROL, current: 'full_name',
    say: 'my name is Ravi Kumar and I was born on 15th August 1995',
    expect: { values: { full_name: 'RAVI KUMAR', date_of_birth: '1995-08-15' } } },
  { name: 'EN: spoken digits with double', lang: 'en', values: AT_MOBILE, current: 'mobile',
    say: 'nine eight four eight zero one two three double four', expect: { values: { mobile: '9848012344' } } },
  { name: 'EN: side question keeps the field', lang: 'en', values: AT_MOBILE, current: 'mobile',
    say: 'why do you need my phone number, will someone call me?', expect: { current: 'mobile', intent: 'question' } },
  { name: 'EN: worried user gets reassurance', lang: 'en', values: AT_MOBILE, current: 'mobile',
    say: 'I am really scared I will make a mistake and they will reject it', expect: { current: 'mobile', emotionIn: ['worried', 'nervous'] } },
  { name: 'TE: Telugu gender word', lang: 'te', values: { ...ENROL, full_name: 'LAKSHMI' }, current: 'gender',
    say: 'నేను ఆడది', expect: { values: { gender: 'Female' }, script: 'te' } },
  { name: 'TE: Telugu number words', lang: 'te', values: AT_MOBILE, current: 'mobile',
    say: 'నా నంబర్ తొమ్మిది ఎనిమిది నాలుగు ఎనిమిది సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు', expect: { values: { mobile: '9848012345' } } },
  { name: 'TE: confused user', lang: 'te', values: AT_MOBILE, current: 'basis',
    say: 'నాకు ఇది అర్థం కావడం లేదు, ఏం చెప్పాలి?', expect: { current: 'basis', emotionIn: ['confused'], script: 'te' } },
  { name: 'HI: Hinglish new Aadhaar', lang: 'hi', values: {}, current: 'purpose',
    say: 'mujhe naya aadhaar card banwana hai', expect: { values: { purpose: 'Enrolment' }, script: 'hi' } },
  { name: 'HI: frustrated user', lang: 'hi', values: AT_MOBILE, current: 'mobile',
    say: 'बार बार गलत हो रहा है, मैं परेशान हो गया हूँ', expect: { current: 'mobile', emotionIn: ['frustrated', 'angry'] } },
  { name: 'HI: correction by voice', lang: 'hi', values: { ...AT_MOBILE, mobile: '9848012345' }, current: 'email',
    say: 'रुको, मेरा नाम गलत लिखा है, बदलना है', expect: { current: 'full_name' } },
  { name: 'EN: wrong length number is rejected', lang: 'en', values: AT_MOBILE, current: 'mobile',
    say: 'my number is 98480 123', expect: { current: 'mobile', issue: 'mobile_length' } },
  { name: 'EN: required field cannot be skipped', lang: 'en', values: ENROL, current: 'full_name',
    say: 'skip this', expect: { current: 'full_name' } },
  { name: 'EN: PIN code fills district and state', lang: 'en', values: { ...AT_MOBILE, mobile: '9848012345', _skip_email: '1', basis: 'Document verification' }, current: 'pincode',
    say: '500032', expect: { values: { pincode: '500032' }, filled: ['district', 'state'] } },
]

const scriptRe = { te: /[ఀ-౿]/, hi: /[ऀ-ॿ]/ }

async function run(test) {
  const started = Date.now()
  const response = await fetch(`${BASE}/api/forms/converse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ form_key: 'aadhaar-card', values: test.values, message: test.say, language: test.lang, current_field: test.current, history: [] }),
  })
  const ms = Date.now() - started
  if (!response.ok) return { ok: false, ms, problems: [`HTTP ${response.status}`], reply: await response.text() }
  const turn = await response.json()
  const problems = []
  const e = test.expect
  for (const [field, value] of Object.entries(e.values ?? {})) if (turn.values?.[field] !== value) problems.push(`${field}=${JSON.stringify(turn.values?.[field])} (want ${value})`)
  if (e.current && turn.current !== e.current) problems.push(`asked ${turn.current} (want ${e.current})`)
  if (e.intent && turn.intent !== e.intent) problems.push(`intent ${turn.intent} (want ${e.intent})`)
  if (e.emotionIn && !e.emotionIn.includes(turn.emotion)) problems.push(`emotion ${turn.emotion} (want ${e.emotionIn.join('/')})`)
  if (e.issue && !turn.issues?.some((i) => i.type === e.issue)) problems.push(`no ${e.issue} issue`)
  if (e.script && !scriptRe[e.script].test(turn.text)) problems.push(`reply not in ${e.script} script`)
  for (const field of e.filled ?? []) if (!turn.values?.[field]) problems.push(`${field} not auto-filled`)
  return { ok: problems.length === 0, ms, problems, reply: turn.text, model: turn.model }
}

console.log(`Evaluating ${BASE}\n`)
let pass = 0
const times = []
for (const test of CASES) {
  try {
    const result = await run(test)
    times.push(result.ms)
    if (result.ok) pass += 1
    console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${test.name}  (${result.ms} ms, ${result.model ?? '?'})`)
    if (!result.ok) console.log(`      ${result.problems.join('; ')}\n      reply: ${String(result.reply).slice(0, 220)}`)
  } catch (error) {
    console.log(`ERROR ${test.name}: ${error.message}`)
  }
}
times.sort((a, b) => a - b)
console.log(`\n${pass}/${CASES.length} passed · median ${times[Math.floor(times.length / 2)] ?? '-'} ms`)
process.exit(pass === CASES.length ? 0 : 1)
