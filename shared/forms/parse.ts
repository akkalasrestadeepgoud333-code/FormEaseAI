// Deterministic understanding of spoken/typed answers in English, Telugu and Hindi.
// Every parser returns either a clean value for the form or an error type (see ERRORS in i18n.ts).

import type { FieldOption, FormField, Lang, ParseResult } from './types'
import { pick } from './i18n'
import { correctPlaces, placeMode } from './places'

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

/** Converts Devanagari (०-९) and Telugu (౦-౯) digits to ASCII digits. */
export function normalizeDigits(value: string): string {
  return value
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0x0C66))
}

export function clean(value: string): string {
  return normalizeDigits(value).replace(/\s+/g, ' ').trim()
}

/** Lowercase, remove punctuation (keeps letters of every script, digits and spaces). */
export function simplify(value: string): string {
  return clean(value)
    .toLowerCase()
    .replace(/[‌‍]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}@.\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function words(value: string): string[] {
  return simplify(value).split(' ').filter(Boolean)
}

function hasWord(haystack: string, needle: string): boolean {
  const h = ` ${simplify(haystack)} `
  const n = simplify(needle)
  if (!n) return false
  if (h.includes(` ${n} `)) return true
  // Telugu and Hindi often glue suffixes onto words ("అవునండి", "ఆధార్‌కి"), so for those
  // scripts a token may also *start* with the needle — but only for needles long enough
  // not to collide with unrelated words ("ना" must not match "नाम").
  if (/\P{ASCII}/u.test(n) && !n.includes(' ') && [...n].length >= 3) {
    return h.trim().split(' ').some((token) => token.startsWith(n))
  }
  return false
}

// ---------------------------------------------------------------------------
// Spoken numbers -> digits
// ---------------------------------------------------------------------------

const DIGIT_WORDS: Record<string, string> = {
  zero: '0', oh: '0', o: '0', nil: '0', one: '1', two: '2', three: '3', four: '4', five: '5',
  six: '6', seven: '7', eight: '8', nine: '9',
  // Hindi (Devanagari and common romanisation)
  'शून्य': '0', 'जीरो': '0', 'ज़ीरो': '0', 'एक': '1', 'दो': '2', 'तीन': '3', 'चार': '4', 'पांच': '5',
  'पाँच': '5', 'छह': '6', 'छः': '6', 'छे': '6', 'सात': '7', 'आठ': '8', 'नौ': '9',
  shunya: '0', ek: '1', do: '2', teen: '3', char: '4', chaar: '4', paanch: '5', panch: '5', chhe: '6',
  chhah: '6', saat: '7', aath: '8', nau: '9',
  // Telugu
  'సున్నా': '0', 'జీరో': '0', 'ఒకటి': '1', 'ఒక': '1', 'రెండు': '2', 'మూడు': '3', 'నాలుగు': '4',
  'ఐదు': '5', 'ఆరు': '6', 'ఏడు': '7', 'ఎనిమిది': '8', 'తొమ్మిది': '9',
  sunna: '0', okati: '1', rendu: '2', moodu: '3', mudu: '3', nalugu: '4', aidu: '5', aaru: '6',
  aru: '6', edu: '7', enimidi: '8', tommidi: '9',
}

const AMBIGUOUS_DIGIT_WORDS = new Set(['o', 'oh', 'do', 'ek', 'char', 'chaar', 'teen', 'saat', 'nau', 'aath', 'panch', 'paanch', 'edu', 'aru', 'aaru', 'aidu', 'okati', 'rendu', 'nil'])

function isNumberToken(token: string | undefined): boolean {
  if (!token) return false
  const t = token.replace(/[.!?;:()]/g, '')
  return /\d/.test(t) || DIGIT_WORDS[t] !== undefined || REPEAT_WORDS[t] !== undefined || TEEN_WORDS[t] !== undefined || TENS_WORDS[t] !== undefined
}

const TEEN_WORDS: Record<string, number> = {
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
}
const TENS_WORDS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
}
const REPEAT_WORDS: Record<string, number> = {
  double: 2, triple: 3, 'डबल': 2, 'ट्रिपल': 3, 'డబుల్': 2, 'ట్రిపుల్': 3,
}

/**
 * Pulls every digit out of an answer, understanding digit words
 * ("nine eight double four", "नौ आठ", "తొమ్మిది ఎనిమిది", "ninety eight forty").
 */
