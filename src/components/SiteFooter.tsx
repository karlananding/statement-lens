// Mirrors Paradox Maker's footer: a two-line copyright block on the left and a
// single Terms of Service link on the right. "How It Works" lives in the header only.
export function SiteFooter({ onTerms }: { onTerms: () => void }) {
  return (
    <footer className="site-footer no-print mt-auto border-t border-slate-200">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-slate-600">
            © 2026 Statement Lens by Gunu Kim. All rights reserved. Statement Lens™ — Original UI, workflow architecture, and code
            are proprietary.
          </p>
          <p className="text-xs text-slate-400">AI-generated outputs are for portfolio demonstration and analytical review purposes only.</p>
        </div>
        <button
          type="button"
          onClick={onTerms}
          className="shrink-0 self-start text-sm text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900"
        >
          Terms of Service
        </button>
      </div>
    </footer>
  )
}
