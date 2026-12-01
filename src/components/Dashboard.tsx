import { CalendarDays, CheckCircle2, ShieldAlert, Wallet } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { CATEGORY_COLORS, CATEGORY_LABEL, money, REASON_STYLES, shortDate } from '../lib/format'
import { isApproved, type Category, type Statement, type Transaction } from '../types'
import { DonutChart, type Slice } from './DonutChart'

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

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--print-zoom', String(printZoom(approved.length, suspicious.length)))
    return () => {
      root.style.removeProperty('--print-zoom')
    }
  }, [approved.length, suspicious.length])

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
          <CardTitle title="Spending by Category" hint="Unreviewed suspicious charges are excluded" />
          {slices.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No approved spending yet.</p>
          ) : (
            <div className="breakdown flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <DonutChart slices={slices} total={approvedTotal} />
              <ol className="w-full flex-1 space-y-2.5">
                {slices.map((s) => (
                  <li key={s.category} className="cat-row">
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
                  </li>
                ))}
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
                <li key={t.id} className="susp-row flex items-center gap-3 px-1 py-2.5">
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
        </div>
      </section>

      {/* Ledger */}
      <section className="card ledger">
        <CardTitle title="Approved Transactions" hint={`${approved.length} · chronological`} />
        {approved.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No approved transactions.</p>
        ) : (
          <div role="table" aria-label="Approved transactions" className="text-sm">
            <div className="ledger-heads">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  role={i === 0 ? 'row' : undefined}
                  aria-hidden={i === 1 || undefined}
                  className={`ledger-grid ledger-head border-b border-slate-200 pb-2 text-xs font-medium uppercase tracking-wide text-slate-500 ${i === 1 ? 'print-only-head' : ''}`}
                >
                  <span role="columnheader">Date</span>
                  <span role="columnheader">Merchant</span>
                  <span role="columnheader">Category</span>
                  <span role="columnheader" className="text-right">
                    Amount
                  </span>
                </div>
              ))}
            </div>
            <div className="ledger-body">
              {approved.map((t) => (
                <div key={t.id} role="row" className="ledger-grid ledger-row border-b border-slate-100 py-2 last:border-0 hover:bg-slate-50">
                  <span role="cell" className="tabular-nums text-slate-500">
                    {shortDate(t.date)}
                  </span>
                  <span role="cell" className="truncate font-medium text-slate-800">
                    {t.merchant}
                    {t.is_suspicious && (
                      <span className="ml-1.5 text-[10px] font-medium text-amber-700" title={`Acknowledged: ${t.suspicious_reason}`}>
                        ✓ reviewed
                      </span>
                    )}
                  </span>
                  <span role="cell" className="flex items-center gap-1.5 truncate text-slate-600">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: CATEGORY_COLORS[t.category] }} />
                    {CATEGORY_LABEL(t.category)}
                  </span>
                  <span role="cell" className="text-right tabular-nums text-slate-900">
                    {money(t.amount)}
                  </span>
                </div>
              ))}
            </div>
            <div className="ledger-grid ledger-total mt-1 border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
              <span />
              <span>Total approved</span>
              <span />
              <span className="text-right tabular-nums">{money(approvedTotal)}</span>
            </div>
          </div>
        )}
      </section>

      <footer className="print-footer hidden border-t border-slate-300 pt-1.5 text-center text-[10px] text-slate-500">
        Statement Lens Archive • Generated on{' '}
        {generatedOn}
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
