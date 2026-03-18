import type { DateRangeFilter, Granularity } from '../types.js'
import { TABLE } from './bigquery.js'

// ── Query param builders ───────────────────────────────────────────────────

/**
 * Builds a reusable WHERE clause from common filters.
 * Column names match infra/bigquery/sessions_schema.json exactly.
 */
export function buildWhereClause(filter: DateRangeFilter): {
  where: string
  params: Record<string, unknown>
} {
  const conditions: string[] = []
  const params: Record<string, unknown> = {}

  if (filter.dateFrom) {
    conditions.push('start_time >= @dateFrom')
    params.dateFrom = filter.dateFrom
  }
  if (filter.dateTo) {
    conditions.push('start_time <= @dateTo')
    params.dateTo = filter.dateTo
  }
  if (filter.project) {
    conditions.push('project_name = @project')
    params.project = filter.project
  }
  if (filter.model) {
    conditions.push('EXISTS (SELECT 1 FROM UNNEST(models) m WHERE m.model = @model)')
    params.model = filter.model
  }
  if (filter.user) {
    conditions.push('user_name = @user')
    params.user = filter.user
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  return { where, params }
}

// ── Overview ───────────────────────────────────────────────────────────────

export function overviewQuery(filter: DateRangeFilter) {
  const { where, params } = buildWhereClause(filter)
  const query = `
    SELECT
      COUNT(*)                                    AS total_sessions,
      COALESCE(SUM(total_input_tokens), 0)
        + COALESCE(SUM(total_output_tokens), 0)   AS total_tokens,
      COALESCE(SUM(estimated_cost), 0)            AS total_cost
    FROM \`${TABLE}\`
    ${where}
  `
  return { query, params }
}

export function topProjectsQuery(filter: DateRangeFilter) {
  const { where, params } = buildWhereClause(filter)
  const query = `
    SELECT
      project_name                            AS name,
      COUNT(*)                                AS count,
      COALESCE(SUM(estimated_cost), 0)        AS total_cost
    FROM \`${TABLE}\`
    ${where}
    GROUP BY project_name
    ORDER BY count DESC
    LIMIT 10
  `
  return { query, params }
}

export function topModelsQuery(filter: DateRangeFilter) {
  const { where, params } = buildWhereClause(filter)
  const query = `
    SELECT
      m.model                                 AS name,
      COUNT(*)                                AS count,
      COALESCE(SUM(m.estimated_cost), 0)      AS total_cost
    FROM \`${TABLE}\`, UNNEST(models) AS m
    ${where}
    GROUP BY m.model
    ORDER BY count DESC
    LIMIT 10
  `
  return { query, params }
}

export function topToolsQuery(filter: DateRangeFilter) {
  const { where, params } = buildWhereClause(filter)
  const query = `
    SELECT
      t.name                                  AS name,
      SUM(t.count)                            AS count
    FROM \`${TABLE}\`, UNNEST(tools) AS t
    ${where}
    GROUP BY t.name
    ORDER BY count DESC
    LIMIT 10
  `
  return { query, params }
}

// ── Sessions ───────────────────────────────────────────────────────────────

export function sessionsCountQuery(filter: DateRangeFilter) {
  const { where, params } = buildWhereClause(filter)
  const query = `
    SELECT COUNT(*) AS total
    FROM \`${TABLE}\`
    ${where}
  `
  return { query, params }
}

export function sessionsListQuery(
  filter: DateRangeFilter,
  offset: number,
  limit: number,
) {
  const { where, params } = buildWhereClause(filter)
  const query = `
    SELECT
      session_id,
      project_name,
      git_branch,
      start_time,
      end_time,
      duration_ms,
      active_duration_ms,
      COALESCE(total_input_tokens, 0)            AS total_input_tokens,
      COALESCE(total_output_tokens, 0)           AS total_output_tokens,
      COALESCE(total_input_tokens, 0)
        + COALESCE(total_output_tokens, 0)       AS total_tokens,
      COALESCE(estimated_cost, 0)                AS estimated_cost,
      turn_count,
      user_message_count,
      models,
      version
    FROM \`${TABLE}\`
    ${where}
    ORDER BY start_time DESC
    LIMIT @limit
    OFFSET @offset
  `
  return {
    query,
    params: { ...params, limit, offset },
  }
}

// ── Timeline ───────────────────────────────────────────────────────────────

const GRANULARITY_TRUNC: Record<Granularity, string> = {
  daily: 'DAY',
  weekly: 'WEEK',
  monthly: 'MONTH',
}

export function timelineQuery(
  filter: DateRangeFilter,
  granularity: Granularity,
) {
  const { where, params } = buildWhereClause(filter)
  const trunc = GRANULARITY_TRUNC[granularity]
  const query = `
    SELECT
      CAST(DATE_TRUNC(DATE(start_time), ${trunc}) AS STRING) AS date,
      COUNT(*)                                               AS sessions,
      COALESCE(SUM(total_input_tokens), 0)
        + COALESCE(SUM(total_output_tokens), 0)              AS tokens,
      COALESCE(SUM(estimated_cost), 0)                       AS cost
    FROM \`${TABLE}\`
    ${where}
    GROUP BY date
    ORDER BY date ASC
  `
  return { query, params }
}

// ── Heatmap ────────────────────────────────────────────────────────────────

export function heatmapQuery() {
  const query = `
    SELECT
      CAST(DATE(start_time) AS STRING) AS date,
      COUNT(*)                          AS count,
      COALESCE(SUM(estimated_cost), 0)  AS cost
    FROM \`${TABLE}\`
    WHERE start_time >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 365 DAY)
    GROUP BY date
    ORDER BY date ASC
  `
  return { query, params: {} }
}

// ── Burn Rate ──────────────────────────────────────────────────────────────

export function burnRateQuery() {
  const query = `
    SELECT
      CAST(DATE(start_time) AS STRING) AS date,
      COALESCE(SUM(estimated_cost), 0) AS cost
    FROM \`${TABLE}\`
    WHERE start_time >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY)
    GROUP BY date
    ORDER BY date ASC
  `
  return { query, params: {} }
}

// ── Errors ─────────────────────────────────────────────────────────────────

export function errorsQuery(filter: DateRangeFilter) {
  const { where, params } = buildWhereClause(filter)
  const baseCondition = 'ARRAY_LENGTH(errors) > 0'
  const fullWhere = where
    ? `${where} AND ${baseCondition}`
    : `WHERE ${baseCondition}`
  const query = `
    SELECT
      e.type                            AS error_type,
      SUM(e.count)                      AS count,
      CAST(MAX(start_time) AS STRING)   AS last_seen,
      project_name
    FROM \`${TABLE}\`, UNNEST(errors) AS e
    ${fullWhere}
    GROUP BY e.type, project_name
    ORDER BY count DESC
    LIMIT 100
  `
  return { query, params }
}

export function errorsTotalQuery(filter: DateRangeFilter) {
  const { where, params } = buildWhereClause(filter)
  const baseCondition = 'ARRAY_LENGTH(errors) > 0'
  const fullWhere = where
    ? `${where} AND ${baseCondition}`
    : `WHERE ${baseCondition}`
  const query = `
    SELECT COUNT(*) AS total
    FROM \`${TABLE}\`
    ${fullWhere}
  `
  return { query, params }
}

// ── Models Detail ───────────────────────────────────────────────────────────

export function modelsDetailQuery(filter: DateRangeFilter) {
  const { where, params } = buildWhereClause(filter)
  const query = `
    SELECT
      m.model,
      COUNT(DISTINCT session_id)            AS session_count,
      SUM(m.input_tokens)                   AS total_input_tokens,
      SUM(m.output_tokens)                  AS total_output_tokens,
      SUM(m.cache_read_tokens)              AS total_cache_read_tokens,
      SUM(m.cache_creation_tokens)          AS total_cache_creation_tokens,
      SUM(m.call_count)                     AS total_call_count,
      SUM(m.estimated_cost)                 AS total_cost
    FROM \`${TABLE}\`, UNNEST(models) AS m
    ${where}
    GROUP BY m.model
    ORDER BY total_cost DESC
  `
  return { query, params }
}

// ── Tools Breakdown ─────────────────────────────────────────────────────────

function namedCountQuery(filter: DateRangeFilter, column: string) {
  const { where, params } = buildWhereClause(filter)
  const query = `
    SELECT
      t.name                                AS name,
      SUM(t.count)                          AS count
    FROM \`${TABLE}\`, UNNEST(${column}) AS t
    ${where}
    GROUP BY t.name
    ORDER BY count DESC
  `
  return { query, params }
}

export function toolsBreakdownQuery(filter: DateRangeFilter) {
  return namedCountQuery(filter, 'tools')
}

export function mcpToolsBreakdownQuery(filter: DateRangeFilter) {
  return namedCountQuery(filter, 'mcp_tools')
}

export function skillsBreakdownQuery(filter: DateRangeFilter) {
  return namedCountQuery(filter, 'skills')
}

export function subagentsBreakdownQuery(filter: DateRangeFilter) {
  const { where, params } = buildWhereClause(filter)
  const query = `
    SELECT
      sa.agent_type                         AS agent_type,
      COUNT(*)                              AS count,
      SUM(sa.estimated_cost)                AS total_cost
    FROM \`${TABLE}\`, UNNEST(subagents) AS sa
    ${where}
    GROUP BY sa.agent_type
    ORDER BY count DESC
  `
  return { query, params }
}

// ── Users ──────────────────────────────────────────────────────────────────

export function usersQuery(filter: DateRangeFilter) {
  const { where, params } = buildWhereClause(filter)
  const query = `
    WITH base AS (
      SELECT
        COALESCE(user_name, 'unknown') AS uname,
        project_name,
        total_input_tokens,
        total_output_tokens,
        estimated_cost,
        start_time
      FROM \`${TABLE}\`
      ${where}
    ),
    user_stats AS (
      SELECT
        uname,
        COUNT(*)                                    AS total_sessions,
        COALESCE(SUM(total_input_tokens), 0)
          + COALESCE(SUM(total_output_tokens), 0)   AS total_tokens,
        COALESCE(SUM(estimated_cost), 0)            AS total_cost,
        CAST(MAX(start_time) AS STRING)             AS last_active_at
      FROM base
      GROUP BY uname
    ),
    user_top_project AS (
      SELECT
        uname,
        project_name,
        ROW_NUMBER() OVER (PARTITION BY uname ORDER BY COUNT(*) DESC) AS rn
      FROM base
      GROUP BY uname, project_name
    )
    SELECT
      s.uname                                       AS user_name,
      s.total_sessions,
      s.total_tokens,
      s.total_cost,
      s.last_active_at,
      p.project_name                                AS top_project
    FROM user_stats s
    LEFT JOIN user_top_project p
      ON s.uname = p.uname AND p.rn = 1
    ORDER BY s.total_cost DESC
  `
  return { query, params }
}
