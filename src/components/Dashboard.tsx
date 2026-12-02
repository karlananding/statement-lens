import { CalendarDays, CheckCircle2, RotateCcw, ShieldAlert, Wallet } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { CATEGORY_COLORS, CATEGORY_LABEL, money, REASON_STYLES, shortDate } from '../lib/format'
import { buildLedgerRows, DEFAULT_SORT, type LedgerSort, type LedgerView, type SortKey } from '../lib/ledger'
import { isApproved, type Category, type Statement, type Transaction } from '../types'
import { DonutChart, type Slice } from './DonutChart'
import { Ledger } from './Ledger'

interface Props {
  statement: Statement
  onToggleAck: (id: string) => void
}

const byDate = (a: Transaction, b: Transaction) => a.date.localeCompare(b.date) || a.merchant.localeCompare(b.merchant)

/**
 * Height model of the print layout (CSS px at 96dpi, measured in Chromium print
 * emulation at the 7.8in printable width) used to pick a zoom factor that keeps
 * everything on one Letter page regardless of row count.
 */
function printZoom(ledgerRows: number, suspiciousRows: number) {
  // suspiciousRows = rows actually printed (acknowledged ones are hidden on paper)
  const PAGE = 10.3 * 96 - 30 // 11in minus 2 x 0.35in margins, minus safety buffer
  const title = 53
  const kpis = 84
  const mainGrid = Math.max(248, 70 + suspiciousRows * 40)
  const ledger = 78 + Math.ceil(ledgerRows / 2) * 15.5 // two newspaper columns
  const footer = 17
  const spacing = 80
  const estimate = title + kpis + mainGrid + ledger + footer + spacing
  return Math.max(0.3, Math.min(1, PAGE / estimate))
}

