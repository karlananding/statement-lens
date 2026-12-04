import { ArrowDown, ArrowUp, ArrowUpDown, Check, Copy, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CATEGORY_COLORS, CATEGORY_LABEL, money } from '../lib/format'
import { toTsv, type LedgerRow, type LedgerSort, type LedgerView, type SortKey } from '../lib/ledger'
import type { Category } from '../types'

const COLUMNS: { key: SortKey; label: string; summaryLabel: string; align: 'left' | 'right' }[] = [
  { key: 'date', label: 'Date', summaryLabel: 'Latest Date', align: 'left' },
  { key: 'merchant', label: 'Merchant', summaryLabel: 'Merchant', align: 'left' },
  { key: 'category', label: 'Category', summaryLabel: 'Category', align: 'left' },
  { key: 'amount', label: 'Amount', summaryLabel: 'Total', align: 'right' },
]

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

interface Props {
  rows: LedgerRow[]
  view: LedgerView
  sort: LedgerSort
  category: Category | null
  /** True when a filter, non-default sort or Summary view is active. */
  dirty: boolean
  onSort: (key: SortKey) => void
  onView: (view: LedgerView) => void
  onClearCategory: () => void
  onReset: () => void
}

export function Ledger({ rows, view, sort, category, dirty, onSort, onView, onClearCategory, onReset }: Props) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const summary = view === 'summary'
  const total = rows.reduce((s, r) => s + r.amount, 0)
  const txnCount = rows.reduce((s, r) => s + r.count, 0)
  const col = (c: (typeof COLUMNS)[number]) => (summary ? c.summaryLabel : c.label)

  const copy = async () => {
    window.clearTimeout(timer.current)
    try {
      await writeClipboard(toTsv(rows, view))
      setCopyState('copied')
    } catch {
      setCopyState('error')
    }
    timer.current = window.setTimeout(() => setCopyState('idle'), 2000)
  }

  const activeCol = COLUMNS.find((c) => c.key === sort.key)
  const sortLabel = `${activeCol ? col(activeCol) : ''} ${sort.dir === 'asc' ? '↑' : '↓'}`
  const countLabel = summary
    ? `${rows.length} merchant${rows.length === 1 ? '' : 's'} · ${txnCount} txn${txnCount === 1 ? '' : 's'}`
    : `${rows.length}`
  // Print splits the (sorted) rows into two side-by-side tables, read top-to-bottom then left-to-right.
  const half = Math.ceil(rows.length / 2)

  return (
    <section className="card ledger">
      <div className="card-title mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-sm font-semibold text-slate-900">Approved Transactions</h2>
          <span className="text-xs text-slate-500">
            {countLabel} · {summary ? 'by merchant · ' : ''}sorted by {sortLabel}
          </span>
          {category && (
            <span
              className="filter-badge inline-flex items-center gap-1.5 rounded-full py-0.5 pr-1 pl-2 text-xs font-medium"
              style={{ color: CATEGORY_COLORS[category], backgroundColor: `${CATEGORY_COLORS[category]}14`, boxShadow: `inset 0 0 0 1px ${CATEGORY_COLORS[category]}55` }}
            >
              Filtered by: {CATEGORY_LABEL(category)}
              <button
                type="button"
                onClick={onClearCategory}
                className="no-print grid size-4 place-items-center rounded-full hover:bg-black/10"
                aria-label="Clear category filter"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
        </div>

        <div className="no-print ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
          <div role="group" aria-label="Ledger view" className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
            {(['detailed', 'summary'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => onView(v)}
                className={`rounded-md px-2.5 py-1 transition ${
                  view === v ? 'bg-white font-semibold text-indigo-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {v === 'detailed' ? 'Detailed' : 'Summary'}
              </button>
            ))}
          </div>
          {rows.length > 0 && (
            <div className="flex items-center gap-2.5">
              <span className="hidden max-w-64 text-xs leading-tight text-slate-500 xl:inline">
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
              <span className="text-xs text-slate-500 xl:hidden">Excel &amp; Sheets ready</span>
            </div>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">
          {category ? `No approved ${CATEGORY_LABEL(category)} transactions.` : 'No approved transactions.'}
        </p>
      ) : (
        <>
          {/* Interactive table (screen). On narrow phones it keeps a readable minimum width and scrolls sideways
              instead of squeezing the merchant column to nothing. */}
          <div className="ledger-scroll -mx-1 overflow-x-auto px-1">
          <table className="ledger-table ledger-screen w-full min-w-[34rem] table-fixed border-collapse text-sm">
            <LedgerCols summary={summary} />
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
                        onClick={() => onSort(c.key)}
                        // -my/py enlarges the tap target to ~28px without changing the header's layout
                        className={`group -my-1.5 inline-flex items-center gap-1 rounded py-1.5 uppercase tracking-wide hover:text-slate-900 ${
                          active ? 'text-slate-900' : 'text-slate-500'
                        }`}
                        title={`Sort by ${col(c)}`}
                      >
                        {col(c)}
                        <Icon aria-hidden className={`size-3 ${active ? 'text-indigo-600' : 'text-slate-300 group-hover:text-slate-400'}`} />
                      </button>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Row key={r.key} r={r} />
              ))}
            </tbody>
            <tfoot>
              <TotalRow total={total} label={category ? `Total ${CATEGORY_LABEL(category)}` : 'Total approved'} />
            </tfoot>
          </table>
          </div>

          {/* Two-column print layout, same rows and order */}
          <div className="ledger-print">
            {[rows.slice(0, half), rows.slice(half)].map((part, i) => (
              <table key={i} className="ledger-table w-full table-fixed border-collapse">
                <LedgerCols summary={summary} />
                <thead>
                  <tr className="border-b border-slate-200">
                    {COLUMNS.map((c) => (
                      <th key={c.key} scope="col" className={`font-medium uppercase text-slate-500 ${c.align === 'right' ? 'text-right' : 'text-left'}`}>
                        {col(c)}
                        {sort.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {part.map((r) => (
                    <Row key={r.key} r={r} />
                  ))}
                </tbody>
                {i === 1 && (
                  <tfoot>
                    <TotalRow total={total} label={category ? `Total ${CATEGORY_LABEL(category)}` : 'Total approved'} />
                  </tfoot>
                )}
              </table>
            ))}
          </div>
        </>
      )}

      <div className="no-print mt-3 flex items-center justify-end border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={onReset}
          disabled={!dirty}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ring-1 transition ${
            dirty
              ? 'bg-indigo-50 text-indigo-700 ring-indigo-200 hover:bg-indigo-100'
              : 'cursor-not-allowed bg-white text-slate-400 ring-slate-200'
          }`}
          title="Clear category filter, restore Date ↑ sort and Detailed view"
        >
          <RotateCcw className="size-3.5" />
          Reset Filters
        </button>
      </div>
    </section>
  )
}

function LedgerCols({ summary }: { summary: boolean }) {
  return (
    <colgroup>
      <col className={summary ? 'col-date w-[9.5rem]' : 'col-date w-[6.5rem]'} />
      <col />
      <col className="w-[34%]" />
      <col className="w-[6.5rem]" />
    </colgroup>
  )
}

// Cells hold only inline text. The category dot is an empty inline element and the
// "reviewed", "3x" and "(3 txns)" tags are CSS-generated from data attributes, so
// drag-selecting rows pastes cleanly into spreadsheets.
function Row({ r }: { r: LedgerRow }) {
  const multi = r.count > 1
  return (
    <tr className="ledger-row border-b border-slate-100 hover:bg-slate-50">
      <td className={`py-2 pr-3 tabular-nums whitespace-nowrap text-slate-500 ${multi ? 'txn-range' : ''}`} data-count={multi ? r.count : undefined}>
        {r.date}
      </td>
      <td
        className={`truncate py-2 pr-3 font-medium text-slate-800 ${multi ? 'txn-count' : ''} ${r.reviewed ? 'reviewed' : ''}`}
        data-count={multi ? r.count : undefined}
        title={r.reviewNote ? `${r.merchant} (${r.reviewNote})` : r.merchant}
      >
        {r.merchant}
      </td>
      <td className="truncate py-2 pr-3 text-slate-600">
        <span className="cat-dot" style={{ background: CATEGORY_COLORS[r.category] }} />
        {CATEGORY_LABEL(r.category)}
      </td>
      <td className="py-2 text-right tabular-nums whitespace-nowrap text-slate-900">{money(r.amount)}</td>
    </tr>
  )
}

function TotalRow({ total, label }: { total: number; label: string }) {
  return (
    <tr className="ledger-total border-t border-slate-200 font-semibold text-slate-900">
      <td className="pt-2" />
      <td className="pt-2" colSpan={2}>
        {label}
      </td>
      <td className="pt-2 text-right tabular-nums whitespace-nowrap">{money(total)}</td>
    </tr>
  )
}
