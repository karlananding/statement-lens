import { ArrowDown, ArrowUp, ArrowUpDown, Check, Copy } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CATEGORY_COLORS, CATEGORY_LABEL, money } from '../lib/format'
import type { Transaction } from '../types'

type SortKey = 'date' | 'merchant' | 'category' | 'amount'
type SortDir = 'asc' | 'desc'

const COLUMNS: { key: SortKey; label: string; align: 'left' | 'right' }[] = [
  { key: 'date', label: 'Date', align: 'left' },
  { key: 'merchant', label: 'Merchant', align: 'left' },
  { key: 'category', label: 'Category', align: 'left' },
  { key: 'amount', label: 'Amount', align: 'right' },
]

const text = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })

const COMPARE: Record<SortKey, (a: Transaction, b: Transaction) => number> = {
  date: (a, b) => a.date.localeCompare(b.date), // ISO YYYY-MM-DD sorts chronologically
  merchant: (a, b) => text(a.merchant, b.merchant),
  category: (a, b) => text(CATEGORY_LABEL(a.category), CATEGORY_LABEL(b.category)),
  amount: (a, b) => a.amount - b.amount,
}

/** Stable tiebreak so equal keys keep a predictable order. */
const tiebreak = (a: Transaction, b: Transaction) =>
  a.date.localeCompare(b.date) || text(a.merchant, b.merchant) || a.id.localeCompare(b.id)

/** Strip tabs/newlines so a value can never break TSV rows or columns. */
const cleanCell = (s: string) => s.replace(/[\t\r\n]+/g, ' ').replace(/ {2,}/g, ' ').trim()

function toTsv(rows: Transaction[]) {
  const lines = ['Date\tMerchant\tCategory\tAmount']
  for (const t of rows) {
    lines.push(`${cleanCell(t.date)}\t${cleanCell(t.merchant)}\t${cleanCell(CATEGORY_LABEL(t.category))}\t${t.amount.toFixed(2)}`)
  }
  return lines.join('\n')
}

async function writeClipboard(value: string) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    await navigator.clipboard.writeText(value)
    return
  }
  // Fallback for non-secure contexts (e.g. LAN IP during development)
  const ta = document.createElement('textarea')
  ta.value = value
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  const ok = document.execCommand('copy')
  ta.remove()
  if (!ok) throw new Error('copy failed')
}

