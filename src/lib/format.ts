import type { Category, SuspiciousReason } from '../types'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const money = (n: number) => usd.format(n)

/** "2026-11-09" -> "Nov 9" without timezone drift. */
export function shortDate(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return iso
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${months[Number(m[2]) - 1]} ${Number(m[3])}`
}

export const CATEGORY_COLORS: Record<Category, string> = {
  Dining: '#E0703A',
  Groceries: '#2F9E6E',
  Utilities: '#3F6FD8',
  Shopping: '#C24C93',
  Travel: '#1A9BB0',
  Subscriptions: '#7E5FD0',
  Other: '#8C8273',
  Uncategorized: '#B5AEA3',
}

export const CATEGORY_LABEL = (c: Category) => (c === 'Other' ? 'Etc / Other' : c)

export const REASON_STYLES: Record<SuspiciousReason, string> = {
  None: 'bg-slate-100 text-slate-600 ring-slate-200',
  'Over $300': 'bg-amber-50 text-amber-800 ring-amber-200',
  'Duplicate Charge': 'bg-red-50 text-red-700 ring-red-200',
  'Micro-Charge Test': 'bg-violet-50 text-violet-700 ring-violet-200',
  'Rapid Split Charge': 'bg-orange-50 text-orange-700 ring-orange-200',
  'Unusual Vendor': 'bg-rose-50 text-rose-700 ring-rose-200',
}
