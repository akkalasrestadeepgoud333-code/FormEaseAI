// Run with: npm test
// Unit tests for the shared form engine (no network, no AI model needed).
import { digitsFrom, parseAnswer, parseDateValue, parseYesNo, verhoeffValid, matchOptions } from '../shared/forms/parse'
import { deterministicTurn, detectCommand, fieldOptions, nextField, parseFor, progressOf, startTurn, visibleFields } from '../shared/forms/engine'
import { detectFormRequest, findTemplate, FORM_TRIGGERS } from '../shared/forms/templates'
import { detectEmotion } from '../shared/forms/emotion'
import { correctPlaces } from '../shared/forms/places'
import type { FormField, Lang, Values } from '../shared/forms/types'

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
eq('digits: "do" in English sentence is not 2', digitsFrom('why do you need my phone number'), '')
eq('digits: hinglish number words', digitsFrom('nau aath chaar aath shunya ek do teen chaar paanch'), '9848012345')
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

// --- the reported bug: "630322 22 96" heard as 8 digits, then "I said 22 22"
{
  const atMobile = { purpose: 'Enrolment', resident_status: 'Resident Indian', full_name: 'RAVI', gender: 'Male', date_of_birth: '1995-08-15', dob_type: 'Declared' }
  const first = deterministicTurn({ template: aadhaar, values: atMobile, message: '630322 96', lang: 'en', current: 'mobile' })
  eq('repair: first try rejected', first.current, 'mobile')
  truthy('repair: shows heard digits', first.text.includes('6303 2296'))
  const second = deterministicTurn({ template: aadhaar, values: first.values, message: 'exactly like I said 22 22', lang: 'en', current: 'mobile' })
  eq('repair: asks to confirm', second.intent, 'confirm_number')
  truthy('repair: proposes full number', second.text.includes('63032 22296'))
  eq('repair: yes/no buttons', second.options.map((o) => o.value), ['Yes', 'No'])
  const third = deterministicTurn({ template: aadhaar, values: second.values, message: 'yes', lang: 'en', current: 'mobile' })
  eq('repair: saved', third.values.mobile, '6303222296')
  eq('repair: moves on', third.current, 'email')
  const missed = deterministicTurn({ template: aadhaar, values: first.values, message: 'you missed 22', lang: 'te', current: 'mobile' })
  eq('repair: short fragment', missed.values._pending_mobile, '6303222296')
  const no = deterministicTurn({ template: aadhaar, values: second.values, message: 'no', lang: 'en', current: 'mobile' })
  eq('repair: no -> ask again', no.current, 'mobile')
  eq('repair: no clears guess', no.values._pending_mobile, undefined)
  const fresh = deterministicTurn({ template: aadhaar, values: second.values, message: '6303222296', lang: 'en', current: 'mobile' })
  eq('repair: fresh full number accepted', fresh.values.mobile, '6303222296')
}

// --- found while the AI quota was used up
{
  const v = { purpose: 'Enrolment', resident_status: 'Resident Indian' }
  const multi = deterministicTurn({ template: aadhaar, values: v, message: 'my name is ravi kumar reddy and I was born on fifth may nineteen ninety', lang: 'en', current: 'full_name' })
  eq('rules: name cut at "and"', multi.values.full_name, 'RAVI KUMAR REDDY')
  eq('rules: dob from same sentence', multi.values.date_of_birth, '1990-05-05')
  const q = deterministicTurn({ template: aadhaar, values: v, message: 'ఎందుకు నా పేరు కావాలి? ఇంకెవరైనా చూస్తారా?', lang: 'te', current: 'full_name' })
  eq('rules: telugu question not saved as name', q.values.full_name, undefined)
  eq('rules: question explains', q.intent, 'explain')
  const hq = deterministicTurn({ template: aadhaar, values: v, message: 'मेरा नाम क्यों चाहिए?', lang: 'hi', current: 'full_name' })
  eq('rules: hindi question not saved', hq.values.full_name, undefined)
  const plain = deterministicTurn({ template: aadhaar, values: v, message: 'Lakshmi Devi', lang: 'en', current: 'full_name' })
  eq('rules: plain name still fine', plain.values.full_name, 'LAKSHMI DEVI')
}