export function digitsFrom(value: string): string {
  const tokens = clean(value)
    .toLowerCase()
    .replace(/[-–,]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  let out = ''
  let repeat = 1
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i].replace(/[.!?;:()]/g, '')
    if (!token) continue
    if (/^\d+$/.test(token)) {
      out += repeat > 1 && token.length === 1 ? token.repeat(repeat) : token
      repeat = 1
      continue
    }
    if (/\d/.test(token) && /^[\d+]+$/.test(token.replace(/[^\d+]/g, ''))) {
      // tokens like "+91" or "98480-12345"
      out += token.replace(/\D/g, '')
      repeat = 1
      continue
    }
    if (REPEAT_WORDS[token]) {
      repeat = REPEAT_WORDS[token]
      continue
    }
    if (DIGIT_WORDS[token] !== undefined) {
      // Romanised Hindi/Telugu digits ("do", "ek", "char"…) and "o"/"oh" are also everyday words
      // ("why do you need…"), so they only count when a neighbouring word is a number too.
      if (AMBIGUOUS_DIGIT_WORDS.has(token) && !isNumberToken(tokens[i - 1]) && !isNumberToken(tokens[i + 1])) continue
      out += DIGIT_WORDS[token].repeat(repeat)
      repeat = 1
      continue
    }
    if (TEEN_WORDS[token] !== undefined) {
      out += String(TEEN_WORDS[token])
      repeat = 1
      continue
    }
    if (TENS_WORDS[token] !== undefined) {
      const next = tokens[i + 1]?.replace(/[.!?]/g, '')
      const unit = next ? DIGIT_WORDS[next] : undefined
      if (unit !== undefined && unit !== '0') {
        out += String(TENS_WORDS[token] + Number(unit))
        i += 1
      } else {
        out += String(TENS_WORDS[token])
      }
      repeat = 1
      continue
    }
    if (token === 'hundred' && out) {
      out += '00'
      continue
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const MONTHS: Array<[number, string[]]> = [
  [1, ['january', 'jan', 'जनवरी', 'జనవరి']],
  [2, ['february', 'feb', 'फरवरी', 'फ़रवरी', 'ఫిబ్రవరి']],
  [3, ['march', 'mar', 'मार्च', 'మార్చి', 'మార్చ్']],
  [4, ['april', 'apr', 'अप्रैल', 'అప్రిల్', 'ఏప్రిల్']],
  [5, ['may', 'मई', 'మే']],
  [6, ['june', 'jun', 'जून', 'జూన్']],
  [7, ['july', 'jul', 'जुलाई', 'జూలై', 'జులై']],
  [8, ['august', 'aug', 'अगस्त', 'ఆగస్టు', 'ఆగష్టు', 'ఆగస్ట్']],
  [9, ['september', 'sept', 'sep', 'सितंबर', 'सितम्बर', 'సెప్టెంబర్', 'సెప్టెంబరు']],
  [10, ['october', 'oct', 'अक्टूबर', 'అక్టోబర్', 'అక్టోబరు']],
  [11, ['november', 'nov', 'नवंबर', 'नवम्बर', 'నవంబర్', 'నవంబరు']],
  [12, ['december', 'dec', 'दिसंबर', 'दिसम्बर', 'డిసెంబర్', 'డిసెంబరు']],
]

const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9,
  tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16,
  seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30,
}

function englishNumberWords(tokens: string[]): number[] {
  // Turns "twenty first", "nineteen ninety five", "two thousand two" into numbers.
  const nums: number[] = []
  let i = 0
  while (i < tokens.length) {
    const t = tokens[i]
    if (/^\d+$/.test(t)) {
      nums.push(Number(t))
      i += 1
      continue
    }
    if (ORDINALS[t] !== undefined) {
      nums.push(ORDINALS[t])
      i += 1
      continue
    }
    if (TENS_WORDS[t] !== undefined) {
      const next = tokens[i + 1]
      const unit = next !== undefined ? (DIGIT_WORDS[next] ?? (ORDINALS[next] && ORDINALS[next] < 10 ? String(ORDINALS[next]) : undefined)) : undefined
      if (unit !== undefined) {
        nums.push(TENS_WORDS[t] + Number(unit))
        i += 2
      } else {
        nums.push(TENS_WORDS[t])
        i += 1
      }
      continue
    }
    if (TEEN_WORDS[t] !== undefined) {
      // "nineteen ninety five" => 1995
      const next = tokens[i + 1]
      if (next && (TENS_WORDS[next] !== undefined)) {
        const unitWord = tokens[i + 2]
        const unit = unitWord !== undefined && DIGIT_WORDS[unitWord] !== undefined ? Number(DIGIT_WORDS[unitWord]) : 0
        nums.push(TEEN_WORDS[t] * 100 + TENS_WORDS[next] + unit)
        i += unit ? 3 : 2
        continue
      }
      nums.push(TEEN_WORDS[t])
      i += 1
      continue
    }
    if (DIGIT_WORDS[t] !== undefined && t !== 'o' && t !== 'oh') {
      // "two thousand (and) two"
      if (tokens[i + 1] === 'thousand') {
        let year = Number(DIGIT_WORDS[t]) * 1000
        let j = i + 2
        if (tokens[j] === 'and') j += 1
        const rest = englishNumberWords(tokens.slice(j, j + 2))
        if (rest.length && rest[0] < 100) {
          year += rest[0]
          j += tokens[j] && TENS_WORDS[tokens[j]] !== undefined && tokens[j + 1] && DIGIT_WORDS[tokens[j + 1]] !== undefined ? 2 : 1
        }
        nums.push(year)
        i = j
        continue
      }
      nums.push(Number(DIGIT_WORDS[t]))
      i += 1
      continue
    }
    i += 1
  }
  return nums
}

function isoDate(year: number, month: number, day: number): string | null {
  if (!year || !month || !day) return null
  const d = new Date(Date.UTC(year, month - 1, day))
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function fullYear(y: number): number {
  if (y >= 100) return y
  const current = new Date().getUTCFullYear() % 100
  return y <= current ? 2000 + y : 1900 + y
}

/** Understands 15/08/1995, 1995-08-15, 15081995, "15 August 1995", "fifteenth of august nineteen ninety five", "15 अगस्त 1995", "15 ఆగస్టు 1995". */
// Hindi and Telugu number words, for dates said in words:
// "पंद्रह अगस्त उन्नीस सौ पचानवे" / "పదిహేను ఆగస్టు పందొమ్మిది వందల తొంభై ఐదు" → 15 August 1995.
const HINDI_NUMBERS: Record<string, number> = Object.fromEntries(
  [
    'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस',
    'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस', 'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस',
    'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास', 'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ', 'साठ',
    'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर', 'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उन्यासी', 'अस्सी',
    'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी', 'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
  ].map((word, index) => [word, index + 1]),
)
Object.assign(HINDI_NUMBERS, { 'पांच': 5, 'छः': 6, 'छे': 6, 'पन्द्रह': 15, 'अठाईस': 28, 'इकत्तीस': 31, 'उनासी': 79 })
const TELUGU_NUMBERS: Record<string, number> = {
  'ఒకటి': 1, 'ఒక': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'అయిదు': 5, 'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9,
  'పది': 10, 'పదకొండు': 11, 'పన్నెండు': 12, 'పదమూడు': 13, 'పద్నాలుగు': 14, 'పదిహేను': 15, 'పదహారు': 16, 'పదిహేడు': 17, 'పద్దెనిమిది': 18, 'పందొమ్మిది': 19,
  'ఇరవై': 20, 'ముప్పై': 30, 'ముప్ఫై': 30, 'నలభై': 40, 'యాభై': 50, 'అరవై': 60, 'డెబ్బై': 70, 'ఎనభై': 80, 'తొంభై': 90,
}
const NUMBER_SCALES: Record<string, number> = {
  'सौ': 100, 'हज़ार': 1000, 'हजार': 1000, 'వంద': 100, 'వందల': 100, 'వందలు': 100, 'నూరు': 100, 'వేల': 1000, 'వేలు': 1000, 'వెయ్యి': 1000,
}

function indicNumber(token: string): number | undefined {
  // ordinal endings: "పదిహేనవ" (15th), "पंद्रहवीं"
  const bare = token.replace(/(?:వ|వది|वाँ|वां|वीं|वी)$/u, '')
  return HINDI_NUMBERS[token] ?? TELUGU_NUMBERS[token] ?? HINDI_NUMBERS[bare] ?? TELUGU_NUMBERS[bare]
}

/** Replaces runs of Hindi/Telugu number words with digits: "उन्नीस सौ पचानवे" → "1995". */
export function indicNumbersToDigits(text: string): string {
  const out: string[] = []
  let total = 0
  let current = 0
  let inNumber = false
  const flush = () => {
    if (inNumber) out.push(String(total + current))
    total = 0
    current = 0
    inNumber = false
  }
  for (const token of text.split(/\s+/)) {
    const value = indicNumber(token)
    const scale = NUMBER_SCALES[token]
    if (value !== undefined) {
      current += value
      inNumber = true
    } else if (scale !== undefined && inNumber) {
      total += (current || 1) * scale
      current = 0
    } else {
      flush()
      out.push(token)
    }
  }
  flush()
  return out.join(' ')
}

export function parseDateValue(raw: string): string | null {
  const value = indicNumbersToDigits(clean(raw).toLowerCase())
  let m = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(value)
  if (m) return isoDate(Number(m[1]), Number(m[2]), Number(m[3]))
  m = /(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{2,4})/.exec(value)
  if (m) return isoDate(fullYear(Number(m[3])), Number(m[2]), Number(m[1]))
  m = /(?:^|\D)(\d{2})(\d{2})(\d{4})(?:\D|$)/.exec(value)
  if (m) return isoDate(Number(m[3]), Number(m[2]), Number(m[1]))

  let month = 0
  let rest = value
  for (const [number, names] of MONTHS) {
    for (const name of names) {
      const re = /\P{ASCII}/u.test(name) ? new RegExp(name) : new RegExp(`\\b${name}\\b`)
      if (re.test(rest)) {
        month = number
        rest = rest.replace(re, ' ')
        break
      }
    }
    if (month) break
  }
  if (!month) {
    // "15 8 1995" spoken as three numbers
    const parts = value.match(/\d+/g)?.map(Number) ?? []
    if (parts.length === 3 && parts[2] > 31) return isoDate(fullYear(parts[2]), parts[1], parts[0])
    return null
  }
  const tokens = rest
    .replace(/(\d+)(st|nd|rd|th)\b/g, '$1')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t && t !== 'of' && t !== 'the' && t !== 'and')
  const nums = englishNumberWords(tokens)
  const year = nums.find((n) => n > 31)
  const day = nums.find((n) => n >= 1 && n <= 31)
  if (!year || !day) return null
  return isoDate(fullYear(year), month, day)
}

export function displayDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

// ---------------------------------------------------------------------------
// Aadhaar Verhoeff checksum
// ---------------------------------------------------------------------------

const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]

