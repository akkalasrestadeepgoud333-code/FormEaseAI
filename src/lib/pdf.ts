// Builds the filled-form PDF inside the browser / phone.
// Text is drawn on a canvas first, so Telugu and Hindi letters are shaped correctly by the
// device's own fonts (the old server PDF turned them into "????"). Then each page is placed
// into an A4 PDF with jsPDF. Nothing is uploaded anywhere.

import { jsPDF } from 'jspdf'
import { Capacitor } from '@capacitor/core'
import { formValues, visibleFields } from '../../shared/forms/engine'
import { pick } from '../../shared/forms/i18n'
import { displayValue } from '../../shared/forms/parse'
import type { FormField, FormTemplate, Lang, Values } from '../../shared/forms/types'

const W = 1240 // A4 at 150 dpi
const H = 1754
const M = 70 // page margin
const FONT = '"Noto Sans", "Noto Sans Telugu", "Noto Sans Devanagari", "Nirmala UI", "Mangal", "Gautami", "Segoe UI", Roboto, Arial, sans-serif'
const INK = '#111827'
const MUTED = '#4b5563'
const LINE = '#9ca3af'
const BRAND = '#312e81'

type Page = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }

function newPage(): Page {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available on this device')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)
  ctx.textBaseline = 'top'
  return { canvas, ctx }
}

function font(ctx: CanvasRenderingContext2D, size: number, weight = 400) {
  ctx.font = `${weight} ${size}px ${FONT}`
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/)
    let line = ''
    for (const word of words) {
      const test = line ? `${line} ${word}` : word
      if (ctx.measureText(test).width <= maxWidth || !line) {
        line = test
        // a single very long word (e.g. an email) is broken by characters
        while (ctx.measureText(line).width > maxWidth && line.length > 1) {
          let cut = line.length - 1
          while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) cut -= 1
          lines.push(line.slice(0, cut))
          line = line.slice(cut)
        }
      } else {
        lines.push(line)
        line = word
      }
    }
    lines.push(line)
  }
  return lines
}

export type PdfInput = {
  template: FormTemplate
  values: Values
  lang: Lang
  nextSteps?: string[]
  consentText: string
  draftNote: string
}

