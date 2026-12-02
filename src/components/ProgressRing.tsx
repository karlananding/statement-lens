import { useEffect, useRef, useState } from 'react'

export interface ProgressState {
  percent: number
  label: string
  detail?: string
}

const SIZE = 132
const STROKE = 10
const R = (SIZE - STROKE) / 2
const C = 2 * Math.PI * R

/** Eases the displayed number toward the target so jumps (e.g. 90 → 100) count up smoothly. */
function useTweened(target: number, duration = 300) {
  const [value, setValue] = useState(target)
  const fromRef = useRef(target)
  const valueRef = useRef(target)

  useEffect(() => {
    fromRef.current = valueRef.current
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const next = fromRef.current + (target - fromRef.current) * eased
      valueRef.current = next
      setValue(next)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return value
}

export function ProgressRing({ percent, label, detail }: ProgressState) {
  const clamped = Math.max(0, Math.min(100, percent))
  const shown = useTweened(clamped)
  const done = clamped >= 100

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative"
        style={{ width: SIZE, height: SIZE }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped)}
        aria-valuetext={`${Math.round(clamped)}% · ${label}`}
      >
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} className="-rotate-90">
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="#E7E9F3" strokeWidth={STROKE} />
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke={done ? '#10B981' : 'url(#ring-gradient)'}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - shown / 100)}
            style={{ transition: 'stroke 300ms ease-out' }}
          />
          <defs>
            <linearGradient id="ring-gradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tabular-nums tracking-tight text-slate-900">
            {Math.round(shown)}
            <span className="text-lg text-slate-400">%</span>
          </span>
        </div>
      </div>
      <p className="mt-5 text-center font-medium text-slate-800" aria-live="polite">
        {label}
      </p>
      <p className="mt-1 min-h-5 text-center text-sm text-slate-500">{detail ?? ''}</p>
    </div>
  )
}
