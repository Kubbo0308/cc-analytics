// ── Common filter params shared across routes ──────────────────────────────

export interface DateRangeFilter {
  dateFrom?: string
  dateTo?: string
  project?: string
  model?: string
  user?: string
}

// ── Overview ───────────────────────────────────────────────────────────────

export interface TopEntry {
  name: string
  count: number
  totalCost: number
}

export interface OverviewStats {
  totalSessions: number
  totalTokens: number
  totalCost: number
  topProjects: TopEntry[]
  topModels: TopEntry[]
  topTools: TopEntry[]
}

// ── Sessions ───────────────────────────────────────────────────────────────

export interface ModelUsageEntry {
  model: string
  input_tokens: number
  output_tokens: number
  cache_creation_tokens: number
  cache_read_tokens: number
  call_count: number
  estimated_cost: number
}

export interface Session {
  sessionId: string
  projectName: string
  gitBranch: string | null
  startTime: string
  endTime: string | null
  durationMs: number
  activeDurationMs: number
  totalInputTokens: number
  totalOutputTokens: number
  totalTokens: number
  estimatedCost: number
  turnCount: number
  userMessageCount: number
  models: ModelUsageEntry[]
  version: string | null
}

export interface SessionsResponse {
  sessions: Session[]
  total: number
  page: number
  totalPages: number
}

// ── Timeline ───────────────────────────────────────────────────────────────

export type Granularity = 'daily' | 'weekly' | 'monthly'

export interface TimelinePoint {
  date: string
  sessions: number
  tokens: number
  cost: number
}

export interface TimelineResponse {
  granularity: Granularity
  data: TimelinePoint[]
}

// ── Heatmap ────────────────────────────────────────────────────────────────

export interface HeatmapEntry {
  date: string
  count: number
  cost: number
}

// ── Burn Rate ──────────────────────────────────────────────────────────────

export interface BurnRateResponse {
  daily: number
  weekly: number
  monthly: number
  projectedMonthly: number
  last30DaysCost: number
  costByDay: Array<{ date: string; cost: number }>
}

// ── Errors ─────────────────────────────────────────────────────────────────

export interface ErrorEntry {
  errorType: string
  count: number
  lastSeen: string
  project: string
}

export interface ErrorsResponse {
  total: number
  errors: ErrorEntry[]
}

// ── Models ─────────────────────────────────────────────────────────────────

export interface ModelDetail {
  model: string
  sessionCount: number
  totalInputTokens: number
  totalOutputTokens: number
  totalCacheReadTokens: number
  totalCacheCreationTokens: number
  totalCallCount: number
  totalCost: number
}

export interface ModelsResponse {
  models: ModelDetail[]
}

// ── Tools Breakdown ────────────────────────────────────────────────────────

export interface ToolUsageEntry {
  name: string
  count: number
}

export interface SubagentUsageEntry {
  agentType: string
  count: number
  totalCost: number
}

export interface ToolsBreakdownResponse {
  tools: ToolUsageEntry[]
  mcpTools: ToolUsageEntry[]
  skills: ToolUsageEntry[]
  subagents: SubagentUsageEntry[]
}

// ── Users ─────────────────────────────────────────────────────────────────

export interface UserSummary {
  userName: string
  totalSessions: number
  totalTokens: number
  totalCost: number
  lastActiveAt: string
  topProject: string | null
}

export interface UsersResponse {
  users: UserSummary[]
}

// ── API error wrapper ──────────────────────────────────────────────────────

export interface ApiError {
  error: string
  details?: string
}
