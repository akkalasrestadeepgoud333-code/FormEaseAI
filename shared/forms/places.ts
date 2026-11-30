// Fixes place names that speech-to-text spells by sound ("Hyderbat" → "Hyderabad",
// "Secunder bad" → "Secunderabad", "Kukat pally" → "Kukatpally").
//
// Speech engines write what they hear. Indian place names are not in their dictionaries, so
// they guess a spelling. We compare what was written with a list of real places using a
// "sounds-like" key built for Indian English (d/t, b/p, g/k, v/w, z/j sound alike; vowels and
// the 'h' in bh/dh/th are often lost), then pick the real name that sounds the same.

const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
]

const TELANGANA_DISTRICTS = [
  'Adilabad', 'Bhadradri Kothagudem', 'Hanumakonda', 'Hyderabad', 'Jagtial', 'Jangaon', 'Jayashankar Bhupalpally',
  'Jogulamba Gadwal', 'Kamareddy', 'Karimnagar', 'Khammam', 'Kumuram Bheem Asifabad', 'Mahabubabad',
  'Mahabubnagar', 'Mancherial', 'Medak', 'Medchal Malkajgiri', 'Mulugu', 'Nagarkurnool', 'Nalgonda',
  'Narayanpet', 'Nirmal', 'Nizamabad', 'Peddapalli', 'Rajanna Sircilla', 'Ranga Reddy', 'Sangareddy',
  'Siddipet', 'Suryapet', 'Vikarabad', 'Wanaparthy', 'Warangal', 'Yadadri Bhuvanagiri',
]

const ANDHRA_DISTRICTS = [
  'Alluri Sitharama Raju', 'Anakapalli', 'Anantapur', 'Annamayya', 'Bapatla', 'Chittoor', 'Konaseema',
  'East Godavari', 'Eluru', 'Guntur', 'Kakinada', 'Krishna', 'Kurnool', 'Nandyal', 'NTR', 'Palnadu',
  'Parvathipuram Manyam', 'Prakasam', 'Nellore', 'Sri Sathya Sai', 'Srikakulam', 'Tirupati', 'Visakhapatnam',
  'Vizianagaram', 'West Godavari', 'Kadapa',
]

