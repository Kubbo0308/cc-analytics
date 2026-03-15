import { Hono } from 'hono'
import { runQuery } from '../lib/bigquery.js'
import { extractDateRangeFilter } from '../lib/params.js'
import { timelineQuery } from '../lib/queries.js'
import type {
  Granularity,
  TimelinePoint,
  TimelineResponse,
} from '../types.js'

const app = new Hono()

const VALID_GRANULARITIES: Granularity[] = ['daily', 'weekly', 'monthly']

function isGranularity(value: string): value is Granularity {
  return (VALID_GRANULARITIES as string[]).includes(value)
}

interface TimelineRow {
  date: string
  sessions: number
  tokens: number
  cost: number
}

app.get('/', async (c) => {
  const filter = extractDateRangeFilter(c)

  const rawGranularity = c.req.query('granularity') ?? 'daily'
  const granularity: Granularity = isGranularity(rawGranularity)
    ? rawGranularity
    : 'daily'

  const { query, params } = timelineQuery(filter, granularity)
  const rows = await runQuery<TimelineRow>(query, params)

  const data: TimelinePoint[] = rows.map((row) => ({
    date: row.date,
    sessions: Number(row.sessions),
    tokens: Number(row.tokens),
    cost: Number(row.cost),
  }))

  const response: TimelineResponse = { granularity, data }
  return c.json(response)
})

export default app
