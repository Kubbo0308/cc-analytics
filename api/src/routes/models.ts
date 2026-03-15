import { Hono } from 'hono'
import { runQuery } from '../lib/bigquery.js'
import { extractDateRangeFilter } from '../lib/params.js'
import { modelsDetailQuery } from '../lib/queries.js'
import type { ModelDetail, ModelsResponse } from '../types.js'

const app = new Hono()

interface ModelDetailRow {
  model: string
  session_count: number
  total_input_tokens: number
  total_output_tokens: number
  total_cache_read_tokens: number
  total_cache_creation_tokens: number
  total_call_count: number
  total_cost: number
}

app.get('/', async (c) => {
  const filter = extractDateRangeFilter(c)

  const q = modelsDetailQuery(filter)
  const rows = await runQuery<ModelDetailRow>(q.query, q.params)

  const models: ModelDetail[] = rows.map((row) => ({
    model: row.model,
    sessionCount: Number(row.session_count),
    totalInputTokens: Number(row.total_input_tokens),
    totalOutputTokens: Number(row.total_output_tokens),
    totalCacheReadTokens: Number(row.total_cache_read_tokens),
    totalCacheCreationTokens: Number(row.total_cache_creation_tokens),
    totalCallCount: Number(row.total_call_count),
    totalCost: Number(row.total_cost),
  }))

  const response: ModelsResponse = { models }
  return c.json(response)
})

export default app
