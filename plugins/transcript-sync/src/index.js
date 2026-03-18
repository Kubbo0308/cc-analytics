/**
 * transcript-sync plugin for cc-analytics
 *
 * Parses Claude Code JSONL transcripts and syncs session data to BigQuery.
 * Install via: cc-analytics plugin add <github-url-of-this-repo>
 *
 * Cron schedule: every 30 minutes (configurable in plugin.json)
 */

import { BigQuery } from '@google-cloud/bigquery'
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { globSync } from 'glob'

// ── Cost Pricing ─────────────────────────────────────────────────────────────

const MODEL_PRICING = {
  'claude-opus-4-6': { input: 15, output: 75, cacheRead: 1.5, cacheCreation: 18.75 },
  'claude-sonnet-4-6': { input: 3, output: 15, cacheRead: 0.3, cacheCreation: 3.75 },
  'claude-haiku-4-5': { input: 0.8, output: 4, cacheRead: 0.08, cacheCreation: 1 },
  default: { input: 3, output: 15, cacheRead: 0.3, cacheCreation: 3.75 },
}

function estimateCost(model, tokens) {
  const pricing = MODEL_PRICING[model] ?? MODEL_PRICING.default
  return (
    (tokens.input * pricing.input +
      tokens.output * pricing.output +
      tokens.cacheRead * pricing.cacheRead +
      tokens.cacheCreation * pricing.cacheCreation) / 1_000_000
  )
}

// ── Transcript Parser ────────────────────────────────────────────────────────

function parseTranscript(filePath, userName) {
  const raw = readFileSync(filePath, 'utf-8')
  const lines = raw.split('\n').filter((l) => l.trim())
  if (lines.length === 0) return null

  const messages = []
  for (const line of lines) {
    try { messages.push(JSON.parse(line)) } catch { /* skip */ }
  }
  if (messages.length === 0) return null

  const firstMsg = messages[0]
  const lastMsg = messages[messages.length - 1]
  const sessionId = firstMsg.sessionId ?? basename(filePath, '.jsonl')
  const version = messages.find((m) => m.version)?.version ?? null
  const cwd = messages.find((m) => m.cwd)?.cwd ?? ''
  const projectName = cwd ? cwd.split('/').filter(Boolean).pop() ?? 'unknown' : 'unknown'
  const startTime = firstMsg.timestamp ?? new Date().toISOString()
  const endTime = lastMsg.timestamp ?? null

  let turnCount = 0, userMessageCount = 0
  const toolCounts = new Map(), mcpToolCounts = new Map(), skillCounts = new Map()
  const subagentMap = new Map(), modelMap = new Map(), errorMap = new Map()
  let totalInput = 0, totalOutput = 0, totalCacheCreation = 0, totalCacheRead = 0

  for (const msg of messages) {
    if (msg.role === 'user' || msg.message?.role === 'user') userMessageCount++
    if (msg.role === 'assistant' || msg.message?.role === 'assistant') {
      turnCount++
      const usage = msg.message?.usage
      const model = msg.message?.model ?? 'unknown'
      if (usage) {
        const inp = usage.input_tokens ?? 0
        const out = usage.output_tokens ?? 0
        const cc = usage.cache_creation_input_tokens ?? 0
        const cr = usage.cache_read_input_tokens ?? 0
        totalInput += inp; totalOutput += out; totalCacheCreation += cc; totalCacheRead += cr
        const ex = modelMap.get(model) ?? { input: 0, output: 0, cacheRead: 0, cacheCreation: 0, calls: 0 }
        ex.input += inp; ex.output += out; ex.cacheRead += cr; ex.cacheCreation += cc; ex.calls++
        modelMap.set(model, ex)
      }
      for (const block of (msg.message?.content ?? [])) {
        if (block.type === 'tool_use' && block.name) {
          if (block.name === 'Skill') skillCounts.set(block.input?.skill ?? 'unknown', (skillCounts.get(block.input?.skill ?? 'unknown') ?? 0) + 1)
          else if (block.name === 'Agent') {
            const t = block.input?.subagent_type ?? 'general-purpose'
            if (!subagentMap.has(t)) subagentMap.set(t, { agent_type: t, description: block.input?.description ?? null, model: block.input?.model ?? null, estimated_cost: 0 })
          }
          else if (block.name.includes('__')) mcpToolCounts.set(block.name, (mcpToolCounts.get(block.name) ?? 0) + 1)
          else toolCounts.set(block.name, (toolCounts.get(block.name) ?? 0) + 1)
        }
      }
    }
    if (msg.type === 'tool_result' && msg.error) {
      const key = `${msg.error}:${msg.tool_name ?? ''}`
      const ex = errorMap.get(key)
      if (ex) ex.count++; else errorMap.set(key, { type: String(msg.error).slice(0, 100), tool_name: msg.tool_name ?? null, count: 1, message: String(msg.error).slice(0, 200) })
    }
  }

  const start = new Date(startTime).getTime()
  const end = endTime ? new Date(endTime).getTime() : Date.now()
  const models = Array.from(modelMap.entries()).map(([model, s]) => ({
    model, input_tokens: s.input, output_tokens: s.output, cache_creation_tokens: s.cacheCreation, cache_read_tokens: s.cacheRead, call_count: s.calls, estimated_cost: estimateCost(model, s)
  }))
  const totalCost = models.reduce((sum, m) => sum + m.estimated_cost, 0)

  return {
    session_id: sessionId, user_name: userName, project_path: cwd, project_name: projectName,
    git_branch: null, start_time: startTime, end_time: endTime,
    duration_ms: Math.max(0, end - start), active_duration_ms: 0, avg_response_latency_ms: null,
    version, total_input_tokens: totalInput, total_output_tokens: totalOutput,
    total_cache_creation_tokens: totalCacheCreation, total_cache_read_tokens: totalCacheRead,
    estimated_cost: totalCost, turn_count: turnCount, user_message_count: userMessageCount,
    models,
    tools: Array.from(toolCounts.entries()).map(([name, count]) => ({ name, count })),
    mcp_tools: Array.from(mcpToolCounts.entries()).map(([name, count]) => ({ name, count })),
    skills: Array.from(skillCounts.entries()).map(([name, count]) => ({ name, count })),
    subagents: Array.from(subagentMap.values()),
    errors: Array.from(errorMap.values()),
    synced_at: new Date().toISOString(),
  }
}