export function Dashboard({ statement, onToggleAck }: Props) {
  const txns = statement.transactions
  const [generatedOn] = useState(() => new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }))

  const { approved, suspicious, pending, approvedTotal, pendingTotal, slices } = useMemo(() => {
    const approved = txns.filter(isApproved).sort(byDate)
    const suspicious = txns.filter((t) => t.is_suspicious).sort(byDate)
    const pending = suspicious.filter((t) => !t.acknowledged)
    const approvedTotal = approved.reduce((s, t) => s + t.amount, 0)
    const pendingTotal = pending.reduce((s, t) => s + t.amount, 0)

    const sums = new Map<Category, number>()
    for (const t of approved) sums.set(t.category, (sums.get(t.category) ?? 0) + t.amount)
    const slices: Slice[] = [...sums.entries()]
      .map(([category, amount]) => ({ category, amount, share: approvedTotal ? amount / approvedTotal : 0 }))
      .sort((a, b) => b.amount - a.amount)

    return { approved, suspicious, pending, approvedTotal, pendingTotal, slices }
  }, [txns])

  // Ledger controls: donut category filter, Detailed/Summary view and column sort.
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null)
  const [view, setView] = useState<LedgerView>('detailed')
  const [sort, setSort] = useState<LedgerSort>(DEFAULT_SORT)

  // A category can disappear (e.g. un-acknowledging its only charge); drop a stale filter.
  const category = selectedCategory && slices.some((s) => s.category === selectedCategory) ? selectedCategory : null
  const ledgerRows = useMemo(() => buildLedgerRows(approved, category, view, sort), [approved, category, view, sort])
  const dirty = category !== null || view !== 'detailed' || sort.key !== DEFAULT_SORT.key || sort.dir !== DEFAULT_SORT.dir

  const toggleCategory = useCallback((c: Category) => setSelectedCategory((cur) => (cur === c ? null : c)), [])
  const toggleSort = useCallback(
    (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' })),
    [],
  )
  const resetLedger = useCallback(() => {
    setSelectedCategory(null)
    setView('detailed')
    setSort(DEFAULT_SORT)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--print-zoom', String(printZoom(ledgerRows.length, Math.max(1, pending.length))))
    return () => {
      root.style.removeProperty('--print-zoom')
    }
  }, [ledgerRows.length, pending.length])

  const maxShare = slices[0]?.share ?? 0

  return (
    <div className="print-root space-y-5 py-6">
      {/* Print-only title (the interactive header is hidden on paper) */}
      <div className="print-title hidden items-end justify-between border-b border-slate-300 pb-2">
        <div>
          <div className="text-lg font-semibold text-slate-900">Statement Lens</div>
          <div className="text-xs text-slate-600">
            Credit card statement summary{statement.fileName ? ` · ${statement.fileName}` : statement.source === 'sample' ? ' · Sample statement' : ''}
          </div>
        </div>
        <div className="text-right text-xs text-slate-600">
          <div>Closing date {statement.statement_date}</div>
          <div>{statement.billing_period}</div>
        </div>
      </div>

      {/* KPI row */}
      <section className="kpis grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kpi
          icon={<CalendarDays className="size-4" />}
          tone="slate"
          label="Statement Date"
          value={statement.statement_date || '—'}
          sub={statement.billing_period || 'Billing period unavailable'}
        />
        <Kpi
          icon={<Wallet className="size-4" />}
          tone="indigo"
          label="Total Approved Spend"
          value={money(approvedTotal)}
          sub={`${approved.length} transaction${approved.length === 1 ? '' : 's'}${
            statement.excludedCount ? ` · ${statement.excludedCount} excluded` : ''
          }`}
        />
        <Kpi
          icon={<ShieldAlert className="size-4" />}
          tone={pending.length ? 'red' : 'emerald'}
          label="Pending Suspicious Review"
          value={money(pendingTotal)}
          sub={pending.length ? `${pending.length} of ${suspicious.length} flagged awaiting review` : suspicious.length ? 'All flagged charges reviewed' : 'Nothing flagged'}
        />
      </section>

      {/* Main grid */}
      <section className="main-grid grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="card lg:col-span-3">
          <div className="card-title mb-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">Spending by Category</h2>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Unreviewed suspicious charges are excluded</span>
                {category && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(null)}
                    title="Clear the category filter"
                    className="no-print inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
                  >
                    <RotateCcw className="size-3" aria-hidden />
                    Reset
                  </button>
                )}
              </div>
            </div>
            {slices.length > 0 && (
              <p className="no-print mt-0.5 text-xs text-slate-500">
                {category ? (
                  <>
                    Showing only <span className="font-medium text-slate-700">{CATEGORY_LABEL(category)}</span> below · click it again or
                    Reset to show all
                  </>
                ) : (
                  'Click any slice or category to filter transactions'
                )}
              </p>
            )}
          </div>
          {slices.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No approved spending yet.</p>
          ) : (
            <div className="breakdown flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <DonutChart slices={slices} total={approvedTotal} selected={category} onSelect={toggleCategory} />
              <ol className="w-full flex-1 space-y-1">
                {slices.map((s) => {
                  const isActive = category === s.category
                  return (
                  <li key={s.category} className="cat-row">
                    <button
                      type="button"
                      onClick={() => toggleCategory(s.category)}
                      aria-pressed={isActive}
                      title={isActive ? 'Clear category filter' : `Show only ${CATEGORY_LABEL(s.category)} transactions`}
                      className={`cat-btn -mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-1 text-left transition ${
                        isActive ? 'bg-slate-100 ring-1 ring-slate-200' : 'hover:bg-slate-50'
                      } ${category && !isActive ? 'opacity-45' : ''}`}
                    >
                    <div className="flex items-center gap-2 text-sm">
                      <span className="size-2.5 shrink-0 rounded-sm" style={{ background: CATEGORY_COLORS[s.category] }} />
                      <span className="font-medium text-slate-800">{CATEGORY_LABEL(s.category)}</span>
                      <span className="ml-auto tabular-nums text-slate-900">{money(s.amount)}</span>
                      <span className="w-12 text-right tabular-nums text-slate-500">{(s.share * 100).toFixed(1)}%</span>
                    </div>
                    <div className="cat-bar mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-[width] duration-500 ease-out"
                        style={{ width: `${maxShare ? (s.share / maxShare) * 100 : 0}%`, background: CATEGORY_COLORS[s.category] }}
                      />
                    </div>
                    </button>
                  </li>
                  )
                })}
              </ol>
            </div>
          )}
        </div>

        <div className="card lg:col-span-2">
          <CardTitle
            title="Suspicious Transactions"
            hint={suspicious.length ? `${suspicious.length - pending.length}/${suspicious.length} acknowledged` : undefined}
          />
          {suspicious.length === 0 ? (
            <div className="flex flex-col items-center py-10 text-center text-sm text-slate-500">
              <CheckCircle2 className="mb-2 size-8 text-emerald-500" />
              No suspicious activity detected.
            </div>
          ) : (
            <ul className="susp-list -mx-1 divide-y divide-slate-100">
              {suspicious.map((t) => (
                <li key={t.id} className={`susp-row flex items-center gap-3 px-1 py-2.5 ${t.acknowledged ? 'ack-print-hide' : ''}`}>
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={t.acknowledged}
                      onChange={() => onToggleAck(t.id)}
                      className="size-4 shrink-0 cursor-pointer accent-indigo-600"
                      aria-label={`Acknowledge ${t.merchant} ${money(t.amount)} as okay`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className={`truncate text-sm font-medium ${t.acknowledged ? 'text-slate-500' : 'text-slate-900'}`}>{t.merchant}</span>
                        <span className="ml-auto shrink-0 text-sm font-semibold tabular-nums text-slate-900">{money(t.amount)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                        <span className="tabular-nums">{shortDate(t.date)}</span>
                        <span className={`rounded-full px-2 py-px text-[11px] font-medium ring-1 ring-inset ${REASON_STYLES[t.suspicious_reason]}`}>
                          {t.suspicious_reason}
                        </span>
                        <span className={`ml-auto text-[11px] font-medium ${t.acknowledged ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {t.acknowledged ? 'Okay ✓' : 'Acknowledge (Okay)'}
                        </span>
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {suspicious.length > 0 && pending.length === 0 && (
            <div className="print-all-reviewed hidden items-center gap-1.5 py-2 text-emerald-700">
              <CheckCircle2 className="size-3.5" />
              All flagged items reviewed &amp; approved
            </div>
          )}
        </div>
      </section>

      <Ledger
        rows={ledgerRows}
        view={view}
        sort={sort}
        category={category}
        dirty={dirty}
        onSort={toggleSort}
        onView={setView}
        onClearCategory={() => setSelectedCategory(null)}
        onReset={resetLedger}
      />

      <footer className="print-footer hidden border-t border-slate-300 pt-1.5 text-center text-[10px] text-slate-500">
        Statement Lens Archive • Generated on{' '}
        {generatedOn}
        {' • © 2026 Gunu Kim (gunukim.com) · Statement Lens™'}
        {pending.length > 0 && ` • ${pending.length} suspicious charge${pending.length === 1 ? '' : 's'} (${money(pendingTotal)}) pending review, excluded from totals`}
      </footer>
    </div>
  )
}

const TONES = {
  slate: 'bg-slate-100 text-slate-600',
  indigo: 'bg-indigo-50 text-indigo-600',
  red: 'bg-red-50 text-red-600',
  emerald: 'bg-emerald-50 text-emerald-600',
} as const

function Kpi({ icon, tone, label, value, sub }: { icon: ReactNode; tone: keyof typeof TONES; label: string; value: string; sub: string }) {
  return (
    <div className="card kpi">
      <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
        <span className={`kpi-icon grid size-7 place-items-center rounded-lg ${TONES[tone]}`}>{icon}</span>
        {label}
      </div>
      <div className="kpi-value mt-3 text-2xl font-semibold tracking-tight tabular-nums text-slate-900">{value}</div>
      <div className="kpi-sub mt-1 truncate text-xs text-slate-500">{sub}</div>
    </div>
  )
}

function CardTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="card-title mb-4 flex items-baseline justify-between gap-3">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
    </div>
  )
}
