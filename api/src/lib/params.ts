import type { Context } from 'hono'
import type { DateRangeFilter } from '../types.js'

/** Extract common date/project/model filter from query params. */
export function extractDateRangeFilter(c: Context): DateRangeFilter {
  return {
    dateFrom: c.req.query('dateFrom'),
    dateTo: c.req.query('dateTo'),
    project: c.req.query('project'),
    model: c.req.query('model'),
    user: c.req.query('user'),
  }
}

/**
 * BigQuery TIMESTAMP fields come back as either `{ value: string }` or
 * a plain ISO string depending on the client configuration. This helper
 * normalises both shapes to a string (or null).
 */
export function toIsoString(val: { value: string } | string | null | undefined): string | null {
  if (val === null || val === undefined) return null
  if (typeof val === 'object' && 'value' in val) return val.value
  return val
}
