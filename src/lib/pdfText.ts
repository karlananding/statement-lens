import type { TextItem } from 'pdfjs-dist/types/src/display/api'

/** Items whose baselines are within this many PDF points share a row. */
const ROW_TOLERANCE = 3

export class PdfPasswordError extends Error {
  constructor() {
    super('This PDF is password-protected. Please upload an unlocked statement PDF.')
    this.name = 'PdfPasswordError'
  }
}

// pdf.js (~1 MB incl. worker) is only loaded when a PDF is actually uploaded.
let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null
function loadPdfjs() {
  pdfjsPromise ??= import('pdfjs-dist').then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
    return pdfjs
  })
  return pdfjsPromise
}

interface Row {
  y: number
  items: TextItem[]
}

/**
 * Rebuilds each page's visual layout: items are grouped into rows by their
 * baseline Y (transform[5], ±3pt), rows run top-to-bottom, and items within a
 * row run left-to-right by X (transform[4]). Separate columns are joined with
 * a tab; fragments of the same phrase (small horizontal gap) with a space.
 */
function layoutPage(items: TextItem[]): string {
  const rows: Row[] = []
  for (const item of items) {
    if (!item.str || !item.str.trim()) continue
    const y = item.transform[5] as number
    let row = rows.find((r) => Math.abs(r.y - y) <= ROW_TOLERANCE)
    if (!row) {
      row = { y, items: [] }
      rows.push(row)
    }
    row.items.push(item)
  }

  // PDF user space has its origin at the bottom-left, so larger Y is higher on the page.
  rows.sort((a, b) => b.y - a.y)

  return rows
    .map((row) => {
      const sorted = row.items.sort((a, b) => (a.transform[4] as number) - (b.transform[4] as number))
      let line = ''
      let prevEnd: number | null = null
      for (const item of sorted) {
        const x = item.transform[4] as number
        const fontSize = Math.hypot(item.transform[2] as number, item.transform[3] as number) || item.height || 10
        if (prevEnd !== null) {
          const gap = x - prevEnd
          line += gap > fontSize * 1.2 ? '\t' : gap > fontSize * 0.15 ? ' ' : ''
        }
        line += item.str.trim()
        prevEnd = x + item.width
      }
      return line
    })
    .join('\n')
}

/** Extracts layout-preserving, tab-separated text from every page of a PDF. */
export async function extractPdfText(data: ArrayBuffer): Promise<string> {
  const pdfjs = await loadPdfjs()
  const task = pdfjs.getDocument({ data: new Uint8Array(data) })
  let doc
  try {
    doc = await task.promise
  } catch (err) {
    if (err instanceof pdfjs.PasswordException || (err as { name?: string })?.name === 'PasswordException') {
      throw new PdfPasswordError()
    }
    throw new Error('Could not read this PDF. It may be corrupted; try re-downloading the statement.')
  }

  try {
    const pages: string[] = []
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p)
      const content = await page.getTextContent()
      const items = content.items.filter((i): i is TextItem => 'str' in i)
      pages.push(`--- Page ${p} ---\n${layoutPage(items)}`)
      page.cleanup()
    }
    return pages.join('\n\n')
  } finally {
    void task.destroy()
  }
}