// --- the five forms built from the uploaded official PDFs
function runForm(key: string, lang: Lang, answers: string[]) {
  const template = findTemplate(key)
  let values: Values = {}
  let current: string | null = startTurn(template, values, lang).current
  const log: string[] = []
  for (const answer of answers) {
    const turn = deterministicTurn({ template, values, message: answer, lang, current })
    log.push(`[${current}] > ${answer}\n   < ${turn.text}`)
    values = turn.values
    current = turn.current
    if (turn.done) break
  }
  return { values, current, log }
}
{
  const income = runForm('income-certificate', 'en', ['Hanamkonda', 'Lakshmi Devi', 'skip', 'female', 'husband', 'Ramesh Kumar', 'skip',
    '506001', 'Hanamkonda', 'skip', '4-12-7', 'Hanumakonda', 'Telangana', 'yes', 'skip', '1980', 'scholarship', '60000', 'yes', 'no', 'yes'])
  eq('income: done', income.current, null)
  eq('income: approx year used when DOB skipped', income.values.approx_birth_year, '1980')
  eq('income: amount', income.values.annual_income, '60000')
  eq('income: purpose', income.values.purpose, 'Scholarship / fee reimbursement')
  if (income.current !== null) console.log(income.log.join('\n'))

  const caste = runForm('caste-certificate', 'te', ['వరంగల్', 'రవి కుమార్', 'వదిలేయి', 'పురుషుడు', 'నాన్న', 'రాము', 'వదిలేయి',
    '506002', 'వరంగల్', 'వదిలేయి', '4-12', 'వరంగల్', 'తెలంగాణ', 'అవును', '15/08/2000', 'లేదు', 'బీసీ బీ', 'పద్మశాలి', 'అవును', 'అవును', 'అవును'])
  eq('caste: done', caste.current, null)
  eq('caste: BC-B', caste.values.category, 'BC-B')
  if (caste.current !== null) console.log(caste.log.join('\n'))

  const residence = runForm('residence-certificate', 'hi', ['हनमकोंडा', 'Ravi Kumar', 'छोड़ो', 'पुरुष', 'पिता', 'Ramu', 'छोड़ो',
    '506002', 'Warangal', 'छोड़ो', '4-12', 'Warangal', 'Telangana', 'नहीं', 'Kazipet, Hanamkonda mandal', '15/08/2000', 'पासपोर्ट', '12', 'राशन', 'हाँ'])
  eq('residence: done', residence.current, null)
  eq('residence: other residence asked', residence.values.ordinary_residence, 'KAZIPET, HANAMKONDA MANDAL')
  if (residence.current !== null) console.log(residence.log.join('\n'))

  const death = runForm('death-certificate', 'en', ['Circle 3 Warangal', '3 March 2024', 'Ramaiah', 'male', 'Venkaiah', 'Lakshmamma',
    'hospital', 'MGM Hospital, Warangal', '3', 'yes', 'Ravi, 4-12 Gandhi Nagar, Warangal 506002', 'Ravi Kumar', '4-12 Gandhi Nagar Warangal 506002', '9848012345'])
  eq('death: done', death.current, null)
  eq('death: hospital branch', death.values.hospital_name, 'MGM HOSPITAL, WARANGAL')
  eq('death: no house address asked', death.values.house_address, undefined)
  if (death.current !== null) console.log(death.log.join('\n'))

  const pan = runForm('pan-card', 'en', ['Madurai Somasundram Kandaswamy', 'M S Kandaswamy', 'male', '02/08/1975', '4991 1866 5246',
    '500032', 'Gachibowli', 'Hyderabad', 'skip', 'Flat 101', 'Rangareddy', 'Telangana', 'resident', '9848012345', 'mk@gmail.com',
    'salary and house rent', 'no', 'Somasundram Kandaswamy', 'Meenakshi Kandaswamy', 'father', 'skip', 'voter id', 'passport', 'birth certificate', 'yes'])
  eq('pan: done', pan.current, null)
  eq('pan: income multi', pan.values.income_sources, 'Salary, House Property')
  eq('pan: no passport for resident', pan.values.passport_number, undefined)
  if (pan.current !== null) console.log(pan.log.join('\n'))

  eq('detect income te', detectFormRequest('నాకు ఆదాయ ధృవీకరణ పత్రం కావాలి'), 'income-certificate')
  eq('detect caste hi', detectFormRequest('मुझे जाति प्रमाण पत्र चाहिए'), 'caste-certificate')
  eq('detect death en', detectFormRequest('I need to apply for a death certificate for my father'), 'death-certificate')
  eq('detect residence', detectFormRequest('help me apply for residence certificate'), 'residence-certificate')
}

