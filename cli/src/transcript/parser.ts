import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { globSync } from 'glob'

// ── Types ────────────────────────────────────────────────────────────────────

export interface ParsedSession {
  sessionId: string
  userName: string
  projectPath: string
  projectName: string
  gitBranch: string | null
  startTime: string
  endTime: string | null
  durationMs: number
  activeDurationMs: number
  avgResponseLatencyMs: number | null
  version: string | null
  totalInputTokens: number
  totalOutputTokens: number
  totalCacheCreationTokens: number
  totalCacheReadTokens: number
  estimatedCost: number
  turnCount: number
  userMessageCount: number
  models: ModelUsage[]
  tools: NameCount[]
  mcpTools: NameCount[]
  skills: NameCount[]
  subagents: SubagentUsage[]
  errors: ErrorEntry[]
}

interface ModelUsage {
  model: string
  inputTokens: number
  outputTokens: number
  cacheCreationTokens: number
  cacheReadTokens: number
  callCount: number
  estimatedCost: number
}

interface NameCount {
  name: string
  count: number
}

interface SubagentUsage {
  agentId: string | null
  agentType: string
  description: string | null
  model: string | null
  estimatedCost: number
}

interface ErrorEntry {
  type: string
  toolName: string | null
  count: number
  message: string | null
}

// ── Cost calculation ─────────────────────────────────────────────────────────

const MODEL_PRICING: Record<string, { input: number; output: number; cacheRead: number; cacheCreation: number }> = {
  'claude-opus-4-6': { input: 15, output: 75, cacheRead: 1.5, cacheCreation: 18.75 },
  'claude-sonnet-4-6': { input: 3, output: 15, cacheRead: 0.3, cacheCreation: 3.75 },
  'claude-haiku-4-5': { input: 0.8, output: 4, cacheRead: 0.08, cacheCreation: 1 },
  'claude-sonnet-4-5': { input: 3, output: 15, cacheRead: 0.3, cacheCreation: 3.75 },
  // Fallback pricing
  default: { input: 3, output: 15, cacheRead: 0.3, cacheCreation: 3.75 },
}

function estimateCost(model: string, tokens: { input: number; output: number; cacheRead: number; cacheCreation: number }): number {
  const pricing = MODEL_PRICING[model] ?? MODEL_PRICING.default
  return (
    (tokens.input * pricing.input +
      tokens.output * pricing.output +
      tokens.cacheRead * pricing.cacheRead +
      tokens.cacheCreation * pricing.cacheCreation) / 1_000_000
  )
}

// ── JSONL transcript parsing ─────────────────────────────────────────────────

interface TranscriptMessage {
  type?: string
  role?: string
  message?: {
    role?: string
    content?: TranscriptContent[]
    model?: string
    usage?: {
      input_tokens?: number
      output_tokens?: number
      cache_creation_input_tokens?: number
      cache_read_input_tokens?: number
    }
  }
  timestamp?: string
  sessionId?: string
  version?: string
  cwd?: string
  tool_name?: string
  result?: unknown
  error?: unknown
  parentMessageId?: string
  subagent?: {
    agent_id?: string
    agent_type?: string
    description?: string
    model?: string
  }
}

interface TranscriptContent {
  type: string
  name?: string
  text?: string
  input?: Record<string, unknown>
  tool_use_id?: string
}

