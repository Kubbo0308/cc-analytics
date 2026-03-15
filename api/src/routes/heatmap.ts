import { Hono } from 'hono'
import { runQuery } from '../lib/bigquery.js'
import { heatmapQuery } from '../lib/queries.js'
import type { HeatmapEntry } from '../types.js'

const app = new Hono()

interface HeatmapRow {
  date: string
  count: number
  cost: number
}

app.get('/', async (c) => {
  const { query, params } = heatmapQuery()
  const rows = await runQuery<HeatmapRow>(query, params)

  const data: HeatmapEntry[] = rows.map((row) => ({
    date: row.date,
    count: Number(row.count),
    cost: Number(row.cost),
  }))

  return c.json(data)
})

export default app