// --- the reported bug: 13 digits said, then "just remove the last digit"
{
  const atAadhaar = { purpose: 'Update' }
  const first = deterministicTurn({ template: aadhaar, values: atAadhaar, message: '2345 6789 0124 5', lang: 'en', current: 'aadhaar_number' })
  eq('edit: 13 digits rejected', first.current, 'aadhaar_number')
  const second = deterministicTurn({ template: aadhaar, values: first.values, message: 'just remove the last digit', lang: 'en', current: 'aadhaar_number' })
  eq('edit: asks to confirm', second.intent, 'confirm_number')
  truthy('edit: proposes 12 digits', second.text.includes('2345 6789 0124'))
  const third = deterministicTurn({ template: aadhaar, values: second.values, message: 'yes', lang: 'en', current: 'aadhaar_number' })
  eq('edit: saved', third.values.aadhaar_number, '2345 6789 0124')
  const hi = deterministicTurn({ template: aadhaar, values: first.values, message: 'आखिरी अंक हटा दो', lang: 'hi', current: 'aadhaar_number' })
  eq('edit: hindi remove last', hi.values._pending_aadhaar_number, '2345 6789 0124')
  const te = deterministicTurn({ template: aadhaar, values: first.values, message: 'చివరి అంకె తీసేయండి', lang: 'te', current: 'aadhaar_number' })
  eq('edit: telugu remove last', te.values._pending_aadhaar_number, '2345 6789 0124')
  const firstDigit = deterministicTurn({ template: aadhaar, values: { purpose: 'Update' }, message: '9 2345 6789 0124', lang: 'en', current: 'aadhaar_number' })
  const removeFirst = deterministicTurn({ template: aadhaar, values: firstDigit.values, message: 'delete the first digit', lang: 'en', current: 'aadhaar_number' })
  eq('edit: remove first', removeFirst.values._pending_aadhaar_number, '2345 6789 0124')
  const mob = deterministicTurn({ template: aadhaar, values: { purpose: 'Enrolment', resident_status: 'Resident Indian', full_name: 'RAVI', gender: 'Male', date_of_birth: '1995-08-15', dob_type: 'Declared' }, message: '63032222296', lang: 'en', current: 'mobile' })
  const removeOne = deterministicTurn({ template: aadhaar, values: mob.values, message: 'remove one 2', lang: 'en', current: 'mobile' })
  eq('edit: remove one repeated digit', removeOne.values._pending_mobile, '6303222296')
}

