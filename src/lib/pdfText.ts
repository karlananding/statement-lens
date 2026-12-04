import type { TextItem } from 'pdfjs-dist/types/src/display/api'
import { CapacityError, LIMITS } from './errors'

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

/** Personal statements fit well within this; longer PDFs are rejected as beyond demo scope. */
export const MAX_PDF_PAGES = LIMITS.maxPages

// Headings that start legal/disclosure sections with no new purchases in them.
const BOILERPLATE_HEADING =
  /^(important information( about your account)?|interest charge calculation|glossary( of terms)?|your billing rights|billing rights summary|important notices?|notice about|terms and conditions|privacy (notice|policy)|how (we calculate|to avoid paying) interest|explanation of (your )?(balance|interest)|information about your account|annual percentage rate \(apr\) for|year[- ]to[- ]date totals)/i

// Headings that start transaction tables again, ending a boilerplate section.
const ACTIVITY_HEADING =
  /^(account activity|transactions?( detail| summary)?|purchases( and (other )?(charges|adjustments))?|payments,? (and )?(other )?credits|new (charges|purchases)|fees( charged)?|interest charged|cash advances?|balance transfers?)\b/i

// Lines that must never be trimmed: Gemini needs them for statement_date / billing_period.
const KEEP_LINE = /(closing date|statement date|billing (period|cycle)|opening\/closing)/i

export interface TrimResult {
  text: string
  removedLines: number
}

/**
 * Drops legal/disclosure sections (from a boilerplate heading until the next
 * activity heading) and collapses runs of whitespace and blank lines, so the
 * model only reads headers and transaction tables.
 */
export function trimBoilerplate(raw: string): TrimResult {
  const out: string[] = []
  let skipping = false
  let removedLines = 0
  for (const line of raw.split('\n')) {
    const clean = line.replace(/ {2,}/g, ' ').replace(/\t{2,}/g, '\t').trim()
    if (!clean) continue
    if (clean.startsWith('--- Page ')) {
      out.push(clean)
      continue
    }
    const heading = clean.replace(/\t/g, ' ')
    if (heading.length <= 90 && BOILERPLATE_HEADING.test(heading)) skipping = true
    else if (heading.length <= 60 && ACTIVITY_HEADING.test(heading)) skipping = false

    if (skipping && !KEEP_LINE.test(clean)) {
      removedLines++
      continue
    }
    out.push(clean)
  }
  // Drop page markers left with nothing under them.
  const text = out
    .filter((l, i) => !(l.startsWith('--- Page ') && (i === out.length - 1 || out[i + 1].startsWith('--- Page '))))
    .join('\n')
  return { text, removedLines }
}

export interface ExtractResult {
  text: string
  pagesRead: number
  totalPages: number
}

/**
 * Extracts layout-preserving, tab-separated text from up to MAX_PDF_PAGES pages.
 * onPage reports (pagesDone, pagesToRead) after each page for progress UI.
 */
export async function extractPdfText(data: ArrayBuffer, onPage?: (done: number, total: number) => void): Promise<ExtractResult> {
  const pdfjs = await loadPdfjs()
  // useWasm: false keeps pdf.js inside the strict CSP in vercel.json (no WebAssembly decoders; text extraction doesn't need them).
  const task = pdfjs.getDocument({ data: new Uint8Array(data), useWasm: false })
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
    // Fail fast, before parsing anything, if the document is beyond demo scope.
    if (doc.numPages > MAX_PDF_PAGES) {
      throw new CapacityError('pages', `${doc.numPages} pages; limit is ${MAX_PDF_PAGES}`)
    }
    const pages: string[] = []
    const toRead = Math.min(doc.numPages, MAX_PDF_PAGES)
    onPage?.(0, toRead)
    for (let p = 1; p <= toRead; p++) {
      const page = await doc.getPage(p)
      const content = await page.getTextContent()
      const items = content.items.filter((i): i is TextItem => 'str' in i)
      pages.push(`--- Page ${p} ---\n${layoutPage(items)}`)
      page.cleanup()
      onPage?.(p, toRead)
    }
    return { text: pages.join('\n\n'), pagesRead: toRead, totalPages: doc.numPages }
  } finally {
    void task.destroy()
  }
}
