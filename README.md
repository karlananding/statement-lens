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

1. **In-app (recommended):** use the **API Key** button in the header. The key is stored only in this browser's `localStorage`.
2. **Local env var:** copy `.env.example` to `.env` and set `VITE_GEMINI_API_KEY`.

> ⚠️ Vite inlines `VITE_*` variables into the client bundle. Never run `npm run build` for a public deployment with a real key in `.env`. Deployed builds should use the in-app key setting. `.env` is gitignored.

The model is `gemini-3.8-flash` (`MODEL` in `src/lib/gemini.ts`). PDFs and images are sent as inline base64 parts, and CSVs as plain text. Structured output is enforced with `responseSchema`, and every field is required. The SDK is lazy-loaded on the first real analysis.

## How it works

| Stage | What happens |
| --- | --- |
| 1. Upload | Dropzone or sample. The file goes straight from the browser to the Gemini API. There is no backend and nothing is stored. |
| 2. Review gate | Any row with `needs_user_review` or category `Uncategorized` must be categorized (or excluded) before the dashboard is built. |
| 3. Dashboard | KPI cards, a donut chart with a ranked category breakdown, a suspicious-charges panel with **Acknowledge (Okay)** checkboxes that update the totals and chart live, and a chronological ledger. |

**Suspicious rules:** the system prompt applies all five rules: Over $300, Duplicate Charge, Micro-Charge Test, Rapid Split Charge and Unusual Vendor. After parsing, `src/lib/rules.ts` checks two rules again in code: `amount > 300`, and an exact cleaned-merchant + amount duplicate (the earliest charge counts as the original). This way those two are always flagged.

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
