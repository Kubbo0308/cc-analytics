import { Hono } from 'hono'
import { runQuery } from '../lib/bigquery.js'
import { extractDateRangeFilter, toIsoString } from '../lib/params.js'
import { sessionsListQuery } from '../lib/queries.js'

const app = new Hono()

interface ExportRow {
  session_id: string
  project_name: string
  git_branch: string | null
  start_time: { value: string } | string
  end_time: { value: string } | string | null
  duration_ms: number
  active_duration_ms: number
  total_input_tokens: number
  total_output_tokens: number
  total_tokens: number
  estimated_cost: number
  turn_count: number
  user_message_count: number
  version: string | null
}

const CSV_HEADERS = [
  'session_id',
  'project_name',
  'start_time',
  'end_time',
  'duration_ms',
  'input_tokens',
  'output_tokens',
  'total_tokens',
  'estimated_cost',
  'turn_count',
  'version',
]

function escapeCell(value: string | number | null): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Produce a safe ASCII-only date string (YYYY-MM-DD) for use in HTTP headers.
 */
function safeExportDate(): string {
  const raw = new Date().toISOString().slice(0, 10)
  return raw.replace(/[^0-9-]/g, '')
}

app.get('/', async (c) => {
  const filter = extractDateRangeFilter(c)

  const EXPORT_LIMIT = 10_000
  const { query, params } = sessionsListQuery(filter, 0, EXPORT_LIMIT)
  const rows = await runQuery<ExportRow>(query, params)

  const lines: string[] = [CSV_HEADERS.join(',')]

  for (const row of rows) {
    const cells = [
      escapeCell(row.session_id),
      escapeCell(row.project_name),
      escapeCell(toIsoString(row.start_time)),
      escapeCell(toIsoString(row.end_time)),
      escapeCell(Number(row.duration_ms)),
      escapeCell(Number(row.total_input_tokens)),
      escapeCell(Number(row.total_output_tokens)),
      escapeCell(Number(row.total_tokens)),
      escapeCell(Number(row.estimated_cost)),
      escapeCell(Number(row.turn_count)),
      escapeCell(row.version),
    ]
    lines.push(cells.join(','))
  }

  const csv = lines.join('\n')
  const filename = `cc-analytics-sessions-${safeExportDate()}.csv`

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
})

export default app
