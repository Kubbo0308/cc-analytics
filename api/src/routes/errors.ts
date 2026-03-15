import { Hono } from 'hono'
import { runQuery } from '../lib/bigquery.js'
import { extractDateRangeFilter } from '../lib/params.js'
import { errorsQuery, errorsTotalQuery } from '../lib/queries.js'
import type { ErrorEntry, ErrorsResponse } from '../types.js'

const app = new Hono()

interface ErrorRow {
  error_type: string
  count: number
  last_seen: string
  project_name: string
}

interface TotalRow {
  total: number
}

app.get('/', async (c) => {
  const filter = extractDateRangeFilter(c)

  const totQ = errorsTotalQuery(filter)
  const errQ = errorsQuery(filter)

  const [totalRows, errorRows] = await Promise.all([
    runQuery<TotalRow>(totQ.query, totQ.params),
    runQuery<ErrorRow>(errQ.query, errQ.params),
  ])

  const errors: ErrorEntry[] = errorRows.map((row) => ({
    errorType: row.error_type,
    count: Number(row.count),
    lastSeen: row.last_seen,
    project: row.project_name,
  }))

  const response: ErrorsResponse = {
    total: Number(totalRows[0]?.total ?? 0),
    errors,
  }

  return c.json(response)
})

export default app
