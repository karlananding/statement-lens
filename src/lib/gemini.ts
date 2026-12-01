import type { Part, Schema } from '@google/genai'
import { CATEGORIES, SUSPICIOUS_REASONS, type RawStatement } from '../types'

export const MODEL = 'gemini-3.8-flash'
const STORAGE_KEY = 'statement-lens:gemini-api-key'
const MAX_INLINE_BYTES = 20 * 1024 * 1024

export const ACCEPTED_EXTENSIONS = ['.pdf', '.csv', '.png', '.jpg', '.jpeg'] as const

// ---------- API key handling ----------

export function getStoredApiKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setStoredApiKey(key: string) {
  try {
    if (key.trim()) localStorage.setItem(STORAGE_KEY, key.trim())
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* storage unavailable (private mode) — key just won't persist */
  }
}

export const envApiKey = (): string => (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? ''

/** A key saved in the settings modal wins over the build-time env var. */
export const resolveApiKey = () => getStoredApiKey() || envApiKey()

// ---------- Prompting ----------

const SYSTEM_INSTRUCTION = `You are a meticulous credit card statement parser. You receive one statement from any US issuer (Chase, American Express, Citi, Capital One, Bank of America, Discover, Wells Fargo, etc.) as a PDF, image or CSV, and return normalized JSON that matches the response schema exactly.

STATEMENT FIELDS
- statement_date: the Statement Closing Date, formatted YYYY-MM-DD.
- billing_period: the billing cycle in the form "Nov 1 - Nov 30, 2026" (abbreviated month, day, 4-digit year at the end; include both years if the cycle spans two years, e.g. "Dec 15, 2026 - Jan 14, 2027").

EXTRACTION RULES
1. Purchases only. Extract ONLY new purchases / debits / charges. Strictly EXCLUDE: card payments ("Payment Thank You", "AUTOPAY", "Online Payment"), refunds, returns, statement credits, rewards redemptions, any negative or parenthesized amounts, balance transfers in, and summary lines such as "Previous Balance", "New Balance", "Minimum Payment", "Total Fees", "Interest Charged" totals and year-to-date tables. Interest and fees that appear as individual charge rows may be included as purchases.
2. Dates. Use the Transaction Date, never the Post Date. If a row omits the year, infer it from the Statement Closing Date (a December row on a January statement belongs to the previous year). Output every date strictly as YYYY-MM-DD.
3. Multi-line merging. Combine continuation lines (foreign currency amount and exchange rate, airline ticket numbers, passenger names, hotel folio details, "MERCHANT CATEGORY" lines) into the single transaction they belong to. Never output a continuation line as its own transaction. Use the final USD amount.
4. Merchant cleanup. Return the clean brand or vendor name in Title Case as a person would say it. Strip processor prefixes (SQ *, TST*, TST *, PAYPAL *, PP*, SP *, GOOGLE *, APPLE.COM/BILL -> Apple, AMZN Mktp -> Amazon), store/branch numbers (#1234), trailing city/state/country codes, phone numbers, URLs and reference numbers. Example: "SQ *BLUE BOTTLE COFFEE #12 OAKLAND CA" -> "Blue Bottle Coffee".
5. amount: positive decimal number in USD with two-decimal precision.
6. id: a unique string per transaction, e.g. "t1", "t2", ... in statement order.

CATEGORIES (choose exactly one)
- Dining: restaurants, cafes, bars, fast food, food delivery.
- Groceries: supermarkets, grocery delivery, warehouse clubs primarily selling food.
- Utilities: electricity, gas, water, internet, phone/mobile carriers, trash.
- Shopping: retail, e-commerce, electronics, clothing, home goods, pharmacies, general merchandise.
- Travel: airlines, hotels, rideshare, taxis, car rental, transit, parking, tolls, fuel.
- Subscriptions: recurring digital services, streaming, software/SaaS, memberships, cloud storage.
- Uncategorized: you cannot tell what the merchant sells.

CONFIDENCE & REVIEW
- confidence_score: 0.0-1.0, your confidence in BOTH the merchant name and its category.
- needs_user_review: true if the merchant is ambiguous or opaque (holding companies, payment aggregators, cryptic descriptors) OR confidence_score < 0.8 OR category is "Uncategorized"; otherwise false.

SUSPICIOUS DETECTION
Set is_suspicious = true and set suspicious_reason to the FIRST matching rule below (priority order). Otherwise is_suspicious = false and suspicious_reason = "None".
- "Duplicate Charge": another transaction in this statement has the identical cleaned merchant name AND exact same amount. Flag every occurrence after the earliest one.
- "Rapid Split Charge": two or more charges at the exact same merchant on the same day that are each under $300.00 (looks like a large purchase split to avoid limits). Flag each of them.
- "Micro-Charge Test": a small authorization-style charge between $0.01 and $2.00 from an unfamiliar or non-transit vendor (do NOT flag transit fares, parking meters, or well-known subscriptions such as Apple iCloud).
- "Unusual Vendor": wire transfers, money transmitters, crypto exchanges, gift card kiosks/merchants, cash-equivalents, gambling, or anomalous foreign currency conversions.
- "Over $300": the single transaction amount is greater than 300.00.

Return only the JSON object. Do not invent transactions that are not on the statement.`

// The SDK is loaded on demand so the upload screen and sample stay light.
type TypeEnum = (typeof import('@google/genai'))['Type']

const buildResponseSchema = (Type: TypeEnum): Schema => ({
  type: Type.OBJECT,
  properties: {
    statement_date: { type: Type.STRING, description: 'Statement closing date, YYYY-MM-DD.' },
    billing_period: { type: Type.STRING, description: 'Billing cycle, e.g. "Nov 1 - Nov 30, 2026".' },
    transactions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: 'Unique identifier.' },
          date: { type: Type.STRING, description: 'Transaction date, YYYY-MM-DD.' },
          merchant: { type: Type.STRING, description: 'Cleaned brand/vendor name.' },
          amount: { type: Type.NUMBER, description: 'Positive decimal USD amount.' },
          category: { type: Type.STRING, format: 'enum', enum: [...CATEGORIES] },
          confidence_score: { type: Type.NUMBER, description: '0.0 to 1.0.' },
          needs_user_review: { type: Type.BOOLEAN },
          is_suspicious: { type: Type.BOOLEAN },
          suspicious_reason: { type: Type.STRING, format: 'enum', enum: [...SUSPICIOUS_REASONS] },
        },
        required: [
          'id',
          'date',
          'merchant',
          'amount',
          'category',
          'confidence_score',
          'needs_user_review',
          'is_suspicious',
          'suspicious_reason',
        ],
        propertyOrdering: [
          'id',
          'date',
          'merchant',
          'amount',
          'category',
          'confidence_score',
          'needs_user_review',
          'is_suspicious',
          'suspicious_reason',
        ],
      },
    },
  },
  required: ['statement_date', 'billing_period', 'transactions'],
  propertyOrdering: ['statement_date', 'billing_period', 'transactions'],
})