export function verhoeffValid(num: string): boolean {
  if (!/^\d+$/.test(num)) return false
  let c = 0
  const digits = num.split('').reverse().map(Number)
  for (let i = 0; i < digits.length; i += 1) c = VERHOEFF_D[c][VERHOEFF_P[i % 8][digits[i]]]
  return c === 0
}

// ---------------------------------------------------------------------------
// Yes / no and options
// ---------------------------------------------------------------------------

const YES = ['yes', 'yeah', 'yep', 'ya', 'yup', 'sure', 'correct', 'right', 'ok', 'okay', 'agree', 'i agree', 'haan', 'han', 'ha', 'ji', 'theek', 'avunu', 'sare',
  'हाँ', 'हां', 'हा', 'जी', 'जी हाँ', 'ठीक', 'सही', 'अवश्य', 'बिल्कुल', 'सहमत',
  'అవును', 'అవున', 'ఔను', 'సరే', 'ఉంది', 'ఉన్నాయి', 'కరెక్ట్', 'ఒప్పుకుంటాను', 'అంగీకరిస్తున్నాను']
const NO = ['no', 'nope', 'nah', 'not', "don't", 'dont', 'never', 'nahi', 'nahin', 'ledu', 'kaadu',
  'नहीं', 'नही', 'ना', 'मत', 'లేదు', 'కాదు', 'వద్దు', 'లేవు']

