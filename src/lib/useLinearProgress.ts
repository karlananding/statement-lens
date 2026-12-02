import { useCallback, useEffect, useRef, useState } from 'react'
import type { ProgressState } from '../components/ProgressRing'

export const TICK_MS = 200 // 5 ticks per second
const LINEAR_END = 95
const CREEP_END = 99
const CREEP_STEP = 0.1
export const FINISH_MS = 350
const PROVISIONAL_SECONDS = 12 // until the real estimate arrives after text extraction

export function labelFor(percent: number) {
  if (percent >= 100) return 'Complete'
  if (percent >= 75) return 'Verifying totals & running fraud checks...'
  if (percent >= 15) return 'Extracting & categorizing transactions...'
  return 'Reading statement structure...'
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Linear 1/N progress: with N = estimatedSeconds × 5 ticks, every 200ms tick
 * adds 95/N percent, so the ring fills 0 → 95% at a constant speed. Past 95%
 * it creeps +0.1% per tick up to 99% until finish() animates to 100%.
 *
 * The tick count is derived from elapsed wall-clock time, so the pace stays
 * correct even if the browser throttles timers in a background tab.
 */
export function useLinearProgress() {
  const [state, setState] = useState<ProgressState>({ percent: 0, label: labelFor(0) })
  const timer = useRef<number | undefined>(undefined)
  const startedAt = useRef(0)
  const estimate = useRef(PROVISIONAL_SECONDS)
  const creepFrom = useRef<number | null>(null)

  const stop = useCallback(() => {
    window.clearInterval(timer.current)
    timer.current = undefined
  }, [])

  useEffect(() => stop, [stop])

  const tick = useCallback(() => {
    const ticks = Math.floor((performance.now() - startedAt.current) / TICK_MS)
    const n = estimate.current * (1000 / TICK_MS)
    const linear = Math.min(LINEAR_END, ticks * (LINEAR_END / n))
    let percent = linear
    if (linear >= LINEAR_END) {
      creepFrom.current ??= ticks
      percent = Math.min(CREEP_END, LINEAR_END + (ticks - creepFrom.current) * CREEP_STEP)
    }
    // Never move backwards (e.g. when the provisional estimate is replaced).
    setState((s) => {
      const next = Math.max(s.percent, percent)
      return { ...s, percent: next, label: labelFor(next) }
    })
  }, [])

  const start = useCallback(() => {
    stop()
    startedAt.current = performance.now()
    estimate.current = PROVISIONAL_SECONDS
    creepFrom.current = null
    setState({ percent: 0, label: labelFor(0) })
    timer.current = window.setInterval(tick, TICK_MS)
  }, [stop, tick])

  const setEstimate = useCallback((seconds: number) => {
    estimate.current = Math.max(1, seconds)
  }, [])

  const setDetail = useCallback((detail: string | undefined) => setState((s) => ({ ...s, detail })), [])

  /** Animates from the current value to 100% over 350ms; resolves once it's shown. */
  const finish = useCallback(async () => {
    stop()
    setState((s) => ({ ...s, percent: 100, label: labelFor(100) }))
    await sleep(FINISH_MS + 150) // tween, plus a beat so "Complete" registers
  }, [stop])

  return { state, start, setEstimate, setDetail, finish, stop }
}
