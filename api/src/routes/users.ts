import { Hono } from 'hono'
import { runQuery } from '../lib/bigquery.js'
import { extractDateRangeFilter } from '../lib/params.js'
import { usersQuery } from '../lib/queries.js'
import { toIsoString } from '../lib/params.js'
import type { UserSummary, UsersResponse } from '../types.js'

const app = new Hono()

interface UserRow {
  user_name: string
  total_sessions: number
  total_tokens: number
  total_cost: number
  last_active_at: { value: string } | string
  top_project: string | null
}

app.get('/', async (c) => {
  const filter = extractDateRangeFilter(c)
  const uQ = usersQuery(filter)
  const rows = await runQuery<UserRow>(uQ.query, uQ.params)

  const users: UserSummary[] = rows.map((row) => ({
    userName: row.user_name,
    totalSessions: Number(row.total_sessions),
    totalTokens: Number(row.total_tokens),
    totalCost: Number(row.total_cost),
    lastActiveAt: toIsoString(row.last_active_at) ?? '',
    topProject: row.top_project,
  }))

  const response: UsersResponse = { users }
  return c.json(response)
})

export default app