// --- misspelled form names from speech ("Let's fill Adar form.")
eq('detect: adar', detectFormRequest("Let's fill Adar form."), 'aadhaar-card')
eq('detect: adhar', detectFormRequest('lets fill adhar form'), 'aadhaar-card')
eq('detect: pasport', detectFormRequest('help me with pasport'), 'passport')
eq('detect: pen card', detectFormRequest('apply pen card'), 'pan-card')
eq('detect: kavali', detectFormRequest('caste certificate kavali'), 'caste-certificate')
eq('detect: "Aadhaar card fill" heard as "Other cut-fall"', detectFormRequest('Other cut-fall.'), 'aadhaar-card')
eq('detect: "PAN card" heard as "Fan Cut"', detectFormRequest('Fan Cut apply'), 'pan-card')
eq('detect: fee question is not a request', detectFormRequest('what is the aadhar fee?'), null)

// --- spoken names are read back for a spelling check ("Srestadeep" heard as "Dr. Deep")
{
  const atName = { purpose: 'Enrolment', resident_status: 'Resident Indian' }
  const heard = deterministicTurn({ template: aadhaar, values: atName, message: 'Dr. Deep', lang: 'en', current: 'full_name', voice: true })
  eq('name: read back, not saved yet', heard.intent, 'confirm_name')
  eq('name: not saved', heard.values.full_name, undefined)
  truthy('name: shows what was heard', heard.text.includes('DEEP'))
  const no = deterministicTurn({ template: aadhaar, values: heard.values, message: 'no', lang: 'en', current: 'full_name' })
  eq('name: no -> asks to spell', no.intent, 'spell_name')
  const spelled = deterministicTurn({ template: aadhaar, values: no.values, message: 'S R E S T A D E E P', lang: 'en', current: 'full_name', voice: true })
  eq('name: spelled letters saved', spelled.values.full_name, 'SRESTADEEP')
  const inOne = deterministicTurn({ template: aadhaar, values: heard.values, message: 'no it is S R E S T A deep goud', lang: 'en', current: 'full_name', voice: true })
  eq('name: "no it is ..." corrects at once', inOne.values.full_name, 'SRESTA DEEP GOUD')
  const yes = deterministicTurn({ template: aadhaar, values: heard.values, message: 'yes', lang: 'en', current: 'full_name' })
  eq('name: yes saves', yes.values.full_name, 'DEEP')
  const typed = deterministicTurn({ template: aadhaar, values: atName, message: 'Ravi Kumar', lang: 'en', current: 'full_name' })
  eq('name: typed is saved directly', typed.values.full_name, 'RAVI KUMAR')
}

// --- navigation by voice: "move back to the first question", "change this field"
{
  const filled = { purpose: 'Enrolment', resident_status: 'Resident Indian', full_name: 'RAVI', gender: 'Male', date_of_birth: '1995-08-15', dob_type: 'Declared' }
  const first = deterministicTurn({ template: aadhaar, values: filled, message: 'can you move back to the first question', lang: 'en', current: 'mobile' })
  eq('nav: first question', first.current, 'purpose')
  eq('nav: first keeps answers', first.values.full_name, 'RAVI')
  const te = deterministicTurn({ template: aadhaar, values: filled, message: 'మొదటి ప్రశ్నకు వెళ్ళు', lang: 'te', current: 'mobile' })
  eq('nav: first question te', te.current, 'purpose')
  const hi = deterministicTurn({ template: aadhaar, values: filled, message: 'पहले सवाल पर जाओ', lang: 'hi', current: 'mobile' })
  eq('nav: first question hi', hi.current, 'purpose')
  const thisField = deterministicTurn({ template: aadhaar, values: filled, message: 'i wanted change this field', lang: 'en', current: 'mobile' })
  eq('nav: change this field = last answered', thisField.current, 'dob_type')
  const named = deterministicTurn({ template: aadhaar, values: filled, message: 'I want to change my name', lang: 'en', current: 'mobile' })
  eq('nav: change named field', named.current, 'full_name')
  truthy('nav: says current value', named.text.includes('RAVI'))
  const onIt = deterministicTurn({ template: aadhaar, values: filled, message: 'change it', lang: 'en', current: 'full_name' })
  eq('nav: change it on a filled question', onIt.current, 'full_name')
  const purpose = deterministicTurn({ template: aadhaar, values: {}, message: 'update my address', lang: 'en', current: 'purpose' })
  eq('nav: "update" still answers the purpose question', purpose.values.purpose, 'Update')
  const ok = deterministicTurn({ template: aadhaar, values: filled, message: 'that is correct', lang: 'en', current: 'mobile' })
  eq('nav: "that is correct" is not a change', ok.intent === 'change', false)
}