// ---------- File handling ----------

type FileKind = 'pdf' | 'csv' | 'png' | 'jpg'

export function detectFileKind(file: File): FileKind | null {
  const name = file.name.toLowerCase()
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf'
  if (file.type === 'text/csv' || file.type === 'application/vnd.ms-excel' || name.endsWith('.csv')) return 'csv'
  if (file.type === 'image/png' || name.endsWith('.png')) return 'png'
  if (file.type === 'image/jpeg' || name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'jpg'
  return null
}

const MIME: Record<Exclude<FileKind, 'csv'>, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the file.'))
    reader.onload = () => {
      const result = String(reader.result)
      resolve(result.slice(result.indexOf(',') + 1))
    }
    reader.readAsDataURL(file)
  })
}

async function fileToPart(file: File, kind: FileKind): Promise<Part> {
  if (kind === 'csv') {
    const text = await file.text()
    return { text: `CREDIT CARD STATEMENT (CSV export, file "${file.name}"):\n\n${text}` }
  }
  return { inlineData: { mimeType: MIME[kind], data: await readAsBase64(file) } }
}

// ---------- Main call ----------

export async function analyzeStatement(file: File, apiKey: string): Promise<RawStatement> {
  const kind = detectFileKind(file)
  if (!kind) throw new Error('Unsupported file type. Upload a PDF, CSV, PNG or JPG statement.')
  if (file.size > MAX_INLINE_BYTES) throw new Error('File is larger than 20 MB. Upload a smaller export.')
  if (!apiKey) throw new Error('Add a Gemini API key first (API Key button in the header).')

  const [{ GoogleGenAI, Type }, filePart] = await Promise.all([import('@google/genai'), fileToPart(file, kind)])
  const ai = new GoogleGenAI({ apiKey })

  let response
  try {
    response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            filePart,
            { text: 'Extract and normalize every purchase on this statement following the system rules.' },
          ],
        },
      ],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: buildResponseSchema(Type),
        temperature: 0,
      },
    })
  } catch (err) {
    throw new Error(friendlyError(err))
  }

  const text = response.text
  if (!text) throw new Error('Gemini returned an empty response. Try again or use a clearer file.')
  try {
    return JSON.parse(text) as RawStatement
  } catch {
    throw new Error('Gemini returned malformed JSON. Please try again.')
  }
}

function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (/API key not valid|API_KEY_INVALID|permission|401|403/i.test(msg)) {
    return 'Gemini rejected the API key. Check it in API Key settings.'
  }
  if (/429|quota|RESOURCE_EXHAUSTED/i.test(msg)) return 'Gemini rate limit or quota reached. Wait a moment and retry.'
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Network error reaching Gemini. Check your connection.'
  return `Gemini request failed: ${msg}`
}