export function parseYesNo(raw: string): 'Yes' | 'No' | null {
  const value = simplify(raw)
  if (!value) return null
  const yes = YES.some((w) => hasWord(value, w))
  const no = NO.some((w) => hasWord(value, w))
  if (yes && !no) return 'Yes'
  if (no && !yes) return 'No'
  if (no && yes) {
    // "yes I agree, no problem" / "no, not yet" — first word decides
    const first = words(value)[0]
    if (YES.includes(first)) return 'Yes'
    if (NO.includes(first)) return 'No'
  }
  return null
}

const ORDINAL_PICK: Record<string, number> = {
  '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, last: -1,
  'पहला': 1, 'पहली': 1, 'दूसरा': 2, 'दूसरी': 2, 'तीसरा': 3, 'तीसरी': 3, 'चौथा': 4, 'आखिरी': -1,
  'మొదటి': 1, 'మొదటిది': 1, 'రెండవ': 2, 'రెండోది': 2, 'మూడవ': 3, 'మూడోది': 3, 'నాలుగవ': 4, 'చివరి': -1,
}

function optionTerms(option: FieldOption): string[] {
  return [option.value, option.labels.en, option.labels.te, option.labels.hi, ...(option.synonyms ?? [])]
    .filter(Boolean)
    .map((t) => simplify(t))
}

