import { Hono } from 'hono'
import { runQuery } from '../lib/bigquery.js'
import { burnRateQuery } from '../lib/queries.js'
import type { BurnRateResponse } from '../types.js'

const app = new Hono()

interface BurnRateRow {
  date: string
  cost: number
}

app.get('/', async (c) => {
  const { query, params } = burnRateQuery()
  const rows = await runQuery<BurnRateRow>(query, params)

  const costByDay = rows.map((row) => ({
    date: row.date,
    cost: Number(row.cost),
  }))

  const last30DaysCost = costByDay.reduce((sum, d) => sum + d.cost, 0)

  const daysWithData = costByDay.length > 0 ? costByDay.length : 1
  const daily = last30DaysCost / Math.min(daysWithData, 30)
  const weekly = daily * 7
  const monthly = daily * 30

  // Use UTC for month calculations to match BigQuery DATE(start_time) semantics
  const now = new Date()
  const year = now.getUTCFullYear()
  const month = now.getUTCMonth()
  const dayOfMonth = now.getUTCDate()
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const remainingDays = daysInMonth - dayOfMonth
  const yearMonth = `${year}-${String(month + 1).padStart(2, '0')}`

  const spentThisMonth = costByDay
    .filter((d) => d.date.startsWith(yearMonth))
    .reduce((sum, d) => sum + d.cost, 0)
  const projectedMonthly = spentThisMonth + daily * remainingDays

  const response: BurnRateResponse = {
    daily,
    weekly,
    monthly,
    projectedMonthly,
    last30DaysCost,
    costByDay,
  }

  return c.json(response)
})

export default app
