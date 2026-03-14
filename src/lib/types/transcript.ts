// Base fields shared by all JSONL records
export interface BaseRecord {
  parentUuid: string | null;
  isSidechain: boolean;
  userType: string;
  cwd: string;
  sessionId: string;
  version: string;
  gitBranch: string;
  type: string;
  timestamp: string;
  uuid: string;
  slug?: string;
  teamName?: string;
  agentId?: string;
}

export interface SystemRecord extends BaseRecord {
  type: "system";
  subtype:
    | "bridge_status"
    | "turn_duration"
    | "compact_boundary"
    | "stop_hook_summary"
    | "api_error";
  durationMs?: number;
  content?: string;
  url?: string;
}

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation?: {
    ephemeral_5m_input_tokens: number;
    ephemeral_1h_input_tokens: number;
  };
  service_tier?: string;
  inference_geo?: string;
}

export interface ToolUseContent {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface TextContent {
  type: "text";
  text: string;
}

export interface ThinkingContent {
  type: "thinking";
  thinking: string;
}

export interface AssistantMessage {
  model: string;
  id: string;
  role: "assistant";
  content: Array<ToolUseContent | TextContent | ThinkingContent>;
  usage: TokenUsage;
  stop_reason: string | null;
}

export interface AssistantRecord extends BaseRecord {
  type: "assistant";
  message: AssistantMessage;
  requestId?: string;
}

export interface UserRecord extends BaseRecord {
  type: "user";
  message: {
    role: "user";
    content: string | Array<{ type: string; text?: string }>;
  };
  permissionMode?: string;
}

export interface ProgressRecord extends BaseRecord {
  type: "progress";
  data: {
    type: string;
    hookEvent?: string;
    hookName?: string;
    command?: string;
  };
  parentToolUseID?: string;
  toolUseID?: string;
}

export type TranscriptRecord =
  | SystemRecord
  | AssistantRecord
  | UserRecord
  | ProgressRecord;

export function isTokenUsage(value: unknown): value is TokenUsage {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj["input_tokens"] === "number" &&
    typeof obj["output_tokens"] === "number"
  );
}
