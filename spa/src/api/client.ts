// ── Types mirrored from api/src/types.ts ───────────────────────────────────

export interface DateRangeFilter {
  dateFrom?: string
  dateTo?: string
  project?: string
  model?: string
  user?: string
}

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

export interface BurnRateResponse {
  daily: number
  weekly: number
  monthly: number
  projectedMonthly: number
  last30DaysCost: number
  costByDay: Array<{ date: string; cost: number }>
}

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

export interface ApiError {
  error: string
  details?: string
}

// ── API client ─────────────────────────────────────────────────────────────

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? ''

interface HttpErrorDetails {
  status: number
  body: unknown
}

class HttpError extends Error {
  readonly status: number
  readonly body: unknown

  constructor(details: HttpErrorDetails, message: string) {
    super(message)
    this.name = 'HttpError'
    this.status = details.status
    this.body = details.body
  }
}

function isApiError(value: unknown): value is ApiError {
  if (!value || typeof value !== 'object') return false
  return 'error' in value && typeof (value as Record<string, unknown>).error === 'string'
}

function filterToParams(filter?: DateRangeFilter): Record<string, string | undefined> | undefined {
  if (!filter) return undefined
  return {
    dateFrom: filter.dateFrom,
    dateTo: filter.dateTo,
    project: filter.project,
    model: filter.model,
    user: filter.user,
  }
}

async function apiFetch<T>(path: string, params?: Record<string, string | undefined>): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`, window.location.origin)

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, value)
      }
    }
  }

  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
  })

  const json: unknown = await response.json()

  if (!response.ok) {
    const message = isApiError(json) ? json.error : `HTTP ${response.status}`
    throw new HttpError({ status: response.status, body: json }, message)
  }

  return json as T
}

// ── Public API functions ───────────────────────────────────────────────────

export function fetchOverview(filter?: DateRangeFilter): Promise<OverviewStats> {
  return apiFetch<OverviewStats>('/api/overview', filterToParams(filter))
}

export interface FetchSessionsParams extends DateRangeFilter {
  page?: number
}

export function fetchSessions(params?: FetchSessionsParams): Promise<SessionsResponse> {
  const { page, ...rest } = params ?? {}
  return apiFetch<SessionsResponse>('/api/sessions', {
    ...filterToParams(rest),
    ...(page !== undefined ? { page: String(page) } : {}),
  })
}

export function fetchTimeline(filter?: DateRangeFilter & { granularity?: Granularity }): Promise<TimelineResponse> {
  const { granularity, ...rest } = filter ?? {}
  return apiFetch<TimelineResponse>('/api/timeline', {
    ...filterToParams(rest),
    ...(granularity ? { granularity } : {}),
  })
}

export function fetchBurnRate(filter?: DateRangeFilter): Promise<BurnRateResponse> {
  return apiFetch<BurnRateResponse>('/api/burn-rate', filterToParams(filter))
}

export function fetchErrors(filter?: DateRangeFilter): Promise<ErrorsResponse> {
  return apiFetch<ErrorsResponse>('/api/errors', filterToParams(filter))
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

export function fetchModels(filter?: DateRangeFilter): Promise<ModelsResponse> {
  return apiFetch<ModelsResponse>('/api/models', filterToParams(filter))
}

// ── Tools breakdown ────────────────────────────────────────────────────────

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

export function fetchToolsBreakdown(filter?: DateRangeFilter): Promise<ToolsBreakdownResponse> {
  return apiFetch<ToolsBreakdownResponse>('/api/tools-breakdown', filterToParams(filter))
}

// ── Heatmap ────────────────────────────────────────────────────────────────

export interface HeatmapEntry {
  date: string
  count: number
  cost: number
}

export function fetchHeatmap(): Promise<HeatmapEntry[]> {
  return apiFetch<HeatmapEntry[]>('/api/heatmap')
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

export function fetchUsers(filter?: DateRangeFilter): Promise<UsersResponse> {
  return apiFetch<UsersResponse>('/api/users', filterToParams(filter))
}