const TOWNS = [
  // Telangana
  'Secunderabad', 'Hanamkonda', 'Ramagundam', 'Miryalaguda', 'Siddipet', 'Zaheerabad', 'Bhongir', 'Bhuvanagiri',
  'Kothagudem', 'Bhadrachalam', 'Gadwal', 'Tandur', 'Sircilla', 'Bhupalpally', 'Kodad', 'Huzurabad', 'Jangaon',
  'Bodhan', 'Armoor', 'Metpally', 'Korutla', 'Mandamarri', 'Bellampalli', 'Kagaznagar', 'Nirmal', 'Narsampet',
  'Palwancha', 'Sathupally', 'Devarakonda', 'Shadnagar', 'Achampet', 'Kalwakurthy', 'Kollapur', 'Jadcherla', 'Narayankhed', 'Gajwel', 'Husnabad', 'Thorrur', 'Parkal', 'Yellandu', 'Manuguru', 'Nakrekal', 'Chityal', 'Halia', 'Choutuppal', 'Medchal', 'Dubbak', 'Jogipet', 'Andole', 'Narsapur', 'Toopran', 'Ramayampet', 'Banswada', 'Yellareddy', 'Bhainsa', 'Khanapur', 'Utnoor', 'Luxettipet', 'Chennur', 'Manthani', 'Sultanabad', 'Vemulawada', 'Dharmapuri', 'Jammikunta', 'Wardhannapet', 'Ghanpur', 'Eturnagaram', 'Aswaraopeta', 'Madhira', 'Wyra', 'Kalluru', 'Atmakur', 'Makthal', 'Kosgi', 'Amangal', 'Alampur', 'Pebbair', 'Kothakota', 'Parigi', 'Chevella', 'Ibrahimpatnam', 'Shamshabad', 'Shankarpally', 'Chevella',
  // Hyderabad areas
  'Kukatpally', 'Ameerpet', 'Gachibowli', 'Madhapur', 'Kondapur', 'Hitech City', 'LB Nagar', 'Dilsukhnagar', 'Uppal',
  'Mehdipatnam', 'Banjara Hills', 'Jubilee Hills', 'Begumpet', 'Miyapur', 'Chandanagar', 'Lingampally', 'Kompally',
  'Malkajgiri', 'Alwal', 'Bowenpally', 'Tarnaka', 'Habsiguda', 'Nacharam', 'Kapra', 'Boduppal', 'Peerzadiguda',
  'Vanasthalipuram', 'Hayathnagar', 'Saroornagar', 'Kothapet', 'Malakpet', 'Charminar', 'Falaknuma',
  'Chandrayangutta', 'Attapur', 'Rajendranagar', 'Tolichowki', 'Manikonda', 'Narsingi', 'Kokapet', 'Nizampet',
  'Bachupally', 'Medchal', 'Patancheru', 'Ramachandrapuram', 'Sanathnagar', 'Erragadda', 'SR Nagar', 'Panjagutta',
  'Khairatabad', 'Lakdikapul', 'Nampally', 'Abids', 'Koti', 'Himayatnagar', 'Narayanguda', 'Kachiguda', 'Amberpet',
  'Musheerabad', 'Chikkadpally', 'Moosapet', 'Jeedimetla', 'Quthbullapur', 'Gajularamaram', 'Sainikpuri',
  'AS Rao Nagar', 'Moula Ali', 'Ghatkesar', 'Pocharam', 'Shamirpet', 'Turkayamjal', 'Adibatla', 'Maheshwaram',
  'Golconda', 'Langar Houz', 'Karwan', 'Asif Nagar', 'Shaikpet', 'Film Nagar', 'Yousufguda', 'Borabanda',
  'Bahadurpura', 'Santosh Nagar', 'Saidabad', 'Champapet', 'Meerpet', 'Badangpet', 'Jillelguda', 'Nagole',
  'Ramanthapur', 'Mallapur', 'Kushaiguda', 'Dammaiguda', 'Keesara', 'Ghanpur', 'Suraram', 'Dundigal', 'Gandimaisamma',
  // Andhra Pradesh
  'Vijayawada', 'Visakhapatnam', 'Vizag', 'Rajahmundry', 'Rajamahendravaram', 'Machilipatnam', 'Ongole', 'Tenali',
  'Proddatur', 'Hindupur', 'Bhimavaram', 'Amaravati', 'Puttaparthi', 'Narasaraopet', 'Paderu', 'Rayachoti',
  'Amalapuram', 'Madanapalle', 'Chilakaluripet', 'Gudivada', 'Tadepalligudem', 'Adoni', 'Dharmavaram', 'Kavali',
  'Gudur', 'Srikalahasti', 'Nuzvid', 'Mangalagiri',
  // Rest of India
  'Mumbai', 'New Delhi', 'Bengaluru', 'Bangalore', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Jaipur', 'Lucknow',
  'Kanpur', 'Nagpur', 'Indore', 'Bhopal', 'Patna', 'Surat', 'Vadodara', 'Ludhiana', 'Agra', 'Nashik', 'Varanasi',
  'Coimbatore', 'Madurai', 'Mysuru', 'Mysore', 'Kochi', 'Thiruvananthapuram', 'Bhubaneswar', 'Guwahati', 'Ranchi',
  'Raipur', 'Dehradun', 'Noida', 'Gurugram', 'Gurgaon', 'Ghaziabad', 'Faridabad', 'Meerut', 'Prayagraj', 'Amritsar',
  'Jodhpur', 'Udaipur', 'Kota', 'Gwalior', 'Jabalpur', 'Aurangabad', 'Solapur', 'Hubballi', 'Mangaluru', 'Belagavi',
  'Kalaburagi', 'Bidar', 'Raichur', 'Ballari', 'Panaji', 'Srinagar', 'Jammu', 'Shimla', 'Gaya', 'Durgapur',
  'Asansol', 'Siliguri', 'Cuttack', 'Rourkela', 'Vellore', 'Salem', 'Tiruchirappalli', 'Tirunelveli', 'Kozhikode',
  'Thrissur', 'Hosur', 'Gandhinagar', 'Rajkot', 'Bhavnagar', 'Jamnagar', 'Chandrapur', 'Nanded', 'Latur',
]

/** All known places, longest first so "East Godavari" wins over "Godavari". */
export const KNOWN_PLACES: string[] = [...new Set([...STATES, ...TELANGANA_DISTRICTS, ...ANDHRA_DISTRICTS, ...TOWNS])]

/** Builds a "sounds-like" key for Indian English spellings. */
export function soundKey(value: string): string {
  let s = value.toLowerCase().replace(/[^a-z]/g, '')
  if (!s) return ''
  s = s
    .replace(/ph/g, 'f')
    .replace(/ch/g, 'C')
    .replace(/sh/g, 'S')
    .replace(/([bdgkpt])h/g, '$1')
    .replace(/x/g, 'ks')
    .replace(/q/g, 'k')
    .replace(/ck/g, 'k')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/d/g, 't')
    .replace(/b/g, 'p')
    .replace(/g/g, 'k')
    .replace(/y/g, 'i')
  const first = s[0]
  // Keep the first sound, drop vowels and 'h' after it, and squeeze repeated letters.
  const rest = s.slice(1).replace(/[aeiouh]/g, '')
  return (first + rest).replace(/(.)\1+/g, '$1').replace(/S/g, 's')
}