/** Returns every option mentioned in the answer, best (longest) match first. */
export function matchOptions(raw: string, options: FieldOption[]): FieldOption[] {
  const value = simplify(raw)
  if (!value) return []
  const exact = options.filter((o) => optionTerms(o).includes(value))
  if (exact.length) return exact
  const scored: Array<{ option: FieldOption; score: number; at: number }> = []
  for (const option of options) {
    let best = 0
    let at = Number.MAX_SAFE_INTEGER
    for (const term of optionTerms(option)) {
      if (term.length < 2) continue
      if (hasWord(value, term) && term.length > best) {
        best = term.length
        at = ` ${value} `.indexOf(term)
      }
    }
    if (best) scored.push({ option, score: best, at })
  }
  // Latin words are matched on word boundaries, so "male" never matches inside "female".
  if (scored.length) return scored.sort((a, b) => a.at - b.at).map((s) => s.option)
  // "option 2" / "the second one" / "రెండవది"
  for (const w of words(value)) {
    const n = ORDINAL_PICK[w]
    if (n !== undefined) {
      const index = n === -1 ? options.length - 1 : n - 1
      if (options[index]) return [options[index]]
    }
  }
  return []
}

// ---------------------------------------------------------------------------
// Names, email, codes
// ---------------------------------------------------------------------------

