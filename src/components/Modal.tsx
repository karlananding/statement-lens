import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  eyebrow: string
  title: string
  children: ReactNode
}

/**
 * Accessible modal built on the native <dialog> element (same pattern as
 * Paradox Maker): focus is trapped by the browser, Esc closes it, and a click
 * on the backdrop closes it.
 */
export function Modal({ open, onClose, eyebrow, title, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = `modal-${title.replace(/\W+/g, '-').toLowerCase()}`

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose() // backdrop click
      }}
      className="no-print m-auto max-h-[calc(100vh-2rem)] w-[min(42rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[calc(100vh-2rem)] flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium tracking-[0.2em] text-slate-400 uppercase">{eyebrow}</p>
            <h2 id={titleId} className="text-2xl font-extrabold tracking-tight">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-6 sm:px-8">{children}</div>
      </div>
    </dialog>
  )
}
