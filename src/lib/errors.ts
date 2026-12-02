/** Portfolio-demo limits for a single statement. */
export const LIMITS = {
  maxBytes: 10 * 1024 * 1024, // 10 MB
  maxPages: 15,
  maxChars: 60_000, // extracted text actually sent to Gemini
} as const

export type CapacityReason = 'size' | 'pages' | 'chars' | 'timeout' | 'tokens'

/**
 * Thrown when a statement is larger than this browser demo is built for.
 * The UI shows a friendly "Statement Exceeds Portfolio Demo Capacity" banner
 * (with a one-click sample fallback) instead of a raw technical error.
 */
export class CapacityError extends Error {
  readonly reason: CapacityReason
  readonly detail: string

  constructor(reason: CapacityReason, detail: string) {
    super(`Statement exceeds portfolio demo capacity (${detail})`)
    this.name = 'CapacityError'
    this.reason = reason
    this.detail = detail
  }
}