const NAME_PREFIXES = [
  // spoken filler before the name: "umm actually ok so ..."
  /^(?:(?:um+|uh+|hmm+|er+|ok(?:ay)?|so|well|actually|basically|like|yes|yeah|sure|right)[,\s]+)+/i,
  /^(?:my|the)\s+(?:full\s+|complete\s+|whole\s+)?name\s+(?:is|was)\s+(?:like\s+)?/i,
  /^(?:my\s+)?(?:father'?s?|mother'?s?|husband'?s?|guardian'?s?|wife'?s?)\s+name\s+(?:is\s+)?/i,
  /^name\s*(?:is|:|-)\s*/i,
  /^(?:i\s+am|i'm|im|this\s+is|it\s+is|it'?s|call\s+me)\s+/i,
  /^(?:నా|మా)\s*(?:పూర్తి\s*)?పేరు\s*/u,
  /^(?:मेरा|मेरी|हमारा)\s*(?:पूरा\s*)?नाम\s*/u,
  /^(?:मैं|मै)\s+/u,
]
const NAME_SUFFIXES = [
  /\s*(?:है|हैं|हूँ|हूं)\s*$/u,
  /\s*(?:అండి|అని|గారు)\s*$/u,
  /[,\s]+(?:you know|only|sir|madam|ma'?am|that'?s it|thats it|thank you|thanks|please|ok(?:ay)?)$/i,
]
const TITLES = /^(?:mr|mrs|ms|miss|dr|shri|sri|smt|kumari|km|master|prof|श्री|श्रीमती|सुश्री|डॉ|కుమారి|శ్రీ|శ్రీమతి|డా)\.?\s+/iu

/** "S R E S T A deep" / "s-r-e-s-t-a" (spelled out by voice) -> "SRESTA deep". */
export function joinSpelledLetters(text: string): string {
  const parts = text.replace(/\b([a-z])[.-](?=[a-z]\b)/gi, '$1 ').split(/\s+/)
  const out: string[] = []
  let run = ''
  for (const part of parts) {
    const letter = part.replace(/\.$/, '')
    if (/^[a-z]$/i.test(letter)) {
      run += letter
      continue
    }
    if (run) out.push(run.length >= 3 ? run : run.split('').join(' '))
    run = ''
    out.push(part)
  }
  if (run) out.push(run.length >= 3 ? run : run.split('').join(' '))
  return out.join(' ')
}

/** "yes", "ok", "hmm" are replies to the agent, never a name, village or post office. */
const NOT_AN_ANSWER = /^(?:yes|yeah|yup|yep|no|nope|ok|okay|k|hmm+|um+|uh+|haan|han|ha|ji|avunu|ledu|sare|sari|theek hai|ठीक है|हाँ|हां|नहीं|जी|అవును|లేదు|సరే|sure|right|correct|done|next|continue|hello|hi|hey|thank you|thanks)[.!?]*$/iu

export function parseName(raw: string): ParseResult {
  let value = joinSpelledLetters(clean(raw)).replace(/[.!?,;:]+$/g, '').trim()
  for (const re of NAME_PREFIXES) value = value.replace(re, '')
  for (const re of NAME_SUFFIXES) value = value.replace(re, '')
  for (let i = 0; i < 3; i += 1) value = value.replace(TITLES, '')
  // "Ravi Kumar and I was born in 1990" -> keep only the name part
  value = value.split(/\s*(?:,|;|\.\s|\band\b|\bi was\b|\bi am\b|\bborn\b|\bmy\b|\bfrom\b|\bage\b|\baged\b|\bphone\b|\bmobile\b|\bలో\b|\bమరియు\b|\bపుట్టాను\b|\bऔर\b|\bमेरी\b|\bजन्म\b)\s*/iu)[0]
  value = value.replace(/\s+/g, ' ').trim()
  if (!value || NOT_AN_ANSWER.test(value)) return { ok: false, error: 'empty', errorType: 'empty' }
  if (/\d/.test(value)) return { ok: false, error: 'name_digits', errorType: 'name_digits' }
  if (value.split(' ').length > 6) return { ok: false, error: 'name_long', errorType: 'name_long' }
  value = value.replace(/[^\p{L}\p{M}\s.'-]/gu, '').trim()
  if (value.replace(/[\s.'-]/g, '').length < 2) return { ok: false, error: 'name_short', errorType: 'name_short' }
  // UIDAI asks for capital letters. Only Latin script has case.
  const out = /^\p{ASCII}+$/u.test(value) ? value.toUpperCase() : value
  return { ok: true, value: out }
}

export function parseEmail(raw: string): ParseResult {
  let value = clean(raw).toLowerCase()
  value = value
    .replace(/^(?:my\s+)?(?:e-?mail|email id|mail id)\s*(?:id\s*)?(?:is|:)?\s*/i, '')
    .replace(/\s*(?:at the rate(?: of)?|at rate|एट द रेट|एट दा रेट|ఎట్ ద రేట్|ఎట్ ది రేట్)\s*/g, '@')
    .replace(/\s+at\s+/g, '@')
    .replace(/\s*(?:\bdot\b|डॉट|डाट|డాట్)\s*/g, '.')
    .replace(/\s*(?:underscore|अंडरस्कोर|అండర్‌స్కోర్|అండర్ స్కోర్)\s*/g, '_')
    .replace(/\s*(?:hyphen|dash)\s*/g, '-')
    .replace(/\s+/g, '')
    .replace(/[.]+$/, '')
  if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(value)) return { ok: true, value }
  return { ok: false, error: 'email_invalid', errorType: 'email_invalid' }
}

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

const QUESTION_WORDS = /^(why|what|how|which|where|when|who|whom|whose|is it|is this|can i|can you|could you|should i|do i|does|will|would|are you)\b|\b(why|what does|what is|how do|how to|which one|is it safe|will they|will someone|do i need|should i)\b|ఎందుకు|ఏమిటి|ఏంటి|ఎలా|ఏది|ఎక్కడ|ఎవరు|ఎప్పుడు|ఎవరైనా|చూస్తారా|కావాలా|ఉందా\?|क्यों|क्या|कैसे|कौन|कहाँ|कहां|कब|किसलिए|देखेगा|चाहिए\?/iu

/** True when the message is a question to the agent rather than an answer. */
export function looksLikeQuestion(message: string, strict = false): boolean {
  const text = clean(message).toLowerCase()
  if (QUESTION_WORDS.test(text)) return true
  return !strict && /\?\s*$/.test(text) && text.split(/\s+/).length > 2
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

export function optionLabels(field: FormField, lang: Lang): string[] {
  return (field.options ?? []).map((o) => pick(o.labels, lang) || o.value)
}

/**
 * Parse an answer for a given field. `strict=false` is used when the text came from a model
 * that already normalised the value (we still validate it).
 */
// Spoken answers come wrapped in filler: "it's Achampet", "I live in Achampet", "Achampet only sir".
const LEAD_IN = new RegExp(
  '^(?:' + [
    'so', 'ok', 'okay', 'yes', 'yeah', 'yup', 'um+', 'uh+', 'hmm+', 'well', 'actually', 'basically', 'sir', 'madam', 'mam', 'ma\'am', 'ji', 'andi',
    'it is called', 'it\'s called', 'its called', 'it is named', 'its name is', 'the name is', 'name is', 'called', 'named',
    'it is', 'it\'s', 'its', 'it was', 'it will be', 'that is', 'that\'s', 'thats', 'this is', 'there is',
    'i live in', 'i live at', 'i am living in', 'i\'m living in', 'i stay in', 'i stay at', 'i am staying in', 'we live in', 'we stay in',
    'i am from', 'i\'m from', 'im from', 'we are from', 'we\'re from', 'i belong to', 'i come from',
    'my [\\w ]{1,30}? is', 'our [\\w ]{1,30}? is', 'the [\\w ]{1,30}? is',
    'it\'s in', 'its in', 'it is in', 'it\'s at', 'it is at', 'it\'s near', 'its near',
  ].join('|') + ')[\\s,]+',
  'i',
)
const TRAIL = /[\s,]+(?:only|sir|madam|mam|please|ok|okay|ji|andi|garu|that's it|thats it|thank you|thanks)$/i

/** Removes spoken filler around a free-text answer. */
export function stripLeadIn(text: string): string {
  let value = text.replace(/[‘’`´]/g, "'").replace(/[.!?]+$/, '').trim()
  for (let i = 0; i < 4; i += 1) {
    const next = value.replace(LEAD_IN, '').replace(TRAIL, '').replace(/[.!?]+$/, '').trim()
    if (next === value || !next) break
    value = next
  }
  return value
}

export function parseAnswer(
  field: FormField,
  raw: string,
  knownPlaces: string[] = [],
): ParseResult & { vars?: Record<string, string | number> } {
  const text = clean(raw)
  if (!text) return { ok: false, error: 'empty', errorType: 'empty' }
  switch (field.kind) {
    case 'name':
      return parseName(text)
    case 'date_past': {
      const iso = parseDateValue(text)
      if (!iso) return { ok: false, error: 'date_invalid', errorType: 'date_invalid' }
      const today = new Date().toISOString().slice(0, 10)
      if (iso > today) return { ok: false, error: 'date_future', errorType: 'date_future' }
      if (Number(iso.slice(0, 4)) < 1900) return { ok: false, error: 'date_too_old', errorType: 'date_too_old' }
      return { ok: true, value: iso, display: displayDate(iso) }
    }
    case 'mobile_in': {
      let digits = digitsFrom(text)
      if (!digits) return { ok: false, error: 'number_missing', errorType: 'number_missing' }
      if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
      if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
      if (digits.length !== 10) return { ok: false, error: 'mobile_length', errorType: 'mobile_length', vars: { count: digits.length, heard: spacedDigits(digits), digits } }
      if (!/^[6-9]/.test(digits)) return { ok: false, error: 'mobile_start', errorType: 'mobile_start' }
      return { ok: true, value: digits, display: `${digits.slice(0, 5)} ${digits.slice(5)}` }
    }
    case 'email':
      return parseEmail(text)
    case 'pincode': {
      const digits = digitsFrom(text)
      if (!digits) return { ok: false, error: 'number_missing', errorType: 'number_missing' }
      if (!/^[1-9]\d{5}$/.test(digits)) return { ok: false, error: 'pincode_invalid', errorType: 'pincode_invalid', vars: { count: digits.length, heard: spacedDigits(digits), digits } }
      return { ok: true, value: digits, display: `${digits.slice(0, 3)} ${digits.slice(3)}` }
    }
    case 'aadhaar': {
      const digits = digitsFrom(text)
      if (!digits) return { ok: false, error: 'number_missing', errorType: 'number_missing' }
      if (digits.length !== 12) return { ok: false, error: 'aadhaar_length', errorType: 'aadhaar_length', vars: { count: digits.length, heard: spacedDigits(digits), digits } }
      if (!/^[2-9]/.test(digits) || !verhoeffValid(digits)) return { ok: false, error: 'aadhaar_checksum', errorType: 'aadhaar_checksum' }
      const spaced = `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8)}`
      return { ok: true, value: spaced, display: spaced }
    }
    case 'pan': {
      const value = text.toUpperCase().replace(/[^A-Z0-9]/g, '')
      if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(value)) return { ok: false, error: 'pan_invalid', errorType: 'pan_invalid' }
      return { ok: true, value }
    }
    case 'ifsc': {
      const value = text.toUpperCase().replace(/[^A-Z0-9]/g, '')
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(value)) return { ok: false, error: 'ifsc_invalid', errorType: 'ifsc_invalid' }
      return { ok: true, value }
    }
    case 'number': {
      const digits = digitsFrom(text)
      if (!digits) return { ok: false, error: 'number_invalid', errorType: 'number_invalid' }
      if (field.maxLength && digits.length > field.maxLength) return { ok: false, error: 'too_long', errorType: 'too_long' }
      return { ok: true, value: digits }
    }
    case 'choice': {
      const options = field.options ?? []
      // Two-option yes/no questions ("Do you have proof?"): "I don't have a certificate" must be No
      // even though it contains the word "certificate".
      const yesNoOptions = options.length === 2 && options[0].synonyms?.includes('yes') && options[1].synonyms?.includes('no')
      if (yesNoOptions) {
        const answer = parseYesNo(text)
        if (answer === 'No') return { ok: true, value: options[1].value }
      }
      const matches = matchOptions(text, options)
      if (matches.length !== 1) {
        // a model may already send the exact option value
        const exact = (field.options ?? []).find((o) => o.value.toLowerCase() === text.toLowerCase())
        if (exact) return { ok: true, value: exact.value }
        return { ok: false, error: 'choice_invalid', errorType: 'choice_invalid' }
      }
      return { ok: true, value: matches[0].value }
    }
    case 'multi': {
      const options = field.options ?? []
      if (/\b(all|everything)\b|सब|అన్నీ/.test(simplify(text))) return { ok: true, value: options.map((o) => o.value).join(', ') }
      const matches = text.split(/\s*[,;]\s*/).length > 1
        ? [...new Set(text.split(/\s*[,;]\s*/).flatMap((part) => matchOptions(part, options)))]
        : matchOptions(text, options)
      if (!matches.length) return { ok: false, error: 'choice_invalid', errorType: 'choice_invalid' }
      const ordered = options.filter((o) => matches.includes(o))
      return { ok: true, value: ordered.map((o) => o.value).join(', ') }
    }
    case 'yesno': {
      const yn = parseYesNo(text)
      if (!yn) return { ok: false, error: 'yesno_invalid', errorType: 'yesno_invalid' }
      return { ok: true, value: yn }
    }
    case 'consent': {
      const yn = parseYesNo(text)
      if (yn === 'Yes') return { ok: true, value: 'Yes' }
      if (yn === 'No') return { ok: false, error: 'consent_required', errorType: 'consent_required' }
      return { ok: false, error: 'yesno_invalid', errorType: 'yesno_invalid' }
    }
    case 'text':
    default: {
      let value = stripLeadIn(text)
      if (!value || NOT_AN_ANSWER.test(value)) return { ok: false, error: 'empty', errorType: 'empty' }
      // Speech-to-text spells place names by sound ("Hyderbat"); put the real name back.
      const mode = placeMode(field.id)
      if (mode) value = correctPlaces(value, { loose: mode === 'only', extra: knownPlaces })
      if (/^\p{ASCII}+$/u.test(value)) value = value.toUpperCase()
      const max = field.maxLength ?? 120
      if (value.length > max) return { ok: false, error: 'too_long', errorType: 'too_long' }
      return { ok: true, value }
    }
  }
}

/** "63032296" -> "6303 2296" so people can see exactly which digits were heard. */
export function spacedDigits(digits: string): string {
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ')
}

/** How a stored value is read aloud / shown. */
export function displayValue(field: FormField, value: string, lang: Lang): string {
  if (!value) return ''
  if (field.kind === 'date_past') return displayDate(value)
  if (field.kind === 'choice' || field.kind === 'yesno' || field.kind === 'consent') {
    if (field.kind !== 'choice') {
      if (value === 'Yes') return lang === 'te' ? 'అవును' : lang === 'hi' ? 'हाँ' : 'Yes'
      if (value === 'No') return lang === 'te' ? 'కాదు' : lang === 'hi' ? 'नहीं' : 'No'
    }
    const option = field.options?.find((o) => o.value === value)
    return option ? pick(option.labels, lang) : value
  }
  if (field.kind === 'multi') {
    return value
      .split(/\s*,\s*/)
      .map((v) => {
        const option = field.options?.find((o) => o.value === v)
        return option ? pick(option.labels, lang) : v
      })
      .join(', ')
  }
  if (field.kind === 'mobile_in' && /^\d{10}$/.test(value)) return `${value.slice(0, 5)} ${value.slice(5)}`
  return value
}

/** Digits are read one by one so text-to-speech does not say "nine billion…". */
export function speakableValue(field: FormField, value: string, lang: Lang): string {
  const shown = displayValue(field, value, lang)
  if (['mobile_in', 'aadhaar', 'pincode', 'number'].includes(field.kind)) {
    return shown.replace(/\d/g, (d) => `${d} `).replace(/\s+/g, ' ').trim()
  }
  if (field.kind === 'pan' || field.kind === 'ifsc') return shown.split('').join(' ')
  return shown
}
