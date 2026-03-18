import { BigQuery } from '@google-cloud/bigquery'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { discoverAllTranscripts, parseTranscript, type ParsedSession } from './parser.js'

const STATE_DIR = join(homedir(), '.cc-analytics', 'data')
const STATE_FILE = join(STATE_DIR, 'sync-state.json')

interface SyncState {
  /** Map of file path -> last synced mtime (ISO string) */
  synced: Record<string, string>
  lastSyncAt: string
}

function loadSyncState(): SyncState {
  mkdirSync(STATE_DIR, { recursive: true })
  if (!existsSync(STATE_FILE)) {
    return { synced: {}, lastSyncAt: '' }
  }
  return JSON.parse(readFileSync(STATE_FILE, 'utf-8')) as SyncState
}

function saveSyncState(state: SyncState): void {
  mkdirSync(STATE_DIR, { recursive: true })
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8')
}

/** Convert a ParsedSession to a BigQuery row matching sessions_schema.json */
function toBigQueryRow(session: ParsedSession): Record<string, unknown> {
  return {
    session_id: session.sessionId,
    user_name: session.userName,
    project_path: session.projectPath,
    project_name: session.projectName,
    git_branch: session.gitBranch,
    start_time: session.startTime,
    end_time: session.endTime,
    duration_ms: session.durationMs,
    active_duration_ms: session.activeDurationMs,
    avg_response_latency_ms: session.avgResponseLatencyMs,
    version: session.version,
    total_input_tokens: session.totalInputTokens,
    total_output_tokens: session.totalOutputTokens,
    total_cache_creation_tokens: session.totalCacheCreationTokens,
    total_cache_read_tokens: session.totalCacheReadTokens,
    estimated_cost: session.estimatedCost,
    turn_count: session.turnCount,
    user_message_count: session.userMessageCount,
    models: session.models.map((m) => ({
      model: m.model,
      input_tokens: m.inputTokens,
      output_tokens: m.outputTokens,
      cache_creation_tokens: m.cacheCreationTokens,
      cache_read_tokens: m.cacheReadTokens,
      call_count: m.callCount,
      estimated_cost: m.estimatedCost,
    })),
    tools: session.tools.map((t) => ({ name: t.name, count: t.count })),
    mcp_tools: session.mcpTools.map((t) => ({ name: t.name, count: t.count })),
    skills: session.skills.map((s) => ({ name: s.name, count: s.count })),
    subagents: session.subagents.map((sa) => ({
      agent_id: sa.agentId,
      agent_type: sa.agentType,
      description: sa.description,
      model: sa.model,
      estimated_cost: sa.estimatedCost,
    })),
    errors: session.errors.map((e) => ({
      type: e.type,
      tool_name: e.toolName,
      count: e.count,
      message: e.message,
    })),
    synced_at: new Date().toISOString(),
  }
}

export interface SyncOptions {
  projectId?: string
  dataset?: string
  userName?: string
  projectFilter?: string
  dryRun?: boolean
  force?: boolean
}

export interface SyncResult {
  totalFiles: number
  newFiles: number
  parsed: number
  synced: number
  errors: string[]
}

/** Sync transcript data to BigQuery */
export async function syncTranscripts(options: SyncOptions = {}): Promise<SyncResult> {
  const projectId = options.projectId ?? process.env.GCP_PROJECT_ID
  const dataset = options.dataset ?? process.env.BQ_DATASET ?? 'cc_analytics'
  const userName = options.userName ?? process.env.CC_USER_NAME ?? process.env.USER ?? 'unknown'

  if (!projectId && !options.dryRun) {
    throw new Error('GCP_PROJECT_ID is required (set env var or pass --project-id)')
  }

  const result: SyncResult = { totalFiles: 0, newFiles: 0, parsed: 0, synced: 0, errors: [] }

  // Discover transcripts
  const transcripts = discoverAllTranscripts({ projectFilter: options.projectFilter })
  result.totalFiles = transcripts.length

  if (transcripts.length === 0) {
    return result
  }

  // Load sync state to find new/changed files
  const state = loadSyncState()
  const filesToSync = options.force
    ? transcripts
    : transcripts.filter((f) => {
        try {
          const { statSync } = require('node:fs')
          const mtime = statSync(f).mtime.toISOString()
          return !state.synced[f] || state.synced[f] !== mtime
        } catch {
          return true
        }
      })

  result.newFiles = filesToSync.length

  if (filesToSync.length === 0) {
    console.log('No new transcripts to sync.')
    return result
  }

  // Parse all new files
  const sessions: ParsedSession[] = []
  for (const file of filesToSync) {
    try {
      const session = parseTranscript(file, userName)
      if (session && session.turnCount > 0) {
        sessions.push(session)
        result.parsed++
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      result.errors.push(`Parse error in ${file}: ${msg}`)
    }
  }

  if (options.dryRun) {
    console.log(`[dry-run] Would sync ${sessions.length} sessions to BigQuery`)
    for (const s of sessions.slice(0, 5)) {
      console.log(`  - ${s.projectName}: ${s.turnCount} turns, ${s.models.length} models, cost: $${s.estimatedCost.toFixed(4)}`)
    }
    return result
  }

  if (sessions.length === 0) {
    return result
  }

  // Insert into BigQuery
  const bq = new BigQuery({ projectId })
  const table = bq.dataset(dataset).table('sessions')
  const rows = sessions.map(toBigQueryRow)

  // Insert in batches of 500
  const BATCH_SIZE = 500
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE)
    try {
      await table.insert(batch, { skipInvalidRows: true, ignoreUnknownValues: true })
      result.synced += batch.length
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      result.errors.push(`BigQuery insert error (batch ${i}): ${msg}`)
    }
  }

  // Update sync state
  const { statSync: fsStat } = await import('node:fs')
  for (const file of filesToSync) {
    try {
      state.synced[file] = fsStat(file).mtime.toISOString()
    } catch {
      // Skip
    }
  }
  state.lastSyncAt = new Date().toISOString()
  saveSyncState(state)

  return result
}
