import { AlertCircle, Expand, EyeOff, FileText, KeyRound, ShieldCheck, Sparkles, TriangleAlert, UploadCloud } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CapacityError, LIMITS } from '../lib/errors'
import { ACCEPTED_EXTENSIONS, detectFileKind } from '../lib/gemini'
import { ProgressRing, type ProgressState } from './ProgressRing'

interface Props {
  busy: boolean
  progress: ProgressState
  error: string | null
  capacityIssue: CapacityError | null
  hasKey: boolean
  onFile: (file: File) => void
  onSample: () => void
  onOpenKey: () => void
  onError: (msg: string) => void
  onCapacity: (issue: CapacityError) => void
}

export function UploadStage({ busy, progress, error, capacityIssue, hasKey, onFile, onSample, onOpenKey, onError, onCapacity }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const [dragging, setDragging] = useState(false)
  // A real file waits here for the privacy confirmation before anything is processed.
  const [pending, setPending] = useState<File | null>(null)

  const pick = (file: File | undefined) => {
    if (!file || busy) return
    if (!detectFileKind(file)) {
      onError(`"${file.name}" is not supported. Upload a PDF, CSV, PNG or JPG statement.`)
      return
    }
    // Oversized files are flagged right away, before the privacy prompt.
    if (file.size > LIMITS.maxBytes) {
      setPending(null)
      onCapacity(new CapacityError('size', `${(file.size / 1024 / 1024).toFixed(1)} MB; limit is ${LIMITS.maxBytes / 1024 / 1024} MB`))
      return
    }
    setPending(file)
  }

  // Move keyboard focus to the confirm button once the privacy prompt renders.
  useEffect(() => {
    if (pending) confirmRef.current?.focus()
  }, [pending])

  const isImage = pending ? /\.(png|jpe?g)$/i.test(pending.name) || pending.type.startsWith('image/') : false

  return (
    <div className="mx-auto max-w-2xl py-10 sm:py-16">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">See where your money went.</h1>
        <p className="mx-auto mt-3 max-w-lg text-slate-600">
          Drop in a credit card statement from any bank. Statement Lens extracts every purchase, flags anything unusual and builds the same clean
          dashboard every time.
        </p>
      </div>

      <div
        role="button"
        tabIndex={busy ? -1 : 0}
        aria-disabled={busy}
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !busy && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          if (!busy) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          pick(e.dataTransfer.files?.[0])
        }}
        className={`relative flex min-h-64 flex-col items-center justify-center rounded-2xl border-2 border-dashed bg-white px-6 py-10 text-center transition ${
          busy
            ? 'cursor-wait border-indigo-300'
            : dragging
              ? 'cursor-copy border-indigo-500 bg-indigo-50/60'
              : 'cursor-pointer border-slate-300 hover:border-indigo-400 hover:bg-slate-50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS.join(',') + ',application/pdf,text/csv,image/png,image/jpeg'}
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        {busy ? (
          <ProgressRing {...progress} />
        ) : (
          <>
            <span className="grid size-14 place-items-center rounded-full bg-indigo-50 text-indigo-600">
              <UploadCloud className="size-7" />
            </span>
            <p className="mt-4 font-medium text-slate-800">
              Drag & drop your statement, or <span className="text-indigo-600">browse</span>
            </p>
            <p className="mt-1 text-sm text-slate-500">PDF, CSV, PNG or JPG · up to 10 MB</p>
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {['Chase', 'Amex', 'Citi', 'Capital One', 'Bank of America'].map((b) => (
                <span key={b} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                  {b}
                </span>
              ))}
            </div>
            <p className="no-print mt-4 max-w-md text-xs leading-relaxed text-slate-500">
              Optimized for personal credit card statements (up to 15 pages / 10 MB). Large multi-card corporate statements may exceed
              browser demo limits.
            </p>
          </>
        )}
      </div>

      {capacityIssue && !busy && (
        <div role="alert" aria-labelledby="capacity-title" className="no-print mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
          <p id="capacity-title" className="flex items-center gap-2 text-sm font-semibold text-amber-950">
            <Expand className="size-4 shrink-0" aria-hidden />
            Statement Exceeds Portfolio Demo Capacity
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-amber-950/80">
            Statement Lens is built as a portfolio demonstration optimized for standard personal credit card statements. For the best
            testing experience, please upload a shorter personal statement (with sensitive details redacted) or click &lsquo;Try Sample
            Statement&rsquo; below.
          </p>
          <p className="mt-1 text-xs text-amber-900/60">Detected: {capacityIssue.detail}</p>
          <button
            type="button"
            onClick={onSample}
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Sparkles className="size-4" aria-hidden />
            Load Sample Statement Instead
          </button>
        </div>
      )}

      {pending && !busy && (
        <div
          role="alertdialog"
          aria-labelledby="privacy-confirm-title"
          aria-describedby="privacy-confirm-body"
          className="no-print mt-4 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-4"
        >
          <p id="privacy-confirm-title" className="flex items-center gap-2 text-sm font-semibold text-sky-950">
            <ShieldCheck className="size-4 shrink-0" aria-hidden />
            Before analyzing “{pending.name}”
          </p>
          <p id="privacy-confirm-body" className="mt-1.5 text-sm leading-relaxed text-sky-950/80">
            For your privacy, please ensure sensitive personal details are removed or use &lsquo;Try Sample Statement&rsquo;. Free-tier
            Gemini API keys may be subject to Google&apos;s data improvement terms.
            {isImage && ' Image files are sent as-is: auto-redaction only applies to text PDFs and CSVs.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              ref={confirmRef}
              type="button"
              onClick={() => {
                const file = pending
                setPending(null)
                onFile(file)
              }}
              className="rounded-lg bg-sky-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-sky-800"
            >
              I understand, analyze file
            </button>
            <button
              type="button"
              onClick={() => {
                setPending(null)
                onSample()
              }}
              className="rounded-lg bg-white px-3.5 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              Use sample instead
            </button>
            <button type="button" onClick={() => setPending(null)} className="px-2 py-2 text-sm font-medium text-slate-500 hover:text-slate-800">
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Demo & security guidance: points visitors to the sample first */}
      <aside
        aria-labelledby="visitor-guidance-title"
        className="no-print mt-6 rounded-xl border border-amber-300/80 bg-amber-50/90 p-4 text-slate-900 shadow-sm"
      >
        <div className="flex items-start gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700 ring-1 ring-amber-200">
            <ShieldCheck className="size-4.5" aria-hidden />
          </span>
          <div>
            <h2 id="visitor-guidance-title" className="text-sm font-bold leading-snug">
              Recommended for Visitors: Start with &ldquo;Try Sample Statement&rdquo;
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              For your data privacy and security, we recommend exploring the full interactive dashboard using our built-in sample
              statement—no API key or personal financial file required. If you would like to watch a live PDF test walkthrough or see
              a real-time demo powered by Gunu Kim&apos;s personal API key, please reach out directly via{' '}
              <a
                href="https://gunukim.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-slate-900 underline underline-offset-2 hover:text-amber-800"
              >
                gunukim.com
              </a>{' '}
              or we can run it live during our interview.
            </p>
          </div>
        </div>
      </aside>

      {/* Primary action */}
      <div className="mt-5 flex flex-col items-center gap-3">
        <button
          onClick={onSample}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-7 py-3.5 text-base font-semibold text-white shadow-md ring-4 ring-slate-900/10 transition hover:bg-slate-800 hover:shadow-lg disabled:opacity-50"
        >
          <Sparkles className="size-5" />
          Try Sample Statement
        </button>
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <FileText className="size-3.5" />
          Fictional November 2026 statement · no API key needed
        </p>
      </div>

      {/* Advanced testers: own file + own Gemini key */}
      {!hasKey && !busy && (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-lg bg-white px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-200">
          <span className="flex items-center gap-2">
            <KeyRound className="size-4 shrink-0 text-slate-400" />
            <span>
              <span className="font-medium text-slate-700">Advanced testers:</span> analyzing your own file needs a Gemini API key.
            </span>
          </span>
          <button onClick={onOpenKey} className="shrink-0 font-semibold text-indigo-600 underline underline-offset-2 hover:text-indigo-800">
            Add key
          </button>
        </div>
      )}

      <aside
        aria-labelledby="portfolio-disclaimer-title"
        className="no-print mt-8 rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-4 text-left"
      >
        <p
          id="portfolio-disclaimer-title"
          className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-amber-900 uppercase ring-1 ring-amber-200"
        >
          <TriangleAlert className="size-3.5" aria-hidden />
          Portfolio Demonstration Only • No Liability
        </p>
        <p className="mt-2.5 text-xs leading-relaxed text-amber-950/80">
          Created by Gunu Kim (
          <a href="https://gunukim.com" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-amber-950">
            gunukim.com
          </a>
          ) strictly for portfolio demonstration and evaluation purposes—not for commercial distribution, production financial
          accounting, or personal reliance. All outputs are provided &lsquo;as-is&rsquo; without warranty, and the creator assumes no
          responsibility or liability for any inaccuracies, data issues, or damages resulting from use.
        </p>
      </aside>

      <div className="mt-10 flex flex-col items-center gap-2">
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
          <ShieldCheck className="size-4" />
          Processed in-memory via Gemini API • No financial data is stored on any server.
        </span>
        <span
          className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-4 py-2 text-xs font-medium text-slate-700 ring-1 ring-slate-200"
          title="Applies to text PDFs and CSVs. Image uploads and scanned PDFs are sent as pictures and cannot be redacted."
        >
          <EyeOff className="size-4" />
          Auto-Redaction Active: Card &amp; SSN patterns are masked in your browser before AI analysis.
        </span>
      </div>
    </div>
  )
}