export function renderFormPages(input: PdfInput): HTMLCanvasElement[] {
  const { template, lang } = input
  const values = formValues(template, input.values)
  const fields = visibleFields(template, input.values).filter((f) => f.kind !== 'consent')
  const pages: Page[] = []
  let page = newPage()
  pages.push(page)
  let y = M

  const ensure = (height: number) => {
    if (y + height > H - M - 50) {
      page = newPage()
      pages.push(page)
      y = M
    }
  }

  // --- header
  const { ctx } = page
  ctx.fillStyle = BRAND
  ctx.fillRect(0, 0, W, 12)
  font(ctx, 34, 700)
  ctx.fillStyle = INK
  for (const line of wrap(ctx, template.official_form_name ?? template.title.en, W - 2 * M)) {
    ctx.fillText(line, M, y)
    y += 44
  }
  if (lang !== 'en') {
    font(ctx, 26, 600)
    ctx.fillStyle = MUTED
    ctx.fillText(pick(template.title, lang), M, y)
    y += 38
  }
  font(ctx, 20, 500)
  ctx.fillStyle = '#b45309'
  for (const line of wrap(ctx, `DRAFT — ${input.draftNote}`, W - 2 * M)) {
    ctx.fillText(line, M, y + 6)
    y += 28
  }
  y += 24

  // --- sections
  const sections = template.sections?.length ? template.sections : [{ id: '', labels: template.title }]
  const labelWidth = 420
  const valueX = M + labelWidth + 20
  const valueWidth = W - M - valueX
  for (const section of sections) {
    const sectionFields = fields.filter((f) => (f.section ?? '') === section.id || (!section.id && !f.section))
    if (!sectionFields.length) continue
    ensure(70)
    const c = page.ctx
    c.fillStyle = '#eef2ff'
    c.fillRect(M, y, W - 2 * M, 50)
    font(c, 24, 700)
    c.fillStyle = BRAND
    const heading = lang === 'en' ? section.labels.en : `${section.labels.en}  ·  ${pick(section.labels, lang)}`
    c.fillText(heading, M + 16, y + 12)
    y += 64

    for (const field of sectionFields) {
      drawField(field)
    }
    y += 12
  }

  function drawField(field: FormField) {
    const c = page.ctx
    // choices are printed with the wording of the official form (e.g. "Enrolment", "Verified")
    const raw = values[field.id] ?? ''
    let shown = !raw ? '' : ['choice', 'multi', 'yesno', 'consent'].includes(field.kind) ? raw : displayValue(field, raw, 'en')
    if (shown && field.splitName) {
      // Form 93 wants separate First / Middle / Last name boxes
      const parts = shown.split(/\s+/)
      const first = parts[0] ?? ''
      const last = parts.length > 1 ? parts[parts.length - 1] : ''
      const middle = parts.slice(1, -1).join(' ')
      shown = `First: ${first}\nMiddle: ${middle || '—'}\nLast: ${last || '—'}`
    }
    font(c, 28, 600)
    const valueLines = wrap(c, shown || '—', valueWidth - 24)
    font(c, 20, 600)
    const labelLines = wrap(c, field.labels.en, labelWidth)
    font(c, 18, 400)
    const localLines = lang !== 'en' ? wrap(c, pick(field.labels, lang), labelWidth) : []
    const height = Math.max(labelLines.length * 26 + localLines.length * 24, valueLines.length * 36) + 26
    ensure(height + 10)
    const cc = page.ctx
    let ly = y + 8
    font(cc, 20, 600)
    cc.fillStyle = INK
    for (const line of labelLines) {
      cc.fillText(line, M, ly)
      ly += 26
    }
    font(cc, 18, 400)
    cc.fillStyle = MUTED
    for (const line of localLines) {
      cc.fillText(line, M, ly)
      ly += 24
    }
    cc.strokeStyle = LINE
    cc.lineWidth = 2
    cc.strokeRect(valueX, y, valueWidth, height - 6)
    font(cc, 28, 600)
    cc.fillStyle = shown ? INK : '#9ca3af'
    let vy = y + 10
    for (const line of valueLines) {
      cc.fillText(line, valueX + 12, vy)
      vy += 36
    }
    y += height + 6
  }

  // --- declaration and signature boxes (signed at the centre)
  ensure(330)
  {
    const c = page.ctx
    font(c, 22, 700)
    c.fillStyle = INK
    c.fillText('Declaration', M, y)
    y += 34
    font(c, 19, 400)
    c.fillStyle = MUTED
    const consentText = values.declaration === 'Yes' || input.values.declaration === 'Yes'
      ? `${input.consentText} (Applicant agreed in FormEase AI.)`
      : input.consentText
    for (const line of wrap(c, consentText, W - 2 * M)) {
      c.fillText(line, M, y)
      y += 26
    }
    y += 20
    const boxW = (W - 2 * M - 40) / 3
    const labels = ['Signature / thumb impression of applicant', 'Date', 'Signature of verifier (at centre)']
    labels.forEach((label, index) => {
      const x = M + index * (boxW + 20)
      c.strokeStyle = LINE
      c.strokeRect(x, y, boxW, 130)
      font(c, 17, 500)
      c.fillStyle = MUTED
      for (const [i, line] of wrap(c, label, boxW - 20).entries()) c.fillText(line, x + 10, y + 138 + i * 22)
    })
    y += 190
  }

  // --- next steps
  if (input.nextSteps?.length) {
    ensure(120)
    const c = page.ctx
    font(c, 22, 700)
    c.fillStyle = INK
    c.fillText(lang === 'te' ? 'తర్వాత చేయవలసినవి' : lang === 'hi' ? 'आगे क्या करें' : 'What to do next', M, y)
    y += 36
    input.nextSteps.forEach((step, index) => {
      const c2 = page.ctx
      font(c2, 19, 400)
      const lines = wrap(c2, `${index + 1}. ${step}`, W - 2 * M)
      ensure(lines.length * 27 + 8)
      const c3 = page.ctx
      font(c3, 19, 400)
      c3.fillStyle = INK
      for (const line of lines) {
        c3.fillText(line, M, y)
        y += 27
      }
      y += 6
    })
  }

  // --- footers
  const stamp = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
  pages.forEach((p, index) => {
    font(p.ctx, 16, 400)
    p.ctx.fillStyle = MUTED
    p.ctx.fillText(`FormEase AI draft · ${stamp} · ${template.source_url}`, M, H - M + 10)
    const label = `Page ${index + 1} / ${pages.length}`
    p.ctx.fillText(label, W - M - p.ctx.measureText(label).width, H - M + 10)
  })
  return pages.map((p) => p.canvas)
}

export async function buildFormPdf(input: PdfInput): Promise<Blob> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))])
  }
  const canvases = renderFormPages(input)
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  canvases.forEach((canvas, index) => {
    if (index > 0) pdf.addPage()
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297)
  })
  pdf.setProperties({ title: `${input.template.title.en} — FormEase AI draft`, creator: 'FormEase AI' })
  return pdf.output('blob')
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]+,/, ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export const APP_TOO_OLD = 'APP_TOO_OLD'

/** Saves the PDF: a normal download in the browser, Documents folder + share sheet on Android. */
export async function savePdf(blob: Blob, fileName: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    if (!Capacitor.isPluginAvailable('Filesystem')) {
      // An older installed app (built before PDF saving existed). Try the phone's share sheet,
      // otherwise tell the person to update the app.
      const file = new File([blob], fileName, { type: 'application/pdf' })
      const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean }
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: fileName })
        return
      }
      throw new Error(APP_TOO_OLD)
    }
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
    const data = await blobToBase64(blob)
    // Keep a copy in Documents when the OS allows it, and always offer the share sheet so the
    // person can save it to Files / Drive or send it on WhatsApp to a CSC operator.
    await Filesystem.writeFile({ path: fileName, data, directory: Directory.Documents, recursive: true }).catch(() => undefined)
    const shared = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache, recursive: true })
    try {
      await Share.share({ title: fileName, url: shared.uri, dialogTitle: fileName })
    } catch {
      // the share sheet was closed; the file is still saved
    }
    return
  }
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
