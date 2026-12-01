import type { RawStatement, RawTransaction } from '../types'

type Row = [
  date: string,
  merchant: string,
  amount: number,
  category: RawTransaction['category'],
  confidence: number,
  reason?: RawTransaction['suspicious_reason'],
]

// Fictional November 2026 statement used by "Try Sample Statement".
// Contains: normal purchases, 2 ambiguous merchants (needs review), 1 charge
// over $300, 1 duplicate charge and 1 $1.00 micro-charge test.
const rows: Row[] = [
  ['2026-11-01', 'Whole Foods Market', 84.32, 'Groceries', 0.98],
  ['2026-11-02', 'Blue Bottle Coffee', 6.75, 'Dining', 0.96],
  ['2026-11-03', 'Netflix', 15.49, 'Subscriptions', 0.99],
  ['2026-11-04', 'PG&E', 128.4, 'Utilities', 0.97],
  ['2026-11-05', 'Chipotle', 14.85, 'Dining', 0.97],
  ['2026-11-06', 'SP Digital Svcs', 47.0, 'Uncategorized', 0.52],
  ['2026-11-07', 'Amazon', 67.23, 'Shopping', 0.93],
  ['2026-11-08', 'Uber', 23.4, 'Travel', 0.91],
  ['2026-11-09', 'Delta Air Lines', 412.6, 'Travel', 0.98, 'Over $300'],
  ['2026-11-10', "Trader Joe's", 52.18, 'Groceries', 0.98],
  ['2026-11-11', 'Spotify', 11.99, 'Subscriptions', 0.99],
  ['2026-11-12', 'VRFY Payments', 1.0, 'Shopping', 0.83, 'Micro-Charge Test'],
  ['2026-11-13', 'Target', 43.1, 'Shopping', 0.95],
  ['2026-11-14', 'Comcast Xfinity', 89.99, 'Utilities', 0.96],
  ['2026-11-15', 'MKT Holdings', 128.75, 'Shopping', 0.61],
  ['2026-11-17', 'Sweetgreen', 18.6, 'Dining', 0.95],
  ['2026-11-18', 'DoorDash', 32.47, 'Dining', 0.94],
  ['2026-11-19', 'DoorDash', 32.47, 'Dining', 0.94, 'Duplicate Charge'],
  ['2026-11-21', 'Safeway', 71.06, 'Groceries', 0.97],
  ['2026-11-23', 'Marriott', 236.8, 'Travel', 0.96],
  ['2026-11-25', 'Apple iCloud', 2.99, 'Subscriptions', 0.97],
  ['2026-11-26', 'Olive Garden', 58.2, 'Dining', 0.96],
  ['2026-11-28', 'Best Buy', 149.99, 'Shopping', 0.95],
]

export const SAMPLE_STATEMENT: RawStatement = {
  statement_date: '2026-11-30',
  billing_period: 'Nov 1 - Nov 30, 2026',
  transactions: rows.map(([date, merchant, amount, category, confidence, reason], i) => ({
    id: `sample-${String(i + 1).padStart(2, '0')}`,
    date,
    merchant,
    amount,
    category,
    confidence_score: confidence,
    needs_user_review: confidence < 0.8 || category === 'Uncategorized',
    is_suspicious: Boolean(reason),
    suspicious_reason: reason ?? 'None',
  })),
}
