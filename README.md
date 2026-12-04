# Statement Lens

Upload a credit card statement (PDF, CSV, PNG or JPG) from any major US issuer. Gemini extracts and normalizes every purchase, you categorize anything it isn't sure about, and Statement Lens builds the same dashboard every time. You can save it as a one-page PDF.

**Stack:** Vite · React 19 · TypeScript · Tailwind CSS v4 · `@google/genai` · lucide-react

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production bundle in dist/
```

Click **Try Sample Statement** to see the whole workflow without an API key.

## Gemini API key

There are two ways to provide a key. A saved key takes priority:

1. **In-app (recommended):** use the **API Key** button in the header. The key is kept only in the tab's `sessionStorage`, so it's wiped when the tab closes; **Clear Key** removes it immediately. (Keys saved by older builds in `localStorage` are deleted on startup.)
2. **Local env var:** copy `.env.example` to `.env` and set `VITE_GEMINI_API_KEY`.

> ⚠️ Vite inlines `VITE_*` variables into the client bundle. Never run `npm run build` for a public deployment with a real key in `.env`. Deployed builds should use the in-app key setting. `.env` is gitignored.

The model is `gemini-3.8-flash` (`MODEL` in `src/lib/gemini.ts`). It runs with `temperature: 0` and `thinkingConfig: { thinkingBudget: 0 }`; if a model version rejects a zero budget, the app retries once without it. Structured output is enforced with `responseSchema`, and every field is required. Each request has a 120-second timeout, and a transient network or server error (5xx) is retried once automatically.

**What gets sent:** text PDFs are read in the browser with `pdfjs-dist` (`src/lib/pdfText.ts`). Statements over 10 MB, 15 pages or 60,000 characters of extracted text, or that hit the 120s timeout or a token limit, get a friendly "Statement Exceeds Portfolio Demo Capacity" banner with a one-click sample fallback. Legal and disclosure sections (e.g. "Important Information About Your Account", "Interest Charge Calculation", "Glossary of Terms") are trimmed and blank space is collapsed. Text is grouped into rows by Y position (±3pt), ordered left to right by X, and columns are joined with tabs. Before sending, `src/lib/redact.ts` masks card numbers (13–19 digits, optionally spaced or dashed) as `[REDACTED-CARD]`, `XXX-XX-XXXX` SSNs as `[REDACTED-SSN]` and labeled account/routing numbers as `[REDACTED-ACCT]`; file names are never sent. Real uploads also ask for a privacy confirmation first. Only that text is sent. Scanned or image-only PDFs (100 characters of text or fewer), PNGs and JPGs are sent as inline base64. CSVs are sent as plain text. Password-protected PDFs are rejected with a clear message. The Gemini SDK and pdf.js are only loaded when needed.

## How it works

| Stage | What happens |
| --- | --- |
| 1. Upload | Dropzone or sample. The file goes straight from the browser to the Gemini API. There is no backend and nothing is stored. |
| 2. Review gate | Any row with `needs_user_review` or category `Uncategorized` must be categorized (or excluded) before the dashboard is built. |
| 3. Dashboard | KPI cards, a donut chart with a ranked category breakdown, a suspicious-charges panel with **Acknowledge (Okay)** checkboxes that update the totals and chart live, and a chronological ledger. |

**Suspicious rules:** the system prompt applies all five rules. After parsing, `src/lib/rules.ts` checks four of them again in code so they are always enforced: **Over $300** (`amount > 300`); **Duplicate Charge** (same merchant, ignoring case, and exact amount; every repeat after the earliest is flagged); **Rapid Split Charge** (2+ charges at the same merchant on the same date, each ≤ $300, together > $300); and **Micro-Charge Test** ($0.01–$2.00, unless it's Travel or the merchant looks like transit or parking). Flags from the model are never removed, and a specific model reason such as Unusual Vendor is kept.

**One-page print:** `@media print` rules in `src/index.css` lay the dashboard out for Letter portrait with 0.35in margins. They hide the controls and split the ledger into two columns. `Dashboard.tsx` sets a `--print-zoom` factor from the row counts so the whole report scales onto one page. Tested in Chromium up to 160 approved transactions.

## Project layout

```
src/
  App.tsx                 state machine (upload → review → dashboard) + header
  types.ts                shared types, category/reason enums
  lib/gemini.ts           API key storage, system instruction, schema, generateContent call
  lib/rules.ts            normalization + deterministic rule post-check
  lib/sample.ts           fictional demo statement
  lib/format.ts           currency/date formatting, category colors, badge styles
  components/             UploadStage, ReviewGate, Dashboard, DonutChart, ApiKeyModal
```

## Deploying

- Build with **no** `.env` / `VITE_GEMINI_API_KEY` (visitors use their own key via the API Key button).
- `vercel.json` sets security headers (CSP limited to `self` + `generativelanguage.googleapis.com`; `frame-ancestors` allows embedding only by this site and `https://gunukim.com` / `https://www.gunukim.com`; HSTS, nosniff, Referrer/Permissions-Policy). On another host, copy those headers.
- `index.html` assumes the production URL `https://statementlens.gunukim.com/` for canonical and Open Graph tags (`public/og.png`); change it if you deploy elsewhere.
- `public/robots.txt` blocks AI-training crawlers, matching the Terms of Service.
