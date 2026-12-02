import { CATEGORY_COLORS, CATEGORY_LABEL, money } from '../lib/format'
import type { Category } from '../types'

export interface Slice {
  category: Category
  amount: number
  share: number
}

const SIZE = 250
const STROKE = 40
const PAD = 14 // room for the selected slice to pop out
const R = (SIZE - STROKE) / 2
const C = 2 * Math.PI * R
const GAP = 2 // px gap between segments
const POP = 9 // radial pop-out distance for the selected slice
const CENTER = SIZE / 2

interface Props {
  slices: Slice[]
  total: number
  selected: Category | null
  onSelect: (category: Category) => void
}

export function DonutChart({ slices, total, selected, onSelect }: Props) {
  const offsets = slices.reduce<number[]>((acc, _s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + slices[i - 1].share * C], [])
  const label = slices.map((s) => `${CATEGORY_LABEL(s.category)} ${money(s.amount)}`).join(', ')
  const active = slices.find((s) => s.category === selected)

  return (
    <div className="donut relative shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg
        viewBox={`${-PAD} ${-PAD} ${SIZE + PAD * 2} ${SIZE + PAD * 2}`}
        width="100%"
        height="100%"
        role="img"
        aria-label={`Spend by category: ${label || 'no spend'}`}
        className="overflow-visible"
      >
        <circle cx={CENTER} cy={CENTER} r={R} fill="none" stroke="#EEF0F4" strokeWidth={STROKE} />
        {/* Rotate so the first slice starts at 12 o'clock. Slice math below is in this rotated frame. */}
        <g transform={`rotate(-90 ${CENTER} ${CENTER})`}>
          {slices.map((s, i) => {
            const len = s.share * C
            const visible = slices.length > 1 ? Math.max(len - GAP, 0.5) : len
            const isActive = s.category === selected
            // Direction from the center through the middle of this arc.
            const mid = ((offsets[i] + len / 2) / C) * 2 * Math.PI
            const transform = isActive
              ? `translate(${(Math.cos(mid) * POP).toFixed(2)}px, ${(Math.sin(mid) * POP).toFixed(2)}px) scale(1.05)`
              : 'translate(0px, 0px) scale(1)'
            return (
              <circle
                key={s.category}
                cx={CENTER}
                cy={CENTER}
                r={R}
                fill="none"
                stroke={CATEGORY_COLORS[s.category]}
                strokeWidth={STROKE}
                strokeDasharray={`${visible} ${C - visible}`}
                strokeDashoffset={-offsets[i]}
                onClick={() => onSelect(s.category)}
                className="donut-slice cursor-pointer"
                style={{
                  transform,
                  // fill-box centers the scale on the ring's own center, independent of the viewBox padding
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  opacity: selected && !isActive ? 0.35 : 1,
                  transition:
                    'transform 250ms ease-out, opacity 250ms ease-out, stroke-dasharray 500ms ease-out, stroke-dashoffset 500ms ease-out',
                }}
              >
                <title>{`${CATEGORY_LABEL(s.category)}: ${money(s.amount)} (${(s.share * 100).toFixed(1)}%) — click to filter`}</title>
              </circle>
            )
          })}
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{active ? CATEGORY_LABEL(active.category) : 'Approved'}</span>
        <span className="text-xl font-semibold tabular-nums text-slate-900">{money(active ? active.amount : total)}</span>
        {active && <span className="text-xs tabular-nums text-slate-500">{(active.share * 100).toFixed(1)}% of total</span>}
      </div>
    </div>
  )
}
