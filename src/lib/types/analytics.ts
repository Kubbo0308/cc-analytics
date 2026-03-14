import { ErrorType } from "../analytics/error-analyzer";

export interface ErrorPattern {
  type: ErrorType;
  toolName: string;
  count: number;
  message: string;
}

export interface ModelUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
  callCount: number;
  estimatedCost: number;
}

export interface SubagentSummary {
  agentId: string;
  agentType: string;
  description: string;
  model: string;
  tokenUsage: ModelUsage;
  toolsUsed: Record<string, number>;
}

export interface SessionSummary {
  sessionId: string;
  projectPath: string;
  projectName: string;
  gitBranch: string;
  startTime: string;
  endTime: string;
  durationMs: number;
  activeDurationMs: number;
  /** Average latency in ms between a user message and the next assistant response. */
  avgResponseLatencyMs: number;
  version: string;
  models: Record<string, ModelUsage>;
  tools: Record<string, number>;
  skills: Record<string, number>;
  subagents: SubagentSummary[];
  mcpTools: Record<string, number>;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCacheCreationTokens: number;
  totalCacheReadTokens: number;
  estimatedCost: number;
  turnCount: number;
  userMessageCount: number;
  errors: ErrorPattern[];
  toolSuccessRate: Record<string, { success: number; failure: number }>;
}

export interface DashboardOverview {
  totalSessions: number;
  totalTokens: number;
  totalCost: number;
  totalActiveDurationMs: number;
  tokensPerSession: number;
  costPerSession: number;
  sessionsPerDay: Record<string, number>;
  topProjects: Array<{ name: string; sessions: number; cost: number }>;
  topModels: Array<{ model: string; tokens: number; cost: number; percentage: number }>;
  topTools: Array<{ name: string; count: number }>;
  topMcpTools: Array<{ name: string; count: number }>;
  topSkills: Array<{ name: string; count: number }>;
  topSubagents: Array<{ type: string; count: number; cost: number }>;
  cacheEfficiency: number;
  estimatedCacheSavings: number;
  currentStreak: number;
}

export interface TimelineDataPoint {
  date: string;
  sessions: number;
  tokens: number;
  cost: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
}

export interface FilterOptions {
  dateFrom?: string;
  dateTo?: string;
  project?: string;
  model?: string;
}

export interface BurnRateData {
  hourlyRate: number;
  dailyRate: number;
  todayCost: number;
  todaySessions: number;
  weekCost: number;
  monthCost: number;
  projectedMonthlyCost: number;
}