export function Ledger({ rows, total }: { rows: Transaction[]; total: number }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'date', dir: 'asc' })
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const sorted = useMemo(() => {
    const cmp = COMPARE[sort.key]
    const sign = sort.dir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => sign * cmp(a, b) || tiebreak(a, b))
  }, [rows, sort])

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))

  const copy = async () => {
    window.clearTimeout(timer.current)
    try {
      await writeClipboard(toTsv(sorted))
      setCopyState('copied')
    } catch {
      setCopyState('error')
    }
    timer.current = window.setTimeout(() => setCopyState('idle'), 2000)
  }

  const sortLabel = `${COLUMNS.find((c) => c.key === sort.key)?.label} ${sort.dir === 'asc' ? '↑' : '↓'}`
  // Print splits the (sorted) rows into two side-by-side tables, read top-to-bottom then left-to-right.
  const half = Math.ceil(sorted.length / 2)

  return (
    <section className="card ledger">
      <div className="card-title mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-baseline gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Approved Transactions</h2>
          <span className="text-xs text-slate-500">
            {rows.length} · sorted by {sortLabel}
          </span>
        </div>
        {rows.length > 0 && (
          <div className="no-print ml-auto flex items-center gap-2.5">
            <span className="hidden text-xs text-slate-500 md:inline">
              Formatted for direct paste into Excel &amp; Google Sheets (preserves rows &amp; columns)
            </span>
            <button
              type="button"
              onClick={copy}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ring-1 transition ${
                copyState === 'copied'
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  : copyState === 'error'
                    ? 'bg-red-50 text-red-700 ring-red-200'
                    : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'
              }`}
              aria-live="polite"
            >
              {copyState === 'copied' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copyState === 'copied' ? 'Copied!' : copyState === 'error' ? 'Copy failed' : 'Copy Table'}
            </button>
            <span className="text-xs text-slate-500 md:hidden">Excel &amp; Sheets ready</span>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">No approved transactions.</p>
      ) : (
        <>
          {/* Interactive table (screen) */}
          <table className="ledger-table ledger-screen w-full table-fixed border-collapse text-sm">
            <LedgerCols />
            <thead>
              <tr className="border-b border-slate-200">
                {COLUMNS.map((c) => {
                  const active = sort.key === c.key
                  const Icon = active ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
                  return (
                    <th
                      key={c.key}
                      scope="col"
                      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className={`pb-2 text-xs font-medium uppercase tracking-wide ${c.align === 'right' ? 'text-right' : 'text-left'}`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className={`group inline-flex items-center gap-1 rounded uppercase tracking-wide hover:text-slate-900 ${
                          active ? 'text-slate-900' : 'text-slate-500'
                        }`}
                        title={`Sort by ${c.label}`}
                      >
                        {c.label}
                        <Icon
                          aria-hidden
                          className={`size-3 ${active ? 'text-indigo-600' : 'text-slate-300 group-hover:text-slate-400'}`}
                        />
                      </button>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {sorted.map((t) => (
                <Row key={t.id} t={t} />
              ))}
            </tbody>
            <tfoot>
              <TotalRow total={total} />
            </tfoot>
          </table>

          {/* Two-column print layout, same sorted order */}
          <div className="ledger-print">
            {[sorted.slice(0, half), sorted.slice(half)].map((part, i) => (
              <table key={i} className="ledger-table w-full table-fixed border-collapse">
                <LedgerCols />
                <thead>
                  <tr className="border-b border-slate-200">
                    {COLUMNS.map((c) => (
                      <th key={c.key} scope="col" className={`font-medium uppercase text-slate-500 ${c.align === 'right' ? 'text-right' : 'text-left'}`}>
                        {c.label}
                        {sort.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {part.map((t) => (
                    <Row key={t.id} t={t} />
                  ))}
                </tbody>
                {i === 1 && (
                  <tfoot>
                    <TotalRow total={total} />
                  </tfoot>
                )}
              </table>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function LedgerCols() {
  return (
    <colgroup>
      <col className="w-[6.5rem]" />
      <col />
      <col className="w-[34%]" />
      <col className="w-[6.5rem]" />
    </colgroup>
  )
}

// Cells hold only inline text (the category dot is an empty inline element and the
// "reviewed" tag is CSS-generated), so drag-selecting rows pastes cleanly into sheets.
function Row({ t }: { t: Transaction }) {
  return (
    <tr className="ledger-row border-b border-slate-100 hover:bg-slate-50">
      <td className="py-2 pr-3 tabular-nums whitespace-nowrap text-slate-500">{t.date}</td>
      <td
        className={`truncate py-2 pr-3 font-medium text-slate-800 ${t.is_suspicious ? 'reviewed' : ''}`}
        title={t.is_suspicious ? `${t.merchant} (acknowledged: ${t.suspicious_reason})` : t.merchant}
      >
        {t.merchant}
      </td>
      <td className="truncate py-2 pr-3 text-slate-600">
        <span className="cat-dot" style={{ background: CATEGORY_COLORS[t.category] }} />
        {CATEGORY_LABEL(t.category)}
      </td>
      <td className="py-2 text-right tabular-nums whitespace-nowrap text-slate-900">{money(t.amount)}</td>
    </tr>
  )
}

function TotalRow({ total }: { total: number }) {
  return (
    <tr className="ledger-total border-t border-slate-200 font-semibold text-slate-900">
      <td className="pt-2" />
      <td className="pt-2" colSpan={2}>
        Total approved
      </td>
      <td className="pt-2 text-right tabular-nums whitespace-nowrap">{money(total)}</td>
    </tr>
  )
}
