import type { Category, Transaction } from '../types'
import { CATEGORY_LABEL } from './format'

export type SortKey = 'date' | 'merchant' | 'category' | 'amount'
export type SortDir = 'asc' | 'desc'
export type LedgerView = 'detailed' | 'summary'
export interface LedgerSort {
  key: SortKey
  dir: SortDir
}

export const DEFAULT_SORT: LedgerSort = { key: 'date', dir: 'asc' }

/** One table row: a single transaction (Detailed) or a merchant group (Summary). */
export interface LedgerRow {
  key: string
  /** Detailed: the transaction date. Summary: the latest date in the group. */
  date: string
  merchant: string
  category: Category
  amount: number
  count: number
  /** Contains a suspicious charge the user acknowledged. */
  reviewed: boolean
  reviewNote?: string
}

const text = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })
const merchantKey = (m: string) => m.trim().toLowerCase().replace(/\s+/g, ' ')

const COMPARE: Record<SortKey, (a: LedgerRow, b: LedgerRow) => number> = {
  date: (a, b) => a.date.localeCompare(b.date), // ISO YYYY-MM-DD sorts chronologically
  merchant: (a, b) => text(a.merchant, b.merchant),
  category: (a, b) => text(CATEGORY_LABEL(a.category), CATEGORY_LABEL(b.category)),
  amount: (a, b) => a.amount - b.amount,
}

/** Stable tiebreak so equal keys keep a predictable order. */
const tiebreak = (a: LedgerRow, b: LedgerRow) => a.date.localeCompare(b.date) || text(a.merchant, b.merchant) || a.key.localeCompare(b.key)

function toRow(t: Transaction): LedgerRow {
  return {
    key: t.id,
    date: t.date,
    merchant: t.merchant,
    category: t.category,
    amount: t.amount,
    count: 1,
    reviewed: t.is_suspicious,
    reviewNote: t.is_suspicious ? `Acknowledged: ${t.suspicious_reason}` : undefined,
  }
}

/** Groups by cleaned merchant name (case-insensitive). */
function summarize(txns: Transaction[]): LedgerRow[] {
  const groups = new Map<string, Transaction[]>()
  for (const t of txns) {
    const k = merchantKey(t.merchant)
    const list = groups.get(k)
    if (list) list.push(t)
    else groups.set(k, [t])
  }

  return [...groups.entries()].map(([k, list]) => {
    // Category with the largest spend wins if a merchant spans several.
    const byCat = new Map<Category, number>()
    for (const t of list) byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount)
    const category = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0][0]
    const reviewed = list.filter((t) => t.is_suspicious)
    return {
      key: `m:${k}`,
      date: list.reduce((max, t) => (t.date > max ? t.date : max), list[0].date),
      merchant: list[0].merchant,
      category,
      amount: Math.round(list.reduce((s, t) => s + t.amount, 0) * 100) / 100,
      count: list.length,
      reviewed: reviewed.length > 0,
      reviewNote: reviewed.length ? `Includes acknowledged: ${reviewed.map((t) => t.suspicious_reason).join(', ')}` : undefined,
    }
  })
}

/** Category filter → optional merchant grouping → sort. */
export function buildLedgerRows(approved: Transaction[], category: Category | null, view: LedgerView, sort: LedgerSort): LedgerRow[] {
  const filtered = category ? approved.filter((t) => t.category === category) : approved
  const rows = view === 'summary' ? summarize(filtered) : filtered.map(toRow)
  const cmp = COMPARE[sort.key]
  const sign = sort.dir === 'asc' ? 1 : -1
  return rows.sort((a, b) => sign * cmp(a, b) || tiebreak(a, b))
}

/** Strip tabs/newlines so a value can never break TSV rows or columns. */
const cleanCell = (s: string) => s.replace(/[\t\r\n]+/g, ' ').replace(/ {2,}/g, ' ').trim()

export function toTsv(rows: LedgerRow[], view: LedgerView): string {
  if (view === 'summary') {
    const lines = ['Latest Date\tMerchant\tCategory\tTransactions\tAmount']
    for (const r of rows) {
      lines.push(`${cleanCell(r.date)}\t${cleanCell(r.merchant)}\t${cleanCell(CATEGORY_LABEL(r.category))}\t${r.count}\t${r.amount.toFixed(2)}`)
    }
    return lines.join('\n')
  }
  const lines = ['Date\tMerchant\tCategory\tAmount']
  for (const r of rows) {
    lines.push(`${cleanCell(r.date)}\t${cleanCell(r.merchant)}\t${cleanCell(CATEGORY_LABEL(r.category))}\t${r.amount.toFixed(2)}`)
  }
  return lines.join('\n')
}