// ── Plugin Runtime ───────────────────────────────────────────────────────────

export default {
  async run(context) {
    const { config, dataDir, logFn } = context
    const dataset = config.dataset ?? process.env.BQ_DATASET ?? 'cc_analytics'
    const userName = config.userName ?? process.env.CC_USER_NAME ?? process.env.USER ?? 'unknown'
    const projectFilter = config.projectFilter ?? undefined

    // State management
    mkdirSync(dataDir, { recursive: true })
    const stateFile = join(dataDir, 'sync-state.json')
    const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf-8')) : { synced: {} }

    // Discover transcripts
    const claudeDir = join(homedir(), '.claude', 'projects')
    if (!existsSync(claudeDir)) {
      return { success: true, recordsSynced: 0, message: 'No Claude Code projects found.' }
    }

    const dirs = readdirSync(claudeDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => join(claudeDir, d.name))
      .filter((d) => !projectFilter || d.includes(projectFilter))

    const transcripts = dirs.flatMap((d) => globSync(join(d, '**', '*.jsonl'), { nodir: true }))

    // Filter to new/changed files
    const newFiles = transcripts.filter((f) => {
      try {
        const mtime = statSync(f).mtime.toISOString()
        return !state.synced[f] || state.synced[f] !== mtime
      } catch { return true }
    })

    if (newFiles.length === 0) {
      logFn('No new transcripts.')
      return { success: true, recordsSynced: 0, message: 'Up to date.' }
    }

    logFn(`Found ${newFiles.length} new/changed transcript files.`)

    // Parse
    const sessions = []
    const errors = []
    for (const file of newFiles) {
      try {
        const session = parseTranscript(file, userName)
        if (session && session.turn_count > 0) sessions.push(session)
      } catch (err) { errors.push(`${file}: ${err.message}`) }
    }

    logFn(`Parsed ${sessions.length} sessions.`)

    if (sessions.length === 0) {
      return { success: true, recordsSynced: 0, message: 'No valid sessions found.', errors }
    }

    // Insert into BigQuery
    const projectId = process.env.GCP_PROJECT_ID
    const bq = new BigQuery({ projectId })
    const table = bq.dataset(dataset).table('sessions')
    let synced = 0

    for (let i = 0; i < sessions.length; i += 500) {
      const batch = sessions.slice(i, i + 500)
      try {
        await table.insert(batch, { skipInvalidRows: true, ignoreUnknownValues: true })
        synced += batch.length
      } catch (err) { errors.push(`BQ insert error: ${err.message}`) }
    }

    // Update state
    for (const file of newFiles) {
      try { state.synced[file] = statSync(file).mtime.toISOString() } catch { /* skip */ }
    }
    state.lastSyncAt = new Date().toISOString()
    writeFileSync(stateFile, JSON.stringify(state, null, 2))

    return { success: true, recordsSynced: synced, message: `Synced ${synced} sessions.`, errors: errors.length > 0 ? errors : undefined }
  }
}