function distance(a: string, b: string): number {
  if (a === b) return 0
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1))
      previous = current
    }
  }
  return row[b.length]
}

type Entry = { name: string; flat: string; key: string }

function entriesFor(names: string[]): Entry[] {
  return names
    .map((name) => name.trim())
    .filter((name) => /[a-z]/i.test(name))
    .map((name) => ({ name, flat: name.toLowerCase().replace(/[^a-z]/g, ''), key: soundKey(name) }))
    .filter((entry) => entry.flat.length >= 4 && entry.key.length >= 3)
}

const KNOWN_ENTRIES = entriesFor(KNOWN_PLACES)

/**
 * Finds the real place a heard word (or words run together) most likely means.
 * `loose` also accepts a one-sound difference — used for fields that hold only a place name.
 */
export function matchPlace(heard: string, loose: boolean, extra: string[] = []): string | null {
  const flat = heard.toLowerCase().replace(/[^a-z]/g, '')
  if (flat.length < 4) return null
  const key = soundKey(flat)
  if (key.length < 3) return null
  let best: { entry: Entry; score: number } | null = null
  // Names from the person's own PIN code come first, then the general list.
  for (const entry of [...entriesFor(extra), ...KNOWN_ENTRIES]) {
    if (entry.flat === flat) return entry.name
    const spelled = distance(flat, entry.flat)
    const similarity = 1 - spelled / Math.max(flat.length, entry.flat.length)
    const keyGap = distance(key, entry.key)
    const longest = Math.max(flat.length, entry.flat.length)
    // Same sound, and at most about one wrong letter in four ("Hyderbat" → "Hyderabad").
    const sameSound = keyGap === 0 && spelled <= Math.max(1, Math.floor(longest * 0.25))
    const nearSound = loose && keyGap === 1 && entry.key.length >= 5 && similarity >= 0.75
    if (!sameSound && !nearSound) continue
    const score = keyGap * 10 + spelled
    if (!best || score < best.score) best = { entry, score }
  }
  return best?.entry.name ?? null
}

/**
 * Corrects mis-spelled place names inside an answer. Tries runs of 1–3 words so that
 * "Secunder bad" and "Ranga reddy" are matched as one name. Telugu/Hindi script is left alone.
 */
export function correctPlaces(text: string, options: { loose?: boolean; extra?: string[] } = {}): string {
  const tokens = text.split(/(\s+|,)/)
  const wordIndexes = tokens.map((token, index) => (/[a-z]/i.test(token) ? index : -1)).filter((index) => index >= 0)
  const out = [...tokens]
  let w = 0
  while (w < wordIndexes.length) {
    let replaced = false
    for (let span = Math.min(3, wordIndexes.length - w); span >= 1; span -= 1) {
      const first = wordIndexes[w]
      const last = wordIndexes[w + span - 1]
      // Only join words separated by plain spaces (not commas).
      if (tokens.slice(first, last + 1).some((token) => token === ',')) continue
      const heard = tokens.slice(first, last + 1).join('')
      if (!/^[a-z\s.-]+$/i.test(heard)) continue
      const match = matchPlace(heard, Boolean(options.loose), options.extra)
      if (!match) continue
      const alreadyRight = heard.replace(/\s+/g, ' ').toLowerCase() === match.toLowerCase()
      if (!alreadyRight) {
        out[first] = match
        for (let i = first + 1; i <= last; i += 1) out[i] = ''
      }
      w += span
      replaced = true
      break
    }
    if (!replaced) w += 1
  }
  return out.join('').replace(/\s+/g, ' ').trim()
}

/** Fields that hold a place name (or an address that contains place names). */
const PLACE_FIELD = /city|town|village|district|state(?!ment)|mandal|tehsil|sub_district|post_office|locality|circle|place|hospital|birth_place/i
const ADDRESS_FIELD = /address/i

export function placeMode(fieldId: string): 'only' | 'inside' | null {
  if (/place_type|_type$/.test(fieldId)) return null
  if (PLACE_FIELD.test(fieldId)) return /locality|hospital|circle|other_place|^place$/.test(fieldId) ? 'inside' : 'only'
  if (ADDRESS_FIELD.test(fieldId)) return 'inside'
  return null
}
