import { CATEGORY_COLORS, CATEGORY_LABEL, money } from '../lib/format'
import type { Category } from '../types'

export interface Slice {
  category: Category
  amount: number
  share: number
}

const SIZE = 180
const STROKE = 26
const R = (SIZE - STROKE) / 2
const C = 2 * Math.PI * R
const GAP = 2 // px gap between segments

export function DonutChart({ slices, total }: { slices: Slice[]; total: number }) {
  const offsets = slices.reduce<number[]>((acc, _s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + slices[i - 1].share * C], [])
  const label = slices.map((s) => `${CATEGORY_LABEL(s.category)} ${money(s.amount)}`).join(', ')

  return (
    <div className="donut relative shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width="100%" height="100%" role="img" aria-label={`Spend by category: ${label || 'no spend'}`}>
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="#EEF0F4" strokeWidth={STROKE} />
        <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
          {slices.map((s, i) => {
            const len = s.share * C
            const visible = slices.length > 1 ? Math.max(len - GAP, 0.5) : len
            return (
              <circle
                key={s.category}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                fill="none"
                stroke={CATEGORY_COLORS[s.category]}
                strokeWidth={STROKE}
                strokeDasharray={`${visible} ${C - visible}`}
                strokeDashoffset={-offsets[i]}
                className="transition-[stroke-dasharray,stroke-dashoffset] duration-500 ease-out"
              >
                <title>{`${CATEGORY_LABEL(s.category)}: ${money(s.amount)} (${(s.share * 100).toFixed(1)}%)`}</title>
              </circle>
            )
          })}
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Approved</span>
        <span className="text-lg font-semibold tabular-nums text-slate-900">{money(total)}</span>
      </div>
    </div>
  )
}
