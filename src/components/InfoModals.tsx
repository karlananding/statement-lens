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
          deterministic validation. The category taxonomy (Dining, Groceries, Travel, etc.) and the $300 anomaly threshold are
          calibrated specifically for <span className="font-medium text-slate-800">personal credit card statements</span> (up to 15
          pages / 10 MB).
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
const strong = 'font-semibold text-slate-800'

// Order matters: the portfolio-purpose, storage and liability clauses come first
// so they are the first thing a reader sees.
const TERMS: { title: string; body: ReactNode }[] = [
  {
    title: 'Portfolio Demonstration Only (Non-Commercial / Non-Distribution)',
    body: (
      <>
        Statement Lens was created by Gunu Kim (
        <a href="https://gunukim.com" target="_blank" rel="noreferrer" className={link}>
          gunukim.com
        </a>
        ) strictly as a non-commercial personal portfolio project to demonstrate software engineering and AI workflow design. It is
        not offered for public distribution, is not a commercial service, and must not be relied on as a production financial or
        accounting tool.
      </>
    ),
  },
  {
    title: 'Zero Storage & Ephemeral Processing',
    body: (
      <>
        No files, transactions or API keys are stored on any server. Statement Lens has no backend: all processing happens
        transiently in your browser session, and results disappear when you close or reload the page. An API key you enter is kept
        only in this tab&apos;s <code className="rounded bg-slate-100 px-1 py-0.5 text-[13px]">sessionStorage</code>, is wiped
        automatically when the tab closes, and can be removed at any time with <span className={strong}>Clear Key</span>. Before
        text from a PDF or CSV is sent for analysis, card-number, SSN and labeled account-number patterns are masked in your browser
        (images and scanned PDFs are sent as pictures and cannot be auto-redacted). File names are not sent.
      </>
    ),
  },
  {
    title: 'No Financial Advice & Complete Limitation of Liability',
    body: (
      <>
        The application and all AI-generated categorizations, totals and fraud flags are provided{' '}
        <strong className={strong}>&ldquo;AS-IS&rdquo;</strong> and <strong className={strong}>&ldquo;AS-AVAILABLE&rdquo;</strong>,
        without warranties of any kind, express or implied, including accuracy, completeness, merchantability or fitness for a
        particular purpose. Nothing here is financial, tax, accounting or legal advice. To the fullest extent permitted by law,{' '}
        <strong className={strong}>Gunu Kim assumes zero responsibility or liability</strong> for any errors, omissions,
        misclassifications, financial decisions or losses, tax or accounting discrepancies, privacy incidents arising from files
        users choose to upload, or any direct, indirect, incidental or consequential damages resulting from using or testing this
        tool. Always verify against your official bank statement and contact your card issuer about any charge you don&apos;t
        recognize.
      </>
    ),
  },
  {
    title: 'Intellectual Property',
    body: (
      <>
        © 2026 Statement Lens by Gunu Kim. All rights reserved. The application design, prompt architecture, deterministic triage
        logic and source code are protected by copyright. Unauthorized reproduction, scraping, automated extraction, commercial
        redistribution, or cloning of the interface and workflow is prohibited.
      </>
    ),
  },
  {
    title: 'Acceptable Use',
    body: (
      <>
        You may not use Statement Lens for any unlawful purpose; to process documents you are not authorized to view or share; for
        automated, scripted or bulk processing; to probe, overload or circumvent its safeguards; or to attempt to extract its
        prompts or manipulate its AI outputs. Access may be withdrawn at any time, without notice, for misuse.
      </>
    ),
  },
  {
    title: 'User Responsibility & Sample Data Recommendation',
    body: (
      <>
        Visitors, recruiters and hiring managers are welcome to evaluate the app, and are strongly advised to use the built-in{' '}
        <strong className={strong}>&ldquo;Try Sample Statement&rdquo;</strong> mode rather than uploading sensitive real-world
        financial documents. Auto-redaction is a best-effort safeguard, not a guarantee. If you choose to upload your own files or
        enter your own Gemini API key, you do so at your own discretion and assume full responsibility for those files, that key,
        and any resulting API usage or charges.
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
        , using the API key you provide. Those terms, not this app, govern how Google handles that data, and on unpaid (free-tier)
        keys they may allow Google to use it to improve its products. Use a paid-tier key, or the built-in sample statement, if that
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
          © 2026 Statement Lens by Gunu Kim (
          <a href="https://gunukim.com" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-slate-900">
            gunukim.com
          </a>
          ). All rights reserved.
        </p>
      </div>
    </Modal>
  )
}