/** Parse a single JSONL transcript file into a session */
export function parseTranscript(filePath: string, userName: string): ParsedSession | null {
  const raw = readFileSync(filePath, 'utf-8')
  const lines = raw.split('\n').filter((l) => l.trim())

  if (lines.length === 0) return null

  const messages: TranscriptMessage[] = []
  for (const line of lines) {
    try {
      messages.push(JSON.parse(line) as TranscriptMessage)
    } catch {
      // Skip malformed lines
    }
  }

  if (messages.length === 0) return null

  // Extract session metadata
  const firstMsg = messages[0]
  const lastMsg = messages[messages.length - 1]
  const sessionId = firstMsg.sessionId ?? basename(filePath, '.jsonl')
  const version = messages.find((m) => m.version)?.version ?? null
  const cwd = messages.find((m) => m.cwd)?.cwd ?? ''

  // Project info
  const projectPath = cwd
  const projectName = deriveProjectName(projectPath)

  // Timestamps
  const startTime = firstMsg.timestamp ?? new Date().toISOString()
  const endTime = lastMsg.timestamp ?? null

  // Count turns and user messages
  let turnCount = 0
  let userMessageCount = 0

  // Aggregate tools, skills, MCP tools, subagents
  const toolCounts = new Map<string, number>()
  const mcpToolCounts = new Map<string, number>()
  const skillCounts = new Map<string, number>()
  const subagentMap = new Map<string, SubagentUsage>()
  const modelMap = new Map<string, { input: number; output: number; cacheRead: number; cacheCreation: number; calls: number }>()
  const errorMap = new Map<string, ErrorEntry>()

  let totalInputTokens = 0
  let totalOutputTokens = 0
  let totalCacheCreation = 0
  let totalCacheRead = 0
  const responseTimes: number[] = []
  let lastUserTimestamp: number | null = null

  for (const msg of messages) {
    // Count user messages
    if (msg.role === 'user' || msg.message?.role === 'user') {
      userMessageCount++
      lastUserTimestamp = msg.timestamp ? new Date(msg.timestamp).getTime() : null
    }

    // Count assistant turns and extract model/token usage
    if (msg.role === 'assistant' || msg.message?.role === 'assistant') {
      turnCount++

      // Track response latency
      if (lastUserTimestamp && msg.timestamp) {
        const responseTime = new Date(msg.timestamp).getTime() - lastUserTimestamp
        if (responseTime > 0 && responseTime < 300_000) {
          responseTimes.push(responseTime)
        }
        lastUserTimestamp = null
      }

      const usage = msg.message?.usage
      const model = msg.message?.model ?? 'unknown'

      if (usage) {
        const input = usage.input_tokens ?? 0
        const output = usage.output_tokens ?? 0
        const cacheCreation = usage.cache_creation_input_tokens ?? 0
        const cacheRead = usage.cache_read_input_tokens ?? 0

        totalInputTokens += input
        totalOutputTokens += output
        totalCacheCreation += cacheCreation
        totalCacheRead += cacheRead

        const existing = modelMap.get(model) ?? { input: 0, output: 0, cacheRead: 0, cacheCreation: 0, calls: 0 }
        existing.input += input
        existing.output += output
        existing.cacheRead += cacheRead
        existing.cacheCreation += cacheCreation
        existing.calls++
        modelMap.set(model, existing)
      }

      // Extract tool usage from content blocks
      const content = msg.message?.content ?? []
      for (const block of content) {
        if (block.type === 'tool_use' && block.name) {
          extractToolUsage(block, toolCounts, mcpToolCounts, skillCounts, subagentMap)
        }
      }
    }

    // Extract tool results with errors
    if (msg.type === 'tool_result' && msg.error) {
      const errType = typeof msg.error === 'string' ? msg.error : 'tool_error'
      const key = `${errType}:${msg.tool_name ?? ''}`
      const existing = errorMap.get(key)
      if (existing) {
        existing.count++
      } else {
        errorMap.set(key, {
          type: errType,
          toolName: msg.tool_name ?? null,
          count: 1,
          message: typeof msg.error === 'string' ? msg.error : JSON.stringify(msg.error).slice(0, 200),
        })
      }
    }

    // Extract subagent info from progress records
    if (msg.subagent) {
      const sa = msg.subagent
      const key = sa.agent_id ?? sa.agent_type ?? 'unknown'
      if (!subagentMap.has(key)) {
        subagentMap.set(key, {
          agentId: sa.agent_id ?? null,
          agentType: sa.agent_type ?? 'unknown',
          description: sa.description ?? null,
          model: sa.model ?? null,
          estimatedCost: 0,
        })
      }
    }
  }

  // Also scan for tool usage embedded in XML text blocks (subagent transcripts)
  for (const msg of messages) {
    const content = msg.message?.content ?? []
    for (const block of content) {
      if (block.type === 'text' && block.text) {
        extractToolUsageFromText(block.text, toolCounts, mcpToolCounts, skillCounts, subagentMap)
      }
    }
  }

  // Calculate duration
  const start = new Date(startTime).getTime()
  const end = endTime ? new Date(endTime).getTime() : Date.now()
  const durationMs = Math.max(0, end - start)
  const activeDurationMs = responseTimes.reduce((sum, t) => sum + t, 0)

  // Build model usage array
  const models: ModelUsage[] = Array.from(modelMap.entries()).map(([model, stats]) => ({
    model,
    inputTokens: stats.input,
    outputTokens: stats.output,
    cacheCreationTokens: stats.cacheCreation,
    cacheReadTokens: stats.cacheRead,
    callCount: stats.calls,
    estimatedCost: estimateCost(model, stats),
  }))

  const totalCost = models.reduce((sum, m) => sum + m.estimatedCost, 0)

  const avgResponseLatencyMs =
    responseTimes.length > 0
      ? responseTimes.reduce((sum, t) => sum + t, 0) / responseTimes.length
      : null

  return {
    sessionId,
    userName,
    projectPath,
    projectName,
    gitBranch: null, // Would need git integration to detect
    startTime,
    endTime,
    durationMs,
    activeDurationMs,
    avgResponseLatencyMs,
    version,
    totalInputTokens,
    totalOutputTokens,
    totalCacheCreationTokens: totalCacheCreation,
    totalCacheReadTokens: totalCacheRead,
    estimatedCost: totalCost,
    turnCount,
    userMessageCount,
    models,
    tools: mapToNameCount(toolCounts),
    mcpTools: mapToNameCount(mcpToolCounts),
    skills: mapToNameCount(skillCounts),
    subagents: Array.from(subagentMap.values()),
    errors: Array.from(errorMap.values()),
  }
}

