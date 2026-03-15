import { Hono } from 'hono'
import { runQuery } from '../lib/bigquery.js'
import { extractDateRangeFilter } from '../lib/params.js'
import {
  mcpToolsBreakdownQuery,
  skillsBreakdownQuery,
  subagentsBreakdownQuery,
  toolsBreakdownQuery,
} from '../lib/queries.js'
import type {
  SubagentUsageEntry,
  ToolsBreakdownResponse,
  ToolUsageEntry,
} from '../types.js'

const app = new Hono()

interface ToolUsageRow {
  name: string
  count: number
}

interface SubagentUsageRow {
  agent_type: string
  count: number
  total_cost: number
}

app.get('/', async (c) => {
  const filter = extractDateRangeFilter(c)

  const tQ = toolsBreakdownQuery(filter)
  const mQ = mcpToolsBreakdownQuery(filter)
  const sQ = skillsBreakdownQuery(filter)
  const saQ = subagentsBreakdownQuery(filter)

  const [toolRows, mcpToolRows, skillRows, subagentRows] = await Promise.all([
    runQuery<ToolUsageRow>(tQ.query, tQ.params),
    runQuery<ToolUsageRow>(mQ.query, mQ.params),
    runQuery<ToolUsageRow>(sQ.query, sQ.params),
    runQuery<SubagentUsageRow>(saQ.query, saQ.params),
  ])

  const toToolEntry = (row: ToolUsageRow): ToolUsageEntry => ({
    name: row.name,
    count: Number(row.count),
  })

  const subagents: SubagentUsageEntry[] = subagentRows.map((row) => ({
    agentType: row.agent_type,
    count: Number(row.count),
    totalCost: Number(row.total_cost),
  }))

  const response: ToolsBreakdownResponse = {
    tools: toolRows.map(toToolEntry),
    mcpTools: mcpToolRows.map(toToolEntry),
    skills: skillRows.map(toToolEntry),
    subagents,
  }

  return c.json(response)
})

export default app
