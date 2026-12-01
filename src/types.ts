export const CATEGORIES = [
  'Dining',
  'Groceries',
  'Utilities',
  'Shopping',
  'Travel',
  'Subscriptions',
  'Uncategorized',
] as const

export type ModelCategory = (typeof CATEGORIES)[number]

/** "Other" only exists after the user picks "Etc / Other" in the review gate. */
export type Category = ModelCategory | 'Other'

export const SUSPICIOUS_REASONS = [
  'None',
  'Over $300',
  'Duplicate Charge',
  'Micro-Charge Test',
  'Rapid Split Charge',
  'Unusual Vendor',
] as const

export type SuspiciousReason = (typeof SUSPICIOUS_REASONS)[number]

/** Exact shape returned by Gemini (every field required by the response schema). */
export interface RawTransaction {
  id: string
  date: string
  merchant: string
  amount: number
  category: ModelCategory
  confidence_score: number
  needs_user_review: boolean
  is_suspicious: boolean
  suspicious_reason: SuspiciousReason
}

export interface RawStatement {
  statement_date: string
  billing_period: string
  transactions: RawTransaction[]
}

export interface Transaction extends Omit<RawTransaction, 'category'> {
  category: Category
  /** Suspicious charge the user has marked "Okay". Ignored for non-suspicious rows. */
  acknowledged: boolean
}

export interface Statement {
  statement_date: string
  billing_period: string
  transactions: Transaction[]
  /** Number of rows the user dropped as "Exclude / Exception". */
  excludedCount: number
  source: 'sample' | 'upload'
  fileName?: string
}

export type ReviewChoice =
  | 'Dining'
  | 'Groceries'
  | 'Utilities'
  | 'Shopping'
  | 'Travel'
  | 'Subscriptions'
  | 'Other'
  | 'Exclude'

export const REVIEW_OPTIONS: { value: ReviewChoice; label: string }[] = [
  { value: 'Dining', label: 'Dining' },
  { value: 'Groceries', label: 'Groceries' },
  { value: 'Utilities', label: 'Utilities' },
  { value: 'Shopping', label: 'Shopping' },
  { value: 'Travel', label: 'Travel' },
  { value: 'Subscriptions', label: 'Subscriptions' },
  { value: 'Other', label: 'Etc / Other' },
  { value: 'Exclude', label: 'Exclude / Exception' },
]

export const isApproved = (t: Transaction) => !t.is_suspicious || t.acknowledged
export const needsReview = (t: Transaction) =>
  t.needs_user_review || t.category === 'Uncategorized'
