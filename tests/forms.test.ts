// Run with: npm test
// Unit tests for the shared form engine (no network, no AI model needed).
import { digitsFrom, parseAnswer, parseDateValue, parseYesNo, verhoeffValid, matchOptions } from '../shared/forms/parse'
import { deterministicTurn, detectCommand, nextField, progressOf, startTurn, visibleFields } from '../shared/forms/engine'
import { detectFormRequest, findTemplate } from '../shared/forms/templates'
import { detectEmotion } from '../shared/forms/emotion'
import type { Lang, Values } from '../shared/forms/types'

let passed = 0
let failed = 0
function eq(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) passed += 1
  else {
    failed += 1
    console.log(`FAIL ${name}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`)
  }
}
function truthy(name: string, value: unknown) { eq(name, Boolean(value), true) }

// --- numbers
eq('digits words en', digitsFrom('nine eight four eight zero one two three four five'), '9848012345')
eq('digits double', digitsFrom('nine double eight four triple zero'), '988400 0'.replace(' ', '') )
eq('digits hindi', digitsFrom('नौ आठ चार आठ शून्य एक दो तीन चार पांच'), '9848012345')
eq('digits telugu', digitsFrom('తొమ్మిది ఎనిమిది నాలుగు ఎనిమిది సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు'), '9848012345')
eq('digits devanagari numerals', digitsFrom('९८४८०१२३४५'), '9848012345')
eq('digits telugu numerals', digitsFrom('౯౮౪౮౦౧౨౩౪౫'), '9848012345')
eq('digits tens', digitsFrom('ninety eight forty eight'), '9848')

// --- dates
eq('date dmy', parseDateValue('15/08/1995'), '1995-08-15')
eq('date iso', parseDateValue('1995-08-15'), '1995-08-15')
eq('date words', parseDateValue('15 August 1995'), '1995-08-15')
eq('date ordinal words', parseDateValue('fifteenth of august nineteen ninety five'), '1995-08-15')
eq('date two thousand', parseDateValue('5th may two thousand two'), '2002-05-05')
eq('date hindi', parseDateValue('15 अगस्त 1995'), '1995-08-15')
eq('date telugu', parseDateValue('15 ఆగస్టు 1995'), '1995-08-15')
eq('date invalid', parseDateValue('31/02/1995'), null)
eq('date compact', parseDateValue('15081995'), '1995-08-15')

// --- yes / no
eq('yes en', parseYesNo('yes I agree'), 'Yes')
eq('yes te', parseYesNo('అవునండి'), 'Yes')
eq('no hi', parseYesNo('नहीं'), 'No')
eq('hindi naam is not no', parseYesNo('मेरा नाम'), null)

// --- aadhaar checksum
truthy('verhoeff known valid', verhoeffValid('499118665246'))
eq('verhoeff invalid', verhoeffValid('499118665245'), false)

const aadhaar = findTemplate('aadhaar-card')
const f = (id: string) => aadhaar.fields.find((x) => x.id === id)!

eq('name cleaned', parseAnswer(f('full_name'), 'My name is Mr. Ravi Kumar'), { ok: true, value: 'RAVI KUMAR' })
eq('name hindi prefix', parseAnswer(f('full_name'), 'मेरा नाम सीता देवी है'), { ok: true, value: 'सीता देवी' })
eq('name telugu prefix', parseAnswer(f('full_name'), 'నా పేరు లక్ష్మి'), { ok: true, value: 'లక్ష్మి' })
eq('mobile +91', (parseAnswer(f('mobile'), '+91 98480 12345') as { value: string }).value, '9848012345')
eq('mobile wrong start', parseAnswer(f('mobile'), '1234567890').ok, false)
eq('pincode ok', (parseAnswer(f('pincode'), 'five zero zero zero three two') as { value: string }).value, '500032')
eq('aadhaar spaced', (parseAnswer(f('aadhaar_number'), '4991 1866 5246') as { value: string }).value, '4991 1866 5246')
eq('aadhaar bad checksum', (parseAnswer(f('aadhaar_number'), '4991 1866 5245') as { errorType: string }).errorType, 'aadhaar_checksum')
eq('gender te', (parseAnswer(f('gender'), 'స్త్రీ') as { value: string }).value, 'Female')
eq('gender female not male', (parseAnswer(f('gender'), 'I am female') as { value: string }).value, 'Female')
eq('gender male', (parseAnswer(f('gender'), 'male') as { value: string }).value, 'Male')
eq('purpose hindi new', (parseAnswer(f('purpose'), 'मुझे नया आधार चाहिए') as { value: string }).value, 'Enrolment')
eq('purpose te update', (parseAnswer(f('purpose'), 'అప్‌డేట్ చేయాలి') as { value: string }).value, 'Update')
eq('multi update', (parseAnswer(f('update_items'), 'address and mobile number') as { value: string }).value, 'Address, Mobile')
eq('email spoken', (parseAnswer(f('email'), 'ravi dot kumar at the rate gmail dot com') as { value: string }).value, 'ravi.kumar@gmail.com')
eq('option by number', matchOptions('2', f('gender').options!).map((o) => o.value), ['Male'])

// --- commands
eq('cmd skip te', detectCommand('వదిలేయి').command, 'skip')
eq('cmd why hi', detectCommand('क्यों?').command, 'why')
eq('cmd change mobile', detectCommand('change my mobile number'), { command: 'change', target: 'mobile number' })
eq('cmd change te', detectCommand('మొబైల్ నంబర్ మార్చు').command, 'change')

