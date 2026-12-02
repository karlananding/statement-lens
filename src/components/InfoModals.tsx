import type { ReactNode } from 'react'
import { Modal } from './Modal'

const code = 'rounded bg-slate-100 px-1 py-0.5 text-[13px] text-slate-800'

const STEPS: { title: string; body: ReactNode }[] = [
  {
    title: 'Coordinate-Preserving Extraction',
    body: (
      <>
        Digital PDFs are parsed locally in the browser with <code className={code}>pdfjs-dist</code>, rebuilding each table row
        by its X/Y position so columns stay intact. Scanned documents fall back to vision. Varying bank formats are then
        normalized by <code className={code}>gemini-3.8-flash</code> using strict JSON Structured Outputs.
      </>
    ),
  },
  {
    title: 'Human-in-the-Loop Triage',
    body: (
      <>
        Whenever low-confidence or unrecognized merchants appear, the app pauses before building the dashboard and asks you to
        categorize or exclude those edge cases first.
      </>
    ),
  },
  {
    title: 'Automated Fraud & Anomaly Screening',
    body: (
      <>
        Flags high-value charges (<code className={code}>&gt; $300</code>), exact duplicates, micro-charge tests (
        <code className={code}>&lt;= $2</code>), rapid split charges and unusual vendors, with deterministic checks re-run in
        code. Checked items merge into the spending chart in real time; unchecked items stay isolated.
      </>
    ),
  },
  {
    title: 'Spreadsheet Export & 1-Page Print Archive',
    body: (
      <>
        One-click TSV copy pastes straight into Excel or Google Sheets without breaking rows or columns, and a dedicated{' '}
        <code className={code}>@media print</code> layout saves the whole dashboard as a single-page PDF.
      </>
    ),
  },
]

const STACK = ['React + TypeScript', 'Tailwind CSS', 'Gemini 3.8 Flash (Structured Outputs)', 'PDF.js']

export function HowItWorksModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} eyebrow="Architecture" title="How Statement Lens Works">
      <div className="flex flex-col gap-6">
        <aside className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-600">
          <span className="font-semibold text-slate-800">Overview.</span> Statement Lens turns raw credit card statements from any
          bank (PDF, CSV, PNG, JPG) into a standardized, auditable one-page financial dashboard, combining multimodal AI with
          deterministic validation.
        </aside>

        <ol className="flex flex-col gap-5">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                {i + 1}
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="font-semibold">{step.title}</h3>
                <p className="text-sm leading-relaxed text-slate-600">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {STACK.map((s) => (
            <span key={s} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
              {s}
            </span>
          ))}
        </div>
      </div>
    </Modal>
  )
}

const link = 'text-indigo-600 underline underline-offset-2'

// Order matters: the portfolio-purpose, as-is/liability and user-responsibility
// clauses come first so they are the first thing a reader sees.
const TERMS: { title: string; body: ReactNode }[] = [
  {
    title: 'Portfolio Demonstration Purpose Only (Non-Commercial / Non-Distribution)',
    body: (
      <>
        Statement Lens was created by Gunu Kim (
        <a href="https://gunukim.com" target="_blank" rel="noreferrer" className={link}>
          gunukim.com
        </a>
        ) solely as a personal portfolio project to demonstrate software engineering and AI workflow design. It is not offered for
        public distribution, is not a commercial service, and must not be relied on as a production financial or accounting tool.
      </>
    ),
  },
  {
    title: 'Disclaimer of Warranties & Limitation of Liability ("As-Is")',
    body: (
      <>
        The application and all AI-generated categorizations, totals and fraud flags are provided{' '}
        <strong className="font-semibold text-slate-800">&ldquo;AS-IS&rdquo;</strong> and{' '}
        <strong className="font-semibold text-slate-800">&ldquo;AS-AVAILABLE&rdquo;</strong>, without warranties of any kind,
        express or implied, including accuracy, completeness, merchantability or fitness for a particular purpose. Outputs may be
        incomplete or wrong, and nothing here is financial, tax, accounting or legal advice. To the fullest extent permitted by
        law,{' '}
        <strong className="font-semibold text-slate-800">Gunu Kim assumes no responsibility or liability whatsoever</strong> for
        any errors, omissions, misclassifications, financial decisions, tax or accounting discrepancies, or any direct, indirect,
        incidental or consequential damages arising from using or testing this tool. Always verify against your official bank
        statement and contact your card issuer about any charge you don&apos;t recognize.
      </>
    ),
  },
  {
    title: 'User Responsibility & Sample Data Recommendation',
    body: (
      <>
        Visitors, recruiters and hiring managers are welcome to evaluate the app, and are strongly advised to use the built-in{' '}
        <strong className="font-semibold text-slate-800">&ldquo;Try Sample Statement&rdquo;</strong> mode rather than uploading
        sensitive real-world financial documents. If you choose to upload your own files or enter your own Gemini API key, you do so
        at your own discretion and assume full responsibility for those files, that key, and any resulting API usage or charges.
      </>
    ),
  },
  {
    title: 'Intellectual Property & Anti-Cloning',
    body: (
      <>
        © 2026 Gunu Kim. All rights reserved. The application design, prompt architecture, deterministic triage logic and source
        code are protected by copyright. Unauthorized reproduction, scraping, automated extraction, commercial redistribution, or
        cloning of the interface and workflow is prohibited.
      </>
    ),
  },
  {
    title: 'No Financial Storage & In-Memory Processing',
    body: (
      <>
        Uploaded statements are processed in memory in your browser session and sent directly from your browser to the Google
        Gemini API solely for real-time extraction. Statement Lens runs no backend: no financial documents, card numbers or
        transaction histories are stored on any Statement Lens server. Results disappear when you close or reload the page. Only
        your optional API key is saved, in this browser&apos;s local storage.
      </>
    ),
  },
  {
    title: 'Third-Party Processing by Google',
    body: (
      <>
        Content sent for analysis is processed by Google under the{' '}
        <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer" className={link}>
          Gemini API Additional Terms of Service
        </a>
        , using the API key you provide. Those terms, not this app, govern how Google handles that data, and on unpaid tiers they
        may allow Google to use it to improve its products. Use a paid-tier key, or the built-in sample statement, if that
        matters to you.
      </>
    ),
  },
]

export function TermsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} eyebrow="Legal" title="Terms of Service">
      <div className="flex flex-col gap-5">
        <p className="text-xs text-slate-500">Last updated December 1, 2026</p>
        <ol className="flex flex-col gap-5">
          {TERMS.map((t, i) => (
            <li key={t.title} className="flex flex-col gap-1">
              <h3 className="font-semibold">
                {i + 1}. {t.title}
              </h3>
              <p className="text-sm leading-relaxed text-slate-600">{t.body}</p>
            </li>
          ))}
        </ol>
        <p className="border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
          © 2026 Gunu Kim (
          <a href="https://gunukim.com" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-slate-900">
            gunukim.com
          </a>
          ). All rights reserved. Statement Lens™.
        </p>
      </div>
    </Modal>
  )
}
