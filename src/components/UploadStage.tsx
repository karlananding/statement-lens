import { AlertCircle, FileText, KeyRound, ShieldCheck, Sparkles, TriangleAlert, UploadCloud } from 'lucide-react'
import { useRef, useState } from 'react'
import { ACCEPTED_EXTENSIONS, detectFileKind } from '../lib/gemini'
import { ProgressRing, type ProgressState } from './ProgressRing'

interface Props {
  busy: boolean
  progress: ProgressState
  error: string | null
  hasKey: boolean
  onFile: (file: File) => void
  onSample: () => void
  onOpenKey: () => void
  onError: (msg: string) => void
}

export function UploadStage({ busy, progress, error, hasKey, onFile, onSample, onOpenKey, onError }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const pick = (file: File | undefined) => {
    if (!file || busy) return
    if (!detectFileKind(file)) {
      onError(`"${file.name}" is not supported. Upload a PDF, CSV, PNG or JPG statement.`)
      return
    }
    onFile(file)
  }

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
            <p className="mt-1 text-sm text-slate-500">PDF, CSV, PNG or JPG · up to 20 MB</p>
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {['Chase', 'Amex', 'Citi', 'Capital One', 'Bank of America'].map((b) => (
                <span key={b} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                  {b}
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      {error && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!hasKey && !busy && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-200">
          <span className="flex items-center gap-2">
            <KeyRound className="size-4 shrink-0" />
            Live analysis needs a Gemini API key. The sample works without one.
          </span>
          <button onClick={onOpenKey} className="shrink-0 font-semibold underline underline-offset-2 hover:text-amber-900">
            Add key
          </button>
        </div>
      )}

      <div className="mt-6 flex flex-col items-center gap-4">
        <button
          onClick={onSample}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
        >
          <Sparkles className="size-4" />
          Try Sample Statement
        </button>
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <FileText className="size-3.5" />
          Fictional November 2026 statement · no API key needed
        </p>
      </div>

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

      <div className="mt-10 flex justify-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
          <ShieldCheck className="size-4" />
          Processed in-memory via Gemini API • No financial data is stored on any server.
        </span>
      </div>
    </div>
  )
}
