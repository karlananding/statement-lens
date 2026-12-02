interface Props {
  onHowItWorks: () => void
  onTerms: () => void
}

export function SiteFooter({ onHowItWorks, onTerms }: Props) {
  return (
    <footer className="site-footer no-print mt-auto border-t border-slate-200 bg-white/60">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="leading-relaxed">
          © 2026 Gunu Kim (
          <a href="https://gunukim.com" target="_blank" rel="noreferrer" className="underline decoration-slate-300 underline-offset-2 hover:text-slate-900">
            gunukim.com
          </a>
          ). All rights reserved. Statement Lens™ — Original UI, workflow architecture, and code are proprietary.
        </p>
        <nav aria-label="Site information" className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={onHowItWorks} className="underline decoration-slate-300 underline-offset-2 hover:text-slate-900">
            How It Works
          </button>
          <span aria-hidden className="text-slate-300">
            •
          </span>
          <button type="button" onClick={onTerms} className="underline decoration-slate-300 underline-offset-2 hover:text-slate-900">
            Terms of Service
          </button>
        </nav>
      </div>
    </footer>
  )
}
