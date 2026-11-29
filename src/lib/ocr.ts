export type BrowserOcrBox = {
  text: string
  confidence: number
  box: number[]
}

export type BrowserOcrResult = {
  text: string
  boxes: BrowserOcrBox[]
  engine: string
}

const LANGUAGE_CODES: Record<string, string> = {
  english: 'eng',
  telugu: 'tel',
  hindi: 'hin',
}

export async function recognizeImage(file: File, language: string): Promise<BrowserOcrResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Select a PNG, JPEG, or WebP image for OCR.')
  }
  const code = LANGUAGE_CODES[language.trim().toLowerCase()] ?? 'eng'
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker(code, 1)
  try {
    const result = await worker.recognize(file, {}, { text: true, blocks: true })
    const text = result.data.text.trim()
    if (!text) throw new Error('No text was detected in the image. Try a clearer photo.')
    const boxes = (result.data.blocks ?? [])
      .flatMap((block) => block.paragraphs ?? [])
      .flatMap((paragraph) => paragraph.lines ?? [])
      .flatMap((line) => line.words ?? [])
      .filter((word) => Boolean(word.text))
      .map((word) => ({
        text: word.text,
        confidence: Math.max(0, Math.min(1, word.confidence / 100)),
        box: [word.bbox.x0, word.bbox.y0, word.bbox.x1, word.bbox.y1],
      }))
    return { text, boxes, engine: 'tesseract' }
  } finally {
    await worker.terminate()
  }
}
