import { AlertTriangle, ArrowRight, Ban } from 'lucide-react'
import { useMemo, useState } from 'react'
import { money, shortDate } from '../lib/format'
import { REVIEW_OPTIONS, type ReviewChoice, type Transaction } from '../types'

interface Props {
  items: Transaction[]
  onConfirm: (choices: Record<string, ReviewChoice>) => void
  onCancel: () => void
}

const initialChoice = (t: Transaction): ReviewChoice | '' =>
  t.category === 'Uncategorized' ? '' : t.category === 'Other' ? 'Other' : t.category

export function ReviewGate({ items, onConfirm, onCancel }: Props) {
  const [choices, setChoices] = useState<Record<string, ReviewChoice | ''>>(() =>
    Object.fromEntries(items.map((t) => [t.id, initialChoice(t)])),
  )

  const remaining = useMemo(() => items.filter((t) => !choices[t.id]).length, [items, choices])
  const excluded = useMemo(() => items.filter((t) => choices[t.id] === 'Exclude').length, [items, choices])

  return (
    <div className="mx-auto max-w-3xl py-8 sm:py-12">
      <div className="mb-6 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
          <AlertTriangle className="size-5" />
        </span>
        <div>
          <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">Action Required: Categorize Unrecognized Transactions</h1>
          <p className="mt-1 text-sm text-slate-600">
            {items.length} transaction{items.length === 1 ? '' : 's'} couldn&apos;t be categorized with confidence. Choose a category for each, or
            exclude it from this report. The dashboard is built after you confirm.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <ul className="divide-y divide-slate-100">
          {items.map((t) => {
            const value = choices[t.id]
            return (
              <li key={t.id} className={`grid grid-cols-1 items-center gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] ${value === 'Exclude' ? 'bg-slate-50' : ''}`}>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-3">
                    <span className={`truncate font-medium ${value === 'Exclude' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{t.merchant}</span>
                    <span className="ml-auto shrink-0 font-semibold tabular-nums text-slate-900 sm:ml-0">{money(t.amount)}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span>{shortDate(t.date)}</span>
                    <span>
                      AI guess: <span className="font-medium text-slate-700">{t.category}</span>
                    </span>
                    <span>Confidence {Math.round(t.confidence_score * 100)}%</span>
                    {t.is_suspicious && <span className="font-medium text-red-600">Flagged: {t.suspicious_reason}</span>}
                  </div>
                </div>
                <label className="sr-only" htmlFor={`cat-${t.id}`}>
                  Category for {t.merchant}
                </label>
                <select
                  id={`cat-${t.id}`}
                  value={value}
                  onChange={(e) => setChoices((c) => ({ ...c, [t.id]: e.target.value as ReviewChoice }))}
                  className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500/20 sm:w-52 ${
                    value ? 'border-slate-300 bg-white text-slate-900' : 'border-amber-400 bg-amber-50 text-slate-500'
                  }`}
                >
                  <option value="" disabled>
                    Select a category…
                  </option>
                  {REVIEW_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <button onClick={onCancel} className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100">
          Start over
        </button>
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <span className="text-center text-xs text-slate-500">
            {remaining > 0 ? (
              `${remaining} left to categorize`
            ) : excluded > 0 ? (
              <span className="inline-flex items-center gap-1">
                <Ban className="size-3.5" /> {excluded} will be excluded
              </span>
            ) : (
              'All set'
            )}
          </span>
          <button
            disabled={remaining > 0}
            onClick={() => onConfirm(choices as Record<string, ReviewChoice>)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Confirm & Build Dashboard
            <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
