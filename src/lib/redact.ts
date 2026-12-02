/**
 * Client-side PII redaction, run in the browser on extracted PDF/CSV text
 * before anything is sent to the Gemini API. Image uploads and scanned PDFs
 * are sent as pictures, so they cannot be redacted this way.
 */

export interface RedactionCounts {
  cards: number
  ssns: number
  accounts: number
}

export interface RedactionResult {
  text: string
  counts: RedactionCounts
}

// Labeled account / routing numbers, e.g. "Account #: 1234 5678 9012", "Acct: ****1234",
// "Account Number ending in 1234", "Routing No. 021000021". The label is kept; the number is masked.
const LABELED_ACCOUNT =
  /\b((?:account|acct\.?|routing)(?:\s*(?:number|num\.?|no\.?|#))?(?:\s*ending\s*in)?\s*[:#]?\s*)((?:[\dXx*•]{2,}[ -]?){1,6}[\dXx*•]*\d)/gi

// US Social Security Number shape: XXX-XX-XXXX (any digits; erring on the side of masking).
const SSN = /\b\d{3}-\d{2}-\d{4}\b/g

// Card numbers: 13-19 digits, optionally grouped with single spaces or dashes.
const CARD = /(?<![\d.,$])\d(?:[ -]?\d){12,18}(?![\d.,])/g

export function redactPII(input: string): RedactionResult {
  const counts: RedactionCounts = { cards: 0, ssns: 0, accounts: 0 }
  let text = input.replace(LABELED_ACCOUNT, (_m, label: string) => {
    counts.accounts++
    return `${label}[REDACTED-ACCT]`
  })
  text = text.replace(SSN, () => {
    counts.ssns++
    return '[REDACTED-SSN]'
  })
  text = text.replace(CARD, () => {
    counts.cards++
    return '[REDACTED-CARD]'
  })
  return { text, counts }
}

export function describeRedactions({ cards, ssns, accounts }: RedactionCounts): string {
  const parts = [
    cards && `${cards} card number${cards === 1 ? '' : 's'}`,
    ssns && `${ssns} SSN${ssns === 1 ? '' : 's'}`,
    accounts && `${accounts} account number${accounts === 1 ? '' : 's'}`,
  ].filter(Boolean)
  return parts.length ? `${parts.join(', ')} redacted` : 'No card/SSN patterns found'
}
