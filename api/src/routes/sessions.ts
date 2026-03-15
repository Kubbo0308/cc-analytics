import { Hono } from 'hono'
import { runQuery } from '../lib/bigquery.js'
import { extractDateRangeFilter, toIsoString } from '../lib/params.js'
import { sessionsCountQuery, sessionsListQuery } from '../lib/queries.js'
import type {
  ModelUsageEntry,
  Session,
  SessionsResponse,
} from '../types.js'

const app = new Hono()

interface ModelRow {
  model: string
  input_tokens: number
  output_tokens: number
  cache_creation_tokens: number
  cache_read_tokens: number
  call_count: number
  estimated_cost: number
}

interface SessionRow {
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
  models: ModelRow[]
  version: string | null
}

interface CountRow {
  total: number
}

app.get('/', async (c) => {
  const filter = extractDateRangeFilter(c)

  const page = Math.max(1, Number(c.req.query('page') ?? 1))
  const limit = Math.min(200, Math.max(1, Number(c.req.query('limit') ?? 50)))
  const offset = (page - 1) * limit

  const countQ = sessionsCountQuery(filter)
  const listQ = sessionsListQuery(filter, offset, limit)

  const [countRows, sessionRows] = await Promise.all([
    runQuery<CountRow>(countQ.query, countQ.params),
    runQuery<SessionRow>(listQ.query, listQ.params),
  ])

  const total = Number(countRows[0]?.total ?? 0)
  const totalPages = Math.ceil(total / limit)

  const sessions: Session[] = sessionRows.map((row) => {
    const models: ModelUsageEntry[] = (row.models ?? []).map((m) => ({
      model: m.model,
      input_tokens: Number(m.input_tokens),
      output_tokens: Number(m.output_tokens),
      cache_creation_tokens: Number(m.cache_creation_tokens),
      cache_read_tokens: Number(m.cache_read_tokens),
      call_count: Number(m.call_count),
      estimated_cost: Number(m.estimated_cost),
    }))

    return {
      sessionId: row.session_id,
      projectName: row.project_name,
      gitBranch: row.git_branch,
      startTime: toIsoString(row.start_time) ?? '',
      endTime: toIsoString(row.end_time),
      durationMs: Number(row.duration_ms),
      activeDurationMs: Number(row.active_duration_ms),
      totalInputTokens: Number(row.total_input_tokens),
      totalOutputTokens: Number(row.total_output_tokens),
      totalTokens: Number(row.total_tokens),
      estimatedCost: Number(row.estimated_cost),
      turnCount: Number(row.turn_count),
      userMessageCount: Number(row.user_message_count),
      models,
      version: row.version,
    }
  })

  const response: SessionsResponse = { sessions, total, page, totalPages }
  return c.json(response)
})

export default app