// --- form detection
eq('detect aadhaar en', detectFormRequest('I want to apply for aadhaar'), 'aadhaar-card')
eq('detect aadhaar te', detectFormRequest('నాకు కొత్త ఆధార్ కావాలి'), 'aadhaar-card')
eq('detect pan hi', detectFormRequest('मुझे पैन कार्ड बनवाना है'), 'pan-card')
eq('no detect fee question', detectFormRequest('what is the passport fee?'), null)

// --- emotion
eq('emotion worried', detectEmotion('I am scared I will make a mistake'), 'worried')
eq('emotion confused te', detectEmotion('నాకు అర్థం కాలేదు'), 'confused')
eq('emotion frustrated hi', detectEmotion('बार बार गलत हो रहा है'), 'frustrated')
eq('emotion no problem', detectEmotion('no problem, continue'), 'neutral')

// --- visibility
eq('enrolment hides aadhaar number', visibleFields(aadhaar, { purpose: 'Enrolment' }).some((x) => x.id === 'aadhaar_number'), false)
eq('update shows aadhaar number', visibleFields(aadhaar, { purpose: 'Update' }).some((x) => x.id === 'aadhaar_number'), true)
eq('mobile-only update hides address', visibleFields(aadhaar, { purpose: 'Update', update_items: 'Mobile' }).some((x) => x.id === 'pincode'), false)
eq('hof hides poa', visibleFields(aadhaar, { purpose: 'Enrolment', basis: 'Head of Family' }).some((x) => x.id === 'poa_document'), false)

// --- full conversations, rules only
function run(lang: Lang, answers: string[], initial: Values = {}) {
  let values: Values = { ...initial }
  let current: string | null = startTurn(aadhaar, values, lang).current
  const history: Array<{ role: string; text: string }> = []
  const log: string[] = []
  for (const answer of answers) {
    const turn = deterministicTurn({ template: aadhaar, values, message: answer, lang, current, history })
    history.push({ role: 'user', text: answer }, { role: 'assistant', text: turn.text })
    log.push(`> ${answer}\n< [${turn.intent}] ${turn.text}`)
    values = turn.values
    current = turn.current
    if (turn.done) break
  }
  return { values, current, log, progress: progressOf(aadhaar, values) }
}

const en = run('en', [
  'new aadhaar', 'I live in India', 'My name is Ravi Kumar', 'male', '15/08/1995', 'yes',
  '98480 12345', 'skip', 'my own documents', '500032', 'Gachibowli', 'Hyderabad', 'skip', 'skip',
  'H.No 4-12', 'no', 'skip', 'skip', 'Rangareddy', 'Telangana', 'voter id', 'electricity bill', 'birth certificate', 'yes',
])
eq('en flow done', en.current, null)
eq('en flow name', en.values.full_name, 'RAVI KUMAR')
eq('en flow dob', en.values.date_of_birth, '1995-08-15')
eq('en flow poa', en.values.poa_document, 'Electricity bill')
eq('en flow progress', en.progress.percent, 100)
if (en.current !== null) console.log(en.log.join('\n'))

const te = run('te', [
  'కొత్త ఆధార్', 'భారతదేశంలో', 'నా పేరు లక్ష్మి దేవి', 'స్త్రీ', '5 మే 1990', 'లేదు',
  'తొమ్మిది ఎనిమిది నాలుగు ఎనిమిది సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు', 'వదిలేయి', 'సొంత పత్రాలు', '506002',
  'వరంగల్', 'వరంగల్', 'వదిలేయి', 'వదిలేయి', '4-12', 'లేదు', 'వదిలేయి', 'వదిలేయి', 'వరంగల్', 'తెలంగాణ', 'రేషన్ కార్డు', 'కరెంట్ బిల్లు', 'అవును',
])
eq('te flow done', te.current, null)
eq('te dob declared', te.values.dob_type, 'Declared')
eq('te mobile', te.values.mobile, '9848012345')
if (te.current !== null) console.log(te.log.join('\n'))

const required = run('hi', ['नया आधार', 'भारत', 'छोड़ो'])
eq('hi cannot skip name', required.current, 'full_name')

const why = deterministicTurn({ template: aadhaar, values: { purpose: 'Enrolment', resident_status: 'Resident Indian' }, message: 'ఎందుకు?', lang: 'te', current: 'full_name' })
eq('why keeps field', why.current, 'full_name')
truthy('why explains', why.text.includes('పత్రాల'))

const bad = deterministicTurn({ template: aadhaar, values: { purpose: 'Enrolment', resident_status: 'Resident Indian', full_name: 'A B', gender: 'Male', date_of_birth: '1990-01-01', dob_type: 'Declared' }, message: '12345', lang: 'en', current: 'mobile' })
eq('bad mobile stays', bad.current, 'mobile')
truthy('bad mobile message', bad.text.includes('10 digits'))

const change = deterministicTurn({ template: aadhaar, values: en.values, message: 'change my mobile number', lang: 'en', current: null })
eq('change jumps to mobile', change.current, 'mobile')

eq('next field initial', nextField(aadhaar, {})?.id, 'purpose')

console.log(`\n${passed} passed, ${failed} failed`)
if (failed) process.exit(1)
