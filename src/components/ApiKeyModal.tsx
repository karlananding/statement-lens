import { Eye, EyeOff, KeyRound, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { envApiKey, getStoredApiKey, MODEL, setStoredApiKey } from '../lib/gemini'

interface Props {
  onClose: () => void
  onSaved: () => void
}

/** Mounted only while open, so state initializes fresh each time. */
export function ApiKeyModal({ onClose, onSaved }: Props) {
  const [value, setValue] = useState(getStoredApiKey)
  const [show, setShow] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 0)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const hasEnv = Boolean(envApiKey())

  const save = (key: string) => {
    setStoredApiKey(key)
    onSaved()
    onClose()
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="api-key-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-200"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
              <KeyRound className="size-5" />
            </span>
            <div>
              <h2 id="api-key-title" className="text-base font-semibold text-slate-900">
                Gemini API Key
              </h2>
              <p className="text-xs text-slate-500">Used for live analysis with {MODEL}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            save(value)
          }}
        >
          <label htmlFor="api-key" className="mb-1.5 block text-sm font-medium text-slate-700">
            API key
          </label>
          <div className="relative">
            <input
              id="api-key"
              ref={inputRef}
              type={show ? 'text' : 'password'}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="AIza…"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute inset-y-0 right-0 grid w-10 place-items-center text-slate-400 hover:text-slate-600"
              aria-label={show ? 'Hide key' : 'Show key'}
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Kept only in this tab&apos;s session storage (wiped automatically when you close the tab) and sent directly to
            Google&apos;s Gemini API. Get a key at{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="text-indigo-600 underline">
              aistudio.google.com/apikey
            </a>
            .
          </p>
          {hasEnv && (
            <p className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
              A <code className="font-mono">VITE_GEMINI_API_KEY</code> is configured for this build. A key saved here takes priority.
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => save('')}
              className="text-sm font-medium text-slate-500 hover:text-red-600"
            >
              Clear key
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                Save key
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