// --- filler around free-text answers ("its achampet" must save ACHAMPET)
{
  const city = aadhaar.fields.find((f) => f.id === 'village_town_city')!
  for (const said of ['its achampet', 'It’s Achampet.', 'I live in achampet', 'we are from Achampet', 'achampet only sir', "it's called achampet"]) {
    eq(`filler: ${said}`, parseAnswer(city, said), { ok: true, value: 'ACHAMPET' })
  }
  eq('filler: keeps "At post"', parseAnswer(aadhaar.fields.find((f) => f.id === 'street')!, 'At post Kondapur road').ok, true)
}

// --- place names heard by sound
{
  const field = (id: string) => aadhaar.fields.find((f) => f.id === id)!
  eq('place: hyderbat', parseAnswer(field('village_town_city'), 'hyderbat'), { ok: true, value: 'HYDERABAD' })
  eq('place: it is hyder bad', parseAnswer(field('district'), 'it is hyder bad'), { ok: true, value: 'HYDERABAD' })
  eq('place: telengana', parseAnswer(field('state'), 'telengana'), { ok: true, value: 'TELANGANA' })
  eq('place: secunder bad', correctPlaces('Secunder bad', { loose: true }), 'Secunderabad')
  eq('place: address words', correctPlaces('plot 12, ameer pet, hyderbat'), 'plot 12, Ameerpet, Hyderabad')
  eq('place: leaves colony names', correctPlaces('Road number 5, Sri Ram colony, Indira nagar'), 'Road number 5, Sri Ram colony, Indira nagar')
  eq('place: PIN post office first', parseFor(field('village_town_city'), 'kondapoor', { _post_offices: '["KONDAPUR"]' } as Values), { ok: true, value: 'KONDAPUR' })
  eq('place: name field untouched', parseAnswer(field('first_name') ?? aadhaar.fields.find((f) => f.kind === 'name')!, 'Hyderbat Rao').ok, true)
}

// --- Hindi / Telugu number words, proof questions, "yes" is not a name, details for other questions
eq('date: hindi words', parseDateValue('पंद्रह अगस्त उन्नीस सौ पचानवे'), '1995-08-15')
eq('date: hindi 2002', parseDateValue('पंद्रह अगस्त दो हज़ार दो'), '2002-08-15')
eq('date: telugu words', parseDateValue('పదిహేను ఆగస్టు పందొమ్మిది వందల తొంభై ఐదు'), '1995-08-15')
eq('date: telugu 2022', parseDateValue('ఇరవై ఒకటి మార్చి రెండు వేల ఇరవై రెండు'), '2022-03-21')
{
  const proof = aadhaar.fields.find((f) => f.id === 'dob_type')!
  eq('proof: hindi have', parseAnswer(proof, 'मेरे पास जन्म प्रमाण पत्र है'), { ok: true, value: 'Verified' })
  eq('proof: hindi have not', parseAnswer(proof, 'मेरे पास जन्म प्रमाण पत्र नहीं है'), { ok: true, value: 'Declared' })
  eq("proof: english don't have", parseAnswer(proof, "i don't have any certificate"), { ok: true, value: 'Declared' })
  eq('proof: telugu have not', parseAnswer(proof, 'నా దగ్గర సర్టిఫికెట్ లేదు'), { ok: true, value: 'Declared' })
  const name = aadhaar.fields.find((f) => f.id === 'full_name')!
  eq('"yes" is not a name', parseAnswer(name, 'yes').ok, false)
  eq('"okay" is not a place', parseAnswer(aadhaar.fields.find((f) => f.id === 'village_town_city')!, 'okay').ok, false)
  const base = { purpose: 'Update', update_fields: 'Address' }
  const wrongMoment = deterministicTurn({ template: aadhaar, values: { purpose: 'Enrolment', resident_status: 'Resident Indian', full_name: 'RAVI', gender: 'Male', date_of_birth: '1995-08-15', dob_type: 'Declared' }, message: 'my email is ravi at gmail dot com', lang: 'en', current: 'mobile' })
  eq('other question: email kept', wrongMoment.values.email, 'ravi@gmail.com')
  eq('other question: still asks mobile', wrongMoment.current, 'mobile')
  void base
}

