import { ArrowLeft, Eraser, HelpCircle, KeyRound, Printer, ScanSearch, Upload } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ApiKeyModal } from './components/ApiKeyModal'
import { Dashboard } from './components/Dashboard'
import { HowItWorksModal, TermsModal } from './components/InfoModals'
import { ReviewGate } from './components/ReviewGate'
import { SiteFooter } from './components/SiteFooter'
import { UploadStage } from './components/UploadStage'
import { analyzeStatement, clearStoredApiKey, getStoredApiKey, resolveApiKey, type ProgressUpdate } from './lib/gemini'
import { CapacityError } from './lib/errors'
import { normalizeStatement } from './lib/rules'
import { SAMPLE_STATEMENT } from './lib/sample'
import { useLinearProgress } from './lib/useLinearProgress'
import { needsReview, type ReviewChoice, type Statement } from './types'

type Stage = 'upload' | 'review' | 'dashboard'

export default function App() {
  const [stage, setStage] = useState<Stage>('upload')
  const [statement, setStatement] = useState<Statement | null>(null)
  const [busy, setBusy] = useState(false)
  const progress = useLinearProgress()
  const [error, setError] = useState<string | null>(null)
  // Oversized statements get a friendly portfolio-scope banner instead of a raw error.
  const [capacityIssue, setCapacityIssue] = useState<CapacityError | null>(null)
  const [keyOpen, setKeyOpen] = useState(false)
  const [hasKey, setHasKey] = useState(() => Boolean(resolveApiKey()))
  const [hasSessionKey, setHasSessionKey] = useState(() => Boolean(getStoredApiKey()))
  const refreshKeyState = () => {
    setHasKey(Boolean(resolveApiKey()))
    setHasSessionKey(Boolean(getStoredApiKey()))
  }

  const [infoModal, setInfoModal] = useState<'how' | 'terms' | null>(null)
  const closeInfo = useCallback(() => setInfoModal(null), [])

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
    setCapacityIssue(null)
    setBusy(true)
    progress.start()

    const onProgress = (u: ProgressUpdate) => {
      // The ring advances on its own linear 1/N clock; events only refine the
      // estimate (once the document size is known) and the detail line.
      if (u.stage === 'analyzing' && u.estimatedSeconds) progress.setEstimate(u.estimatedSeconds)
      progress.setDetail(u.detail)
    }

    try {
      const raw = await analyzeStatement(file, key, onProgress)
      const result = normalizeStatement(raw, 'upload', file.name)
      // Smoothly finish at 100% (even if earlier than the estimate), then move on.
      await progress.finish()
      ingest(result)
    } catch (err) {
      if (err instanceof CapacityError) setCapacityIssue(err)
      else setError(err instanceof Error ? err.message : String(err))
    } finally {
      progress.stop()
      setBusy(false)
    }
  }

  const loadSample = () => {
    setError(null)
    setCapacityIssue(null)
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
    setCapacityIssue(null)
    setStage('upload')
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Portfolio utility bar (same layout as Paradox Maker): back to the hub + How It Works */}
      <nav aria-label="Portfolio" className="utility-bar no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a
            href="https://gunukim.com"
            className="-my-1.5 inline-flex items-center gap-1.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            gunukim.com
          </a>
          <button
            type="button"
            onClick={() => setInfoModal('how')}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-900 hover:text-slate-900"
          >
            <HelpCircle className="size-3.5" aria-hidden />
            How It Works
          </button>
        </div>
      </nav>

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
            {hasSessionKey && (
              <button
                onClick={() => {
                  clearStoredApiKey()
                  refreshKeyState()
                }}
                title="Remove the Gemini API key from this tab now"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-red-50 hover:text-red-700 hover:ring-red-200"
              >
                <Eraser className="size-4" />
                <span className="hidden sm:inline">Clear Key</span>
              </button>
            )}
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

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">
        {stage === 'upload' && (
          <UploadStage
            busy={busy}
            progress={progress.state}
            error={error}
            capacityIssue={capacityIssue}
            onCapacity={(issue) => {
              setError(null)
              setCapacityIssue(issue)
            }}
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

      <SiteFooter onTerms={() => setInfoModal('terms')} />

      <HowItWorksModal open={infoModal === 'how'} onClose={closeInfo} />
      <TermsModal open={infoModal === 'terms'} onClose={closeInfo} />
      {keyOpen && <ApiKeyModal onClose={closeKey} onSaved={refreshKeyState} />}
    </div>
  )
}
