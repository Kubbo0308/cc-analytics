import { ErrorPattern, SessionSummary } from "../types/analytics";

export type ErrorType =
  | "content_not_found"
  | "permission_denied"
  | "timeout"
  | "rate_limit"
  | "overloaded"
  | "api_error"
  | "network_error"
  | "hook_blocked"
  | "tool_failed";

export const ERROR_TYPE_LABELS: Record<ErrorType, string> = {
  content_not_found: "Not Found",
  permission_denied: "Permission Denied",
  timeout: "Timeout",
  rate_limit: "Rate Limited",
  overloaded: "Overloaded",
  api_error: "API Error",
  network_error: "Network Error",
  hook_blocked: "Hook Blocked",
  tool_failed: "Tool Failed",
};

export function formatErrorType(type: string): string {
  return ERROR_TYPE_LABELS[type as ErrorType] ?? type;
}

export interface ErrorClassification {
  type: ErrorType;
  toolName: string;
  message: string;
}

export interface ErrorAnalysis {
  errorsByType: Record<string, number>;
  errorsByTool: Record<string, { success: number; failure: number }>;
  topErrors: ErrorPattern[];
  totalErrors: number;
  totalToolCalls: number;
  overallSuccessRate: number;
}

export function classifyError(content: unknown): ErrorType {
  let text: string;
  if (typeof content === "string") {
    text = content.toLowerCase();
  } else if (typeof content === "object" && content !== null) {
    const obj = content as Record<string, unknown>;
    const candidate =
      typeof obj["message"] === "string"
        ? obj["message"]
        : typeof obj["error"] === "string"
          ? obj["error"]
          : JSON.stringify(content);
    text = candidate.toLowerCase();
  } else {
    text = String(content ?? "").toLowerCase();
  }

  if (
    text.includes("no such file") ||
    text.includes("not found") ||
    text.includes("does not exist") ||
    text.includes("pathspec") ||
    text.includes("enoent")
  )
    return "content_not_found";

  if (
    text.includes("permission denied") ||
    text.includes("eacces") ||
    text.includes("eperm") ||
    text.includes("permission to use") ||
    text.includes("has been denied") ||
    text.includes("not permitted")
  )
    return "permission_denied";

  if (text.includes("timeout") || text.includes("timed out")) return "timeout";

  if (text.includes("rate limit") || text.includes("429")) return "rate_limit";

  if (text.includes("overloaded") || text.includes("529")) return "overloaded";

  if (text.includes("api_error") || text.includes("api error"))
    return "api_error";

  if (
    text.includes("econnreset") ||
    text.includes("econnrefused") ||
    text.includes("enotfound") ||
    text.includes("fetch failed") ||
    text.includes("network error")
  )
    return "network_error";

  if (
    text.includes("hook error") ||
    text.includes("hook blocked") ||
    text.includes("blocked by hook") ||
    text.includes("hook execution") ||
    text.includes("hook script")
  )
    return "hook_blocked";

  return "tool_failed";
}

export function extractErrors(sessions: SessionSummary[]): ErrorAnalysis {
  const errorTypeCounts = new Map<string, number>();
  const toolStats = new Map<string, { success: number; failure: number }>();
  const errorPatternMap = new Map<
    string,
    { type: ErrorType; toolName: string; count: number; message: string }
  >();

  for (const session of sessions) {
    // Merge tool success/failure rates
    for (const [toolName, stats] of Object.entries(session.toolSuccessRate)) {
      const existing = toolStats.get(toolName) ?? { success: 0, failure: 0 };
      existing.success += stats.success;
      existing.failure += stats.failure;
      toolStats.set(toolName, existing);
    }

    // Merge error patterns
    for (const error of session.errors) {
      const key = `${error.type}::${error.toolName}`;
      const existing = errorPatternMap.get(key) ?? {
        type: error.type,
        toolName: error.toolName,
        count: 0,
        message: error.message,
      };
      existing.count += error.count;
      errorPatternMap.set(key, existing);

      errorTypeCounts.set(
        error.type,
        (errorTypeCounts.get(error.type) ?? 0) + error.count
      );
    }
  }

  // Consolidate into a single loop (Fix 4)
  let totalToolCalls = 0;
  let totalFailures = 0;
  for (const s of toolStats.values()) {
    totalToolCalls += s.success + s.failure;
    totalFailures += s.failure;
  }

  const totalErrors = totalFailures;

  const overallSuccessRate =
    totalToolCalls > 0
      ? ((totalToolCalls - totalFailures) / totalToolCalls) * 100
      : 100;

  const topErrors = Array.from(errorPatternMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 50);

  const errorsByType: Record<string, number> = Object.fromEntries(
    errorTypeCounts.entries()
  );

  const errorsByTool: Record<string, { success: number; failure: number }> =
    Object.fromEntries(toolStats.entries());

  return {
    errorsByType,
    errorsByTool,
    topErrors,
    totalErrors,
    totalToolCalls,
    overallSuccessRate,
  };
}
