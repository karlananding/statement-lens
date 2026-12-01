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

const MICRO_MAX = 2
const TRANSIT_RE =
  /\b(transit|metro|subway|railway|rail|bus|ferry|bart|mta|omny|clipper|ventra|septa|wmata|smartrip|caltrain|amtrak|path|marta|orca|presto|park(ing|mobile|whiz)?|paybyphone|meter|garage|toll|e-?z ?pass|fastrak|sunpass)\b/i

const isTransitOrParking = (t: Transaction) => t.category === 'Travel' || TRANSIT_RE.test(t.merchant)

/** Most specific first: a generic "Over $300" is replaced by a more specific rule. */
const RULE_PRIORITY: SuspiciousReason[] = ['Duplicate Charge', 'Rapid Split Charge', 'Micro-Charge Test', 'Over $300']

function groupBy(txns: Transaction[], key: (t: Transaction) => string) {
  const groups = new Map<string, Transaction[]>()
  for (const t of txns) {
    const k = key(t)
    const list = groups.get(k)
    if (list) list.push(t)
    else groups.set(k, [t])
  }
  return [...groups.values()]
}

/**
 * Mutates in place. Re-checks the rules that can be decided with certainty so
 * they hold even when the model misses them. Model flags are never removed; a
 * model reason other than "None" / "Over $300" (e.g. "Unusual Vendor") is kept.
 */
export function applyDeterministicRules(txns: Transaction[]) {
  const hits = new Map<Transaction, Set<SuspiciousReason>>()
  const hit = (t: Transaction, r: SuspiciousReason) => {
    const set = hits.get(t) ?? new Set<SuspiciousReason>()
    set.add(r)
    hits.set(t, set)
  }

  for (const t of txns) {
    // Over $300: any single charge above the limit.
    if (cents(t.amount) > OVER_LIMIT * 100) hit(t, 'Over $300')
    // Micro-Charge Test: $0.01 - $2.00, unless clearly transit / parking.
    if (cents(t.amount) > 0 && cents(t.amount) <= MICRO_MAX * 100 && !isTransitOrParking(t)) hit(t, 'Micro-Charge Test')
  }

  // Duplicate Charge: same cleaned merchant (case-insensitive) + exact amount.
  // The earliest charge is treated as the original and stays approved; every
  // repeat is flagged.
  for (const group of groupBy(txns, (t) => `${merchantKey(t.merchant)}|${cents(t.amount)}`)) {
    if (group.length < 2) continue
    const ordered = [...group].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    for (const dup of ordered.slice(1)) hit(dup, 'Duplicate Charge')
  }

  // Rapid Split Charge: 2+ charges at the same merchant on the same date, each
  // <= $300, whose combined total exceeds $300.
  for (const group of groupBy(txns, (t) => `${merchantKey(t.merchant)}|${t.date}`)) {
    const parts = group.filter((t) => cents(t.amount) <= OVER_LIMIT * 100)
    if (parts.length < 2) continue
    const sum = parts.reduce((s, t) => s + cents(t.amount), 0)
    if (sum > OVER_LIMIT * 100) for (const t of parts) hit(t, 'Rapid Split Charge')
  }

  for (const [t, reasons] of hits) {
    t.is_suspicious = true
    if (t.suspicious_reason === 'None' || t.suspicious_reason === 'Over $300') {
      t.suspicious_reason = RULE_PRIORITY.find((r) => reasons.has(r)) ?? t.suspicious_reason
    }
  }
}
