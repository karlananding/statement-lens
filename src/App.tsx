import { KeyRound, Printer, ScanSearch, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiKeyModal } from './components/ApiKeyModal'
import { Dashboard } from './components/Dashboard'
import { ReviewGate } from './components/ReviewGate'
import type { ProgressState } from './components/ProgressRing'
import { UploadStage } from './components/UploadStage'
import { analyzeStatement, resolveApiKey, type ProgressUpdate } from './lib/gemini'
import { normalizeStatement } from './lib/rules'
import { SAMPLE_STATEMENT } from './lib/sample'
import { needsReview, type ReviewChoice, type Statement } from './types'

type Stage = 'upload' | 'review' | 'dashboard'

// Round progress bar stages
const LABEL_READING = 'Reading statement pages & table layout...'
const LABEL_ANALYZING = 'Analyzing transactions & categories with Gemini 3.8 Flash...'
const LABEL_FINISHING = 'Running fraud checks & building dashboard...'
const READ_END = 20
const WAIT_END = 90
// Asymptotic ease: each tick closes ~1% of the gap to 90%, so the ring reaches
// ~80% around 30s and ~89% near the 120s timeout without ever stalling or arriving.
const EASE_TICK_MS = 200
const EASE_RATE = 0.0105
const TWEEN_MS = 320 // ProgressRing count-up duration
const HOLD_AT_100_MS = 300
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function App() {
  const [stage, setStage] = useState<Stage>('upload')
  const [statement, setStatement] = useState<Statement | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<ProgressState>({ percent: 0, label: LABEL_READING })
  const easeTimer = useRef<number | undefined>(undefined)
  const stopEase = () => {
    window.clearInterval(easeTimer.current)
    easeTimer.current = undefined
  }
  useEffect(() => stopEase, [])
  const [error, setError] = useState<string | null>(null)
  const [keyOpen, setKeyOpen] = useState(false)
  const [hasKey, setHasKey] = useState(() => Boolean(resolveApiKey()))

  const closeKey = useCallback(() => setKeyOpen(false), [])

  const ingest = (s: Statement) => {
    if (s.transactions.length === 0) {
      setError('No purchases were found on this statement. Make sure it is a credit card statement with new charges.')
      setStage('upload')
      return
    }
    setStatement(s)
    setStage(s.transactions.some(needsReview) ? 'review' : 'dashboard')
  }

  const handleFile = async (file: File) => {
    const key = resolveApiKey()
    if (!key) {
      setError('Add a Gemini API key to analyze your own statements, or try the sample.')
      setKeyOpen(true)
      return
    }
    setError(null)
    setBusy(true)
    setProgress({ percent: 0, label: LABEL_READING })

    const onProgress = (u: ProgressUpdate) => {
      if (u.stage === 'reading') {
        // 0% -> 20%: real progress, one step per parsed page.
        setProgress({ percent: READ_END * Math.min(1, u.fraction), label: LABEL_READING, detail: u.detail })
        return
      }
      // 20% -> 90%: ease toward 90% while waiting, so long statements never look frozen.
      setProgress((p) => ({ percent: Math.max(p.percent, READ_END), label: LABEL_ANALYZING, detail: u.detail }))
      if (easeTimer.current === undefined) {
        easeTimer.current = window.setInterval(() => {
          setProgress((p) => ({ ...p, percent: p.percent + (WAIT_END - p.percent) * EASE_RATE }))
        }, EASE_TICK_MS)
      }
    }

    try {
      const raw = await analyzeStatement(file, key, onProgress)
      stopEase()
      // 90% -> 100%: rule checks, then hold at 100% briefly before switching screens.
      setProgress({ percent: WAIT_END, label: LABEL_FINISHING })
      const result = normalizeStatement(raw, 'upload', file.name)
      await sleep(TWEEN_MS)
      setProgress({ percent: 100, label: LABEL_FINISHING })
      await sleep(TWEEN_MS + HOLD_AT_100_MS)
      ingest(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      stopEase()
      setBusy(false)
    }
  }

  const loadSample = () => {
    setError(null)
    ingest(normalizeStatement(structuredClone(SAMPLE_STATEMENT), 'sample'))
  }

  const applyReview = (choices: Record<string, ReviewChoice>) => {
    if (!statement) return
    let excluded = 0
    const transactions = statement.transactions.flatMap((t) => {
      const choice = choices[t.id]
      if (!choice) return [t]
      if (choice === 'Exclude') {
        excluded += 1
        return []
      }
      return [{ ...t, category: choice, needs_user_review: false }]
    })
    setStatement({ ...statement, transactions, excludedCount: statement.excludedCount + excluded })
    setStage('dashboard')
  }

  const toggleAck = (id: string) =>
    setStatement((s) =>
      s && { ...s, transactions: s.transactions.map((t) => (t.id === id ? { ...t, acknowledged: !t.acknowledged } : t)) },
    )

  const reset = () => {
    if (busy) return
    setStatement(null)
    setError(null)
    setStage('upload')
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="app-header no-print sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <button onClick={reset} className="flex items-center gap-2" aria-label="Statement Lens home">
            <span className="grid size-8 place-items-center rounded-lg bg-indigo-600 text-white">
              <ScanSearch className="size-4.5" />
            </span>
            <span className="text-base font-semibold tracking-tight">Statement Lens</span>
          </button>

          {stage === 'dashboard' && statement && (
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700 ring-1 ring-indigo-100 ring-inset">
                {statement.statement_date}
              </span>
              <span className="hidden text-slate-500 md:inline">{statement.billing_period}</span>
              {statement.source === 'sample' && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">Sample</span>
              )}
            </div>
          )}

          <div className="ml-auto flex items-center gap-2">
            {stage !== 'upload' && (
              <button
                onClick={reset}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
              >
                <Upload className="size-4" />
                <span className="hidden sm:inline">Upload New Statement</span>
              </button>
            )}
            <button
              onClick={() => setKeyOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              <KeyRound className="size-4" />
              <span className="hidden sm:inline">API Key</span>
              <span
                className={`size-1.5 rounded-full ${hasKey ? 'bg-emerald-500' : 'bg-amber-400'}`}
                title={hasKey ? 'Key configured' : 'No key configured'}
              />
            </button>
            {stage === 'dashboard' && (
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                <Printer className="size-4" />
                Print / Save 1-Page PDF
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {stage === 'upload' && (
          <UploadStage
            busy={busy}
            progress={progress}
            error={error}
            hasKey={hasKey}
            onFile={handleFile}
            onSample={loadSample}
            onOpenKey={() => setKeyOpen(true)}
            onError={setError}
          />
        )}
        {stage === 'review' && statement && (
          <ReviewGate items={statement.transactions.filter(needsReview)} onConfirm={applyReview} onCancel={reset} />
        )}
        {stage === 'dashboard' && statement && <Dashboard statement={statement} onToggleAck={toggleAck} />}
      </main>

      {keyOpen && <ApiKeyModal onClose={closeKey} onSaved={() => setHasKey(Boolean(resolveApiKey()))} />}
    </div>
  )
}