function extractToolUsage(
  block: TranscriptContent,
  toolCounts: Map<string, number>,
  mcpToolCounts: Map<string, number>,
  skillCounts: Map<string, number>,
  subagentMap: Map<string, SubagentUsage>,
): void {
  const name = block.name!

  // Skill invocation
  if (name === 'Skill') {
    const skillName = (block.input?.skill as string) ?? 'unknown'
    skillCounts.set(skillName, (skillCounts.get(skillName) ?? 0) + 1)
    return
  }

  // Agent / Subagent invocation
  if (name === 'Agent') {
    const agentType = (block.input?.subagent_type as string) ?? 'general-purpose'
    const desc = (block.input?.description as string) ?? null
    const key = agentType
    const existing = subagentMap.get(key)
    if (existing) {
      existing.estimatedCost += 0 // Cost tracked separately
    } else {
      subagentMap.set(key, {
        agentId: null,
        agentType,
        description: desc,
        model: (block.input?.model as string) ?? null,
        estimatedCost: 0,
      })
    }
    return
  }

  // MCP tool (contains double underscore: mcp__server__tool)
  if (name.startsWith('mcp__') || name.includes('__')) {
    mcpToolCounts.set(name, (mcpToolCounts.get(name) ?? 0) + 1)
    return
  }

  // Regular tool
  toolCounts.set(name, (toolCounts.get(name) ?? 0) + 1)
}

/** Extract tool usage from XML-like text blocks (subagent transcripts) */
function extractToolUsageFromText(
  text: string,
  toolCounts: Map<string, number>,
  mcpToolCounts: Map<string, number>,
  skillCounts: Map<string, number>,
  subagentMap: Map<string, SubagentUsage>,
): void {
  // Match <tool_use><name>ToolName</name>... patterns
  const toolUsePattern = /<tool_use>\s*<name>([^<]+)<\/name>/g
  let match: RegExpExecArray | null
  while ((match = toolUsePattern.exec(text)) !== null) {
    const name = match[1].trim()
    const fakeBlock: TranscriptContent = { type: 'tool_use', name }

    // Check for skill input
    const skillPattern = new RegExp(`<name>${name}</name>[\\s\\S]*?<skill>([^<]+)</skill>`)
    const skillMatch = skillPattern.exec(text)
    if (name === 'Skill' && skillMatch) {
      fakeBlock.input = { skill: skillMatch[1].trim() }
    }

    if (name === 'Agent') {
      const typePattern = /<subagent_type>([^<]+)<\/subagent_type>/
      const descPattern = /<description>([^<]+)<\/description>/
      const typeMatch = typePattern.exec(text)
      const descMatch = descPattern.exec(text)
      fakeBlock.input = {
        subagent_type: typeMatch?.[1]?.trim(),
        description: descMatch?.[1]?.trim(),
      }
    }

    extractToolUsage(fakeBlock, toolCounts, mcpToolCounts, skillCounts, subagentMap)
  }
}

function mapToNameCount(map: Map<string, number>): NameCount[] {
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
}

function deriveProjectName(projectPath: string): string {
  if (!projectPath) return 'unknown'
  const parts = projectPath.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? 'unknown'
}

// ── Discovery ────────────────────────────────────────────────────────────────

/** Find all Claude Code project directories */
export function discoverProjectDirs(): string[] {
  const claudeDir = join(homedir(), '.claude', 'projects')
  if (!existsSync(claudeDir)) return []

  const dirs: string[] = []
  try {
    const entries = readdirSync(claudeDir, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.isDirectory()) {
        dirs.push(join(claudeDir, entry.name))
      }
    }
  } catch {
    // Permission errors etc.
  }
  return dirs
}

/** Find all JSONL transcript files in a project directory */
export function findTranscripts(projectDir: string): string[] {
  const pattern = join(projectDir, '**', '*.jsonl')
  return globSync(pattern, { nodir: true })
}

/** Find all transcripts across all projects, optionally filtered */
export function discoverAllTranscripts(filter?: { projectFilter?: string }): string[] {
  const dirs = discoverProjectDirs()
  const allTranscripts: string[] = []

  for (const dir of dirs) {
    if (filter?.projectFilter && !dir.includes(filter.projectFilter)) continue
    allTranscripts.push(...findTranscripts(dir))
  }

  return allTranscripts.sort((a, b) => {
    try {
      return statSync(b).mtimeMs - statSync(a).mtimeMs
    } catch {
      return 0
    }
  })
}
