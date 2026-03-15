import { Hono } from 'hono'
import { runQuery } from '../lib/bigquery.js'
import { extractDateRangeFilter } from '../lib/params.js'
import {
  overviewQuery,
  topModelsQuery,
  topProjectsQuery,
  topToolsQuery,
} from '../lib/queries.js'
import type { OverviewStats, TopEntry } from '../types.js'

const app = new Hono()

interface OverviewRow {
  total_sessions: number
  total_tokens: number
  total_cost: number
}

interface TopRow {
  name: string
  count: number
  total_cost: number
}

app.get('/', async (c) => {
  const filter = extractDateRangeFilter(c)

  const oQ = overviewQuery(filter)
  const pQ = topProjectsQuery(filter)
  const mQ = topModelsQuery(filter)
  const tQ = topToolsQuery(filter)

  const [overviewRows, projectRows, modelRows, toolRows] = await Promise.all([
    runQuery<OverviewRow>(oQ.query, oQ.params),
    runQuery<TopRow>(pQ.query, pQ.params),
    runQuery<TopRow>(mQ.query, mQ.params),
    runQuery<TopRow>(tQ.query, tQ.params),
  ])

  const overview = overviewRows[0] ?? {
    total_sessions: 0,
    total_tokens: 0,
    total_cost: 0,
  }

  const toTopEntry = (row: TopRow): TopEntry => ({
    name: row.name,
    count: Number(row.count),
    totalCost: Number(row.total_cost),
  })

  const response: OverviewStats = {
    totalSessions: Number(overview.total_sessions),
    totalTokens: Number(overview.total_tokens),
    totalCost: Number(overview.total_cost),
    topProjects: projectRows.map(toTopEntry),
    topModels: modelRows.map(toTopEntry),
    topTools: toolRows.map(toTopEntry),
  }

  return c.json(response)
})

export default app
