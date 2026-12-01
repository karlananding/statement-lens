import {
  CATEGORIES,
  SUSPICIOUS_REASONS,
  type ModelCategory,
  type RawStatement,
  type Statement,
  type SuspiciousReason,
  type Transaction,
} from '../types'

const OVER_LIMIT = 300
const REVIEW_CONFIDENCE = 0.8

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const cents = (n: number) => Math.round(n * 100)
const merchantKey = (m: string) => m.trim().toLowerCase().replace(/\s+/g, ' ')

/**
 * Coerces whatever came back from the model (or the sample) into a clean
 * Statement and then applies the deterministic client-side rule checks, so
 * "Over $300" and exact merchant+amount duplicates are always flagged even if
 * the model missed them.
 */
export function normalizeStatement(
  raw: RawStatement,
  source: Statement['source'],
  fileName?: string,
): Statement {
  if (!raw || !Array.isArray(raw.transactions)) {
    throw new Error('The analysis did not return a transaction list.')
  }

  const seenIds = new Set<string>()
  const txns: Transaction[] = raw.transactions
    .filter((t) => t && Number.isFinite(Number(t.amount)) && Math.abs(Number(t.amount)) > 0)
    .map((t, i) => {
      let id = String(t.id || '').trim() || `txn-${i + 1}`
      if (seenIds.has(id)) id = `${id}-${i + 1}`
      seenIds.add(id)

      const category: ModelCategory = (CATEGORIES as readonly string[]).includes(t.category)
        ? t.category
        : 'Uncategorized'
      const reason: SuspiciousReason = (SUSPICIOUS_REASONS as readonly string[]).includes(
        t.suspicious_reason,
      )
        ? t.suspicious_reason
        : 'None'
      const confidence = Math.min(1, Math.max(0, Number(t.confidence_score) || 0))
      const isSuspicious = Boolean(t.is_suspicious) || reason !== 'None'

      return {
        id,
        date: DATE_RE.test(t.date) ? t.date : String(t.date || ''),
        merchant: String(t.merchant || 'Unknown merchant').trim(),
        amount: Math.abs(Math.round(Number(t.amount) * 100) / 100),
        category,
        confidence_score: confidence,
        needs_user_review: Boolean(t.needs_user_review) || confidence < REVIEW_CONFIDENCE,
        is_suspicious: isSuspicious,
        suspicious_reason: isSuspicious && reason === 'None' ? 'Unusual Vendor' : reason,
        acknowledged: false,
      }
    })

  applyDeterministicRules(txns)

  return {
    statement_date: DATE_RE.test(raw.statement_date) ? raw.statement_date : String(raw.statement_date || ''),
    billing_period: String(raw.billing_period || ''),
    transactions: txns,
    excludedCount: 0,
    source,
    fileName,
  }
}

/** Mutates in place: guarantees the two rules that can be checked with certainty. */
export function applyDeterministicRules(txns: Transaction[]) {
  // Rule 1: any single charge over $300.
  for (const t of txns) {
    if (cents(t.amount) > OVER_LIMIT * 100) {
      t.is_suspicious = true
      if (t.suspicious_reason === 'None') t.suspicious_reason = 'Over $300'
    }
  }

  // Rule 2: identical cleaned merchant + exact amount. The earliest charge is
  // treated as the original; every repeat is flagged as a duplicate.
  const groups = new Map<string, Transaction[]>()
  for (const t of txns) {
    const key = `${merchantKey(t.merchant)}|${cents(t.amount)}`
    const list = groups.get(key)
    if (list) list.push(t)
    else groups.set(key, [t])
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue
    const ordered = [...list].sort((a, b) => a.date.localeCompare(b.date))
    for (const dup of ordered.slice(1)) {
      dup.is_suspicious = true
      if (dup.suspicious_reason === 'None' || dup.suspicious_reason === 'Over $300') {
        dup.suspicious_reason = 'Duplicate Charge'
      }
    }
  }
}