// --- simulated person: every form, start to finish, in all three languages
{
  const SAY: Record<Lang, Record<string, string>> = {
    en: { name: 'ravi kumar reddy', date: '15 august 1995', mobile: 'my mobile number is 98480 12345', email: 'ravi kumar at gmail dot com', pin: '509375', aadhaar: '2345 6789 0124', pan: 'ABCDE1234F', ifsc: 'SBIN0001234', num: '80000', yes: 'yes', place: 'its achampet', text: 'house number 4 56 gandhi nagar' },
    te: { name: 'నా పేరు రవి కుమార్', date: 'పదిహేను ఆగస్టు పందొమ్మిది వందల తొంభై ఐదు', mobile: 'తొమ్మిది ఎనిమిది నాలుగు ఎనిమిది సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు', email: 'ravi at gmail dot com', pin: '509375', aadhaar: '2345 6789 0124', pan: 'ABCDE1234F', ifsc: 'SBIN0001234', num: '80000', yes: 'అవును', place: 'అచ్చంపేట', text: 'ఇంటి నంబర్ 4 56 గాంధీ నగర్' },
    hi: { name: 'मेरा नाम रवि कुमार है', date: 'पंद्रह अगस्त उन्नीस सौ पचानवे', mobile: 'नौ आठ चार आठ शून्य एक दो तीन चार पाँच', email: 'ravi at gmail dot com', pin: '509375', aadhaar: '2345 6789 0124', pan: 'ABCDE1234F', ifsc: 'SBIN0001234', num: '80000', yes: 'हाँ', place: 'अचम्पेट', text: 'मकान नंबर 4 56 गांधी नगर' },
  }
  const answerFor = (f: FormField, values: Values, lang: Lang): string => {
    const s = SAY[lang]
    if (values[`_pending_${f.id}`]) return s.yes
    switch (f.kind) {
      case 'name': return s.name
      case 'date_past': return s.date
      case 'mobile_in': return s.mobile
      case 'email': return s.email
      case 'pincode': return s.pin
      case 'aadhaar': return s.aadhaar
      case 'pan': return s.pan
      case 'ifsc': return s.ifsc
      case 'number': return /year|copies|count|members|age/.test(f.id) ? '3' : s.num
      case 'yesno': case 'consent': return s.yes
      case 'choice': case 'multi': return fieldOptions(f, values, lang)[0]?.label ?? s.yes
      default: return /village|town|city|district|mandal|place|post_office|state/.test(f.id) ? s.place : s.text
    }
  }
  for (const key of Object.keys(FORM_TRIGGERS)) {
    for (const lang of ['en', 'te', 'hi'] as Lang[]) {
      const template = findTemplate(key)!
      let turn = startTurn(template, {}, lang)
      let values = turn.values
      let current = turn.current
      for (let n = 0; current && n < 120; n += 1) {
        const field = template.fields.find((f) => f.id === current)!
        turn = deterministicTurn({ template, values, message: answerFor(field, values, lang), lang, current, voice: true })
        values = turn.values
        current = turn.current
      }
      eq(`simulated person completes ${key} (${lang})`, current, null)
    }
  }
}

eq('next field initial', nextField(aadhaar, {})?.id, 'purpose')

console.log(`\n${passed} passed, ${failed} failed`)
if (failed) process.exit(1)
