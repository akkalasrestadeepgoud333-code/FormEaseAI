export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value.replace(/^data:[^;]+;base64,/, ''))
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

export function languageCode(value: string): string {
  const normalized = value.toLowerCase()
  if (normalized.startsWith('te')) return 'te'
  if (normalized.startsWith('hi')) return 'hi'
  return 'en'
}

export function languageName(value: string): 'English' | 'Telugu' | 'Hindi' {
  const code = languageCode(value)
  return code === 'te' ? 'Telugu' : code === 'hi' ? 'Hindi' : 'English'
}

export function normalizeLanguage(value: string): 'English' | 'Telugu' | 'Hindi' {
  return languageName(value)
}

export function extractJson(value: string): unknown {
  const trimmed = value.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
  try {
    return JSON.parse(trimmed)
  } catch {
    const start = trimmed.indexOf('{')
    const end = trimmed.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1))
    throw new Error('Model did not return valid JSON')
  }
}

export function simplePdf(title: string, lines: string[]): Uint8Array {
  const safe = (value: string) => value.replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7e]/g, '?')
  const content = `BT /F1 12 Tf 48 760 Td 18 TL (${safe(title)}) Tj T* ${lines
    .map((line) => `(${safe(line)}) Tj T*`)
    .join(' ')} ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ]
  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((object, index) => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new TextEncoder().encode(pdf)
}
