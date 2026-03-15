import { SessionSummary, SubagentSummary, ErrorPattern } from "../../src/lib/types/analytics";

export interface BigQueryModelRow {
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_creation_tokens: number;
  cache_read_tokens: number;
  call_count: number;
  estimated_cost: number;
}

export interface BigQueryToolRow {
  name: string;
  count: number;
}

export interface BigQuerySubagentRow {
  agent_id: string | null;
  agent_type: string;
  description: string | null;
  model: string | null;
  estimated_cost: number;
}

export interface BigQueryErrorRow {
  type: string;
  tool_name: string | null;
  count: number;
  message: string | null;
}

export interface BigQuerySessionRow {
  session_id: string;
  user_name: string;
  project_path: string;
  project_name: string;
  git_branch: string | null;
  start_time: string;
  end_time: string | null;
  duration_ms: number;
  active_duration_ms: number;
  avg_response_latency_ms: number | null;
  version: string | null;
  total_input_tokens: number;
  total_output_tokens: number;
  total_cache_creation_tokens: number;
  total_cache_read_tokens: number;
  estimated_cost: number;
  turn_count: number;
  user_message_count: number;
  models: BigQueryModelRow[];
  tools: BigQueryToolRow[];
  mcp_tools: BigQueryToolRow[];
  skills: BigQueryToolRow[];
  subagents: BigQuerySubagentRow[];
  errors: BigQueryErrorRow[];
  synced_at: string;
}

function transformModels(models: SessionSummary["models"]): BigQueryModelRow[] {
  return Object.values(models).map((m) => ({
    model: m.model,
    input_tokens: m.inputTokens,
    output_tokens: m.outputTokens,
    cache_creation_tokens: m.cacheCreationTokens,
    cache_read_tokens: m.cacheReadTokens,
    call_count: m.callCount,
    estimated_cost: m.estimatedCost,
  }));
}

function transformNameCountMap(record: Record<string, number>): BigQueryToolRow[] {
  return Object.entries(record).map(([name, count]) => ({ name, count }));
}

function transformSubagents(subagents: SubagentSummary[]): BigQuerySubagentRow[] {
  return subagents.map((s) => ({
    agent_id: s.agentId || null,
    agent_type: s.agentType,
    description: s.description || null,
    model: s.model || null,
    estimated_cost: s.tokenUsage.estimatedCost,
  }));
}

function transformErrors(errors: ErrorPattern[]): BigQueryErrorRow[] {
  return errors.map((e) => ({
    type: e.type,
    tool_name: e.toolName || null,
    count: e.count,
    message: e.message || null,
  }));
}

function nullIfEmpty(value: string): string | null {
  return value === "" ? null : value;
}

export function transformSession(
  session: SessionSummary,
  syncedAt: string,
  userName: string,
): BigQuerySessionRow {
  return {
    session_id: session.sessionId,
    user_name: userName,
    project_path: session.projectPath,
    project_name: session.projectName,
    git_branch: nullIfEmpty(session.gitBranch),
    start_time: session.startTime,
    end_time: nullIfEmpty(session.endTime),
    duration_ms: session.durationMs,
    active_duration_ms: session.activeDurationMs,
    avg_response_latency_ms: session.avgResponseLatencyMs === 0 ? null : session.avgResponseLatencyMs,
    version: nullIfEmpty(session.version),
    total_input_tokens: session.totalInputTokens,
    total_output_tokens: session.totalOutputTokens,
    total_cache_creation_tokens: session.totalCacheCreationTokens,
    total_cache_read_tokens: session.totalCacheReadTokens,
    estimated_cost: session.estimatedCost,
    turn_count: session.turnCount,
    user_message_count: session.userMessageCount,
    models: transformModels(session.models),
    tools: transformNameCountMap(session.tools),
    mcp_tools: transformNameCountMap(session.mcpTools),
    skills: transformNameCountMap(session.skills),
    subagents: transformSubagents(session.subagents),
    errors: transformErrors(session.errors),
    synced_at: syncedAt,
  };
}
