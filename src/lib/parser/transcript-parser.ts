import * as path from "path";
import { SessionSummary, ModelUsage, ErrorPattern } from "../types/analytics";
import { isTokenUsage } from "../types/transcript";
import { readJsonlLines } from "./jsonl-reader";
import { SessionManifest } from "./session-scanner";
import { parseSubagent } from "./subagent-parser";
import { calculateModelUsageCost } from "../analytics/cost-calculator";
import { classifyError } from "../analytics/error-analyzer";
import { isRecoverableFsError } from "./fs-errors";

function resolveMetaPath(
  subagentPath: string,
  metaPaths: string[]
): string | undefined {
  const base = path.basename(subagentPath, ".jsonl");
  return metaPaths.find((mp) => path.basename(mp, ".meta.json") === base);
}

function createEmptySummary(manifest: SessionManifest): SessionSummary {
  return {
    sessionId: manifest.sessionId,
    projectPath: manifest.projectPath,
    projectName: manifest.projectName,
    gitBranch: "",
    startTime: "",
    endTime: "",
    durationMs: 0,
    activeDurationMs: 0,
    avgResponseLatencyMs: 0,
    version: "",
    models: {},
    tools: {},
    skills: {},
    subagents: [],
    mcpTools: {},
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCacheCreationTokens: 0,
    totalCacheReadTokens: 0,
    estimatedCost: 0,
    turnCount: 0,
    userMessageCount: 0,
    errors: [],
    toolSuccessRate: {},
  };
}

/**
 * Extract tool_use items from a content array and accumulate counts.
 * Shared between assistant records and progress (agent_progress) records.
 */
function countToolUses(
  content: unknown[],
  tools: Record<string, number>,
  skills: Record<string, number>,
  mcpTools: Record<string, number>,
  subagentCallMap: Record<string, { description: string; count: number }>,
  toolUseIdToName: Map<string, string>,
): void {
  for (const item of content) {
    if (item === null || typeof item !== "object" || Array.isArray(item))
      continue;

    const contentItem = item as Record<string, unknown>;
    if (contentItem["type"] !== "tool_use") continue;

    const toolName =
      typeof contentItem["name"] === "string"
        ? contentItem["name"]
        : "unknown";

    const toolUseId =
      typeof contentItem["id"] === "string" ? contentItem["id"] : "";
    if (toolUseId) {
      toolUseIdToName.set(toolUseId, toolName);
    }

    const input =
      contentItem["input"] !== null &&
      typeof contentItem["input"] === "object" &&
      !Array.isArray(contentItem["input"])
        ? (contentItem["input"] as Record<string, unknown>)
        : {};

    if (toolName === "Skill") {
      const skillName =
        typeof input["skill"] === "string" ? input["skill"] : "unknown";
      skills[skillName] = (skills[skillName] ?? 0) + 1;
    } else if (toolName === "Agent") {
      const subagentType =
        typeof input["subagent_type"] === "string"
          ? input["subagent_type"]
          : "unknown";
      const agentDescription =
        typeof input["description"] === "string" ? input["description"] : "";
      const existing = subagentCallMap[subagentType] ?? {
        description: agentDescription,
        count: 0,
      };
      existing.count += 1;
      subagentCallMap[subagentType] = existing;
    } else if (toolName.startsWith("mcp__")) {
      mcpTools[toolName] = (mcpTools[toolName] ?? 0) + 1;
    } else {
      tools[toolName] = (tools[toolName] ?? 0) + 1;
    }
  }
}

export async function parseSession(
  manifest: SessionManifest
): Promise<SessionSummary | null> {
  const models: Record<
    string,
    {
      inputTokens: number;
      outputTokens: number;
      cacheCreationTokens: number;
      cacheReadTokens: number;
      callCount: number;
    }
  > = {};

  const tools: Record<string, number> = {};
  const skills: Record<string, number> = {};
  const mcpTools: Record<string, number> = {};
  const subagentCallMap: Record<string, { description: string; count: number }> =
    {};

  // Error tracking: map tool_use_id -> tool name (from assistant records)
  const toolUseIdToName = new Map<string, string>();
  // tool success/failure counts
  const toolSuccessRate: Record<string, { success: number; failure: number }> = {};
  // error patterns: key = "type::toolName"
  const errorPatternMap = new Map<string, ErrorPattern>();

  const seenRequestIds = new Set<string>();

  let startMs = Infinity;
  let endMs = -Infinity;
  let gitBranch = "";
  let version = "";
  let activeDurationMs = 0;
  let userMessageCount = 0;
  let turnCount = 0;

  // Response latency tracking: record timestamp of last user message to compute
  // the elapsed time until the next assistant response.
  let lastUserTimestampMs: number | null = null;
  let totalResponseLatencyMs = 0;
  let responseLatencySamples = 0;

  try {
    for await (const record of readJsonlLines(manifest.jsonlPath)) {
      const timestamp = typeof record["timestamp"] === "string" ? record["timestamp"] : "";
      if (timestamp) {
        const ts = new Date(timestamp).getTime();
        if (!isNaN(ts)) {
          if (ts < startMs) startMs = ts;
          if (ts > endMs) endMs = ts;
        }
      }

      if (!gitBranch && typeof record["gitBranch"] === "string") {
        gitBranch = record["gitBranch"];
      }
      if (!version && typeof record["version"] === "string") {
        version = record["version"];
      }

      const recordType = record["type"];

      if (recordType === "system") {
        const subtype = record["subtype"];
        if (subtype === "turn_duration") {
          const durationMs = record["durationMs"];
          if (typeof durationMs === "number" && durationMs > 0) {
            activeDurationMs += durationMs;
          }
        }
        continue;
      }

      if (recordType === "user") {
        userMessageCount += 1;

        // Process tool_result items to track success/failure
        const userMsg = record["message"];
        if (
          userMsg !== null &&
          typeof userMsg === "object" &&
          !Array.isArray(userMsg)
        ) {
          const msgObj = userMsg as Record<string, unknown>;
          const userContent = msgObj["content"];

          // Single pass: process tool_result items and track whether any exist
          let hasToolResult = false;
          if (Array.isArray(userContent)) {
            for (const item of userContent) {
              if (
                item === null ||
                typeof item !== "object" ||
                Array.isArray(item)
              )
                continue;
              const resultItem = item as Record<string, unknown>;
              if (resultItem["type"] !== "tool_result") continue;
              hasToolResult = true;

              const toolUseId =
                typeof resultItem["tool_use_id"] === "string"
                  ? resultItem["tool_use_id"]
                  : "";
              const isError = resultItem["is_error"] === true;
              const toolName = toolUseIdToName.get(toolUseId) ?? "unknown";
              toolUseIdToName.delete(toolUseId); // evict after use

              const stats = toolSuccessRate[toolName] ?? {
                success: 0,
                failure: 0,
              };
              if (isError) {
                stats.failure += 1;

                // Extract error message (truncated to 200 chars)
                const rawContent = resultItem["content"];
                const message =
                  typeof rawContent === "string"
                    ? rawContent.slice(0, 200)
                    : JSON.stringify(rawContent ?? "").slice(0, 200);

                const errorType = classifyError(rawContent);
                const patternKey = `${errorType}::${toolName}`;
                const existing = errorPatternMap.get(patternKey) ?? {
                  type: errorType,
                  toolName,
                  count: 0,
                  message,
                };
                existing.count += 1;
                errorPatternMap.set(patternKey, existing);
              } else {
                stats.success += 1;
              }
              toolSuccessRate[toolName] = stats;
            }
          }
          // Only track latency for human text messages, not tool_result submissions
          if (!hasToolResult && timestamp) {
            const ts = new Date(timestamp).getTime();
            if (!isNaN(ts)) {
              lastUserTimestampMs = ts;
            }
          }
        }

        continue;
      }

      // ── Extract tool_use items from progress records (subagent activity) ──
      if (recordType === "progress") {
        const progressData = record["data"];
        if (
          progressData !== null &&
          typeof progressData === "object" &&
          !Array.isArray(progressData)
        ) {
          const pd = progressData as Record<string, unknown>;
          if (pd["type"] === "agent_progress") {
            // Structure: data.message.message.content[]
            const outerMsg = pd["message"];
            if (outerMsg !== null && typeof outerMsg === "object" && !Array.isArray(outerMsg)) {
              const innerMsg = (outerMsg as Record<string, unknown>)["message"];
              if (innerMsg !== null && typeof innerMsg === "object" && !Array.isArray(innerMsg)) {
                const progressContent = (innerMsg as Record<string, unknown>)["content"];
                if (Array.isArray(progressContent)) {
                  countToolUses(progressContent, tools, skills, mcpTools, subagentCallMap, toolUseIdToName);
                }
              }
            }
          }
        }
        continue;
      }

      if (recordType !== "assistant") continue;

      // Compute response latency for this assistant turn
      if (lastUserTimestampMs !== null && timestamp) {
        const assistantTs = new Date(timestamp).getTime();
        if (!isNaN(assistantTs) && assistantTs > lastUserTimestampMs) {
          totalResponseLatencyMs += assistantTs - lastUserTimestampMs;
          responseLatencySamples += 1;
        }
        lastUserTimestampMs = null;
      }

      const message = record["message"];
      if (message === null || typeof message !== "object" || Array.isArray(message))
        continue;

      const msg = message as Record<string, unknown>;
      const model = typeof msg["model"] === "string" ? msg["model"] : "unknown";

      const requestId =
        typeof record["requestId"] === "string" ? record["requestId"] : undefined;

      if (requestId && seenRequestIds.has(requestId)) continue;
      if (requestId) seenRequestIds.add(requestId);

      turnCount += 1;

      const usage = msg["usage"];
      if (isTokenUsage(usage)) {
        const acc = models[model] ?? {
          inputTokens: 0,
          outputTokens: 0,
          cacheCreationTokens: 0,
          cacheReadTokens: 0,
          callCount: 0,
        };
        acc.inputTokens += usage.input_tokens;
        acc.outputTokens += usage.output_tokens;
        acc.cacheCreationTokens += usage.cache_creation_input_tokens ?? 0;
        acc.cacheReadTokens += usage.cache_read_input_tokens ?? 0;
        acc.callCount += 1;
        models[model] = acc;
      }

      const content = msg["content"];
      if (!Array.isArray(content)) continue;

      countToolUses(content, tools, skills, mcpTools, subagentCallMap, toolUseIdToName);
    }
  } catch (err) {
    // Filesystem errors (file gone between scan and parse) → return null to exclude from aggregates
    if (isRecoverableFsError(err)) {
      return null;
    }
    // For parsing errors, partial data is acceptable - continue with what we have
    console.warn(`[transcript-parser] Non-fatal parse error for session ${manifest.sessionId}:`, err);
  }

  // Build final ModelUsage records with cost
  const finalModels: Record<string, ModelUsage> = {};
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCacheCreationTokens = 0;
  let totalCacheReadTokens = 0;
  let estimatedCost = 0;

  for (const [model, acc] of Object.entries(models)) {
    const modelUsage: ModelUsage = {
      model,
      inputTokens: acc.inputTokens,
      outputTokens: acc.outputTokens,
      cacheCreationTokens: acc.cacheCreationTokens,
      cacheReadTokens: acc.cacheReadTokens,
      callCount: acc.callCount,
      estimatedCost: calculateModelUsageCost({
        model,
        inputTokens: acc.inputTokens,
        outputTokens: acc.outputTokens,
        cacheCreationTokens: acc.cacheCreationTokens,
        cacheReadTokens: acc.cacheReadTokens,
        callCount: acc.callCount,
        estimatedCost: 0,
      }),
    };
    finalModels[model] = modelUsage;

    totalInputTokens += acc.inputTokens;
    totalOutputTokens += acc.outputTokens;
    totalCacheCreationTokens += acc.cacheCreationTokens;
    totalCacheReadTokens += acc.cacheReadTokens;
    estimatedCost += modelUsage.estimatedCost;
  }

  // Parse subagent files (filter out nulls from disappeared files)
  const rawSubagents = await Promise.all(
    manifest.subagentPaths.map((subagentPath) => {
      const metaPath = resolveMetaPath(
        subagentPath,
        manifest.subagentMetaPaths
      );
      return parseSubagent(subagentPath, metaPath);
    })
  );
  const subagents = rawSubagents.filter((s): s is NonNullable<typeof s> => s !== null);

  // Accumulate subagent tokens, costs, and MCP tools into session totals
  for (const subagent of subagents) {
    estimatedCost += subagent.tokenUsage.estimatedCost;
    totalInputTokens += subagent.tokenUsage.inputTokens;
    totalOutputTokens += subagent.tokenUsage.outputTokens;
    totalCacheCreationTokens += subagent.tokenUsage.cacheCreationTokens;
    totalCacheReadTokens += subagent.tokenUsage.cacheReadTokens;

    // Merge MCP tool usage from subagents into the session's mcpTools
    for (const [toolName, count] of Object.entries(subagent.toolsUsed)) {
      if (toolName.startsWith("mcp__")) {
        mcpTools[toolName] = (mcpTools[toolName] ?? 0) + count;
      }
    }
  }

  // Derive ISO strings and wall-clock duration from numeric accumulators (Fix 3)
  const startTime = startMs === Infinity ? "" : new Date(startMs).toISOString();
  const endTime = endMs === -Infinity ? "" : new Date(endMs).toISOString();
  const durationMs = endMs > startMs && startMs !== Infinity ? endMs - startMs : 0;

  const avgResponseLatencyMs =
    responseLatencySamples > 0
      ? Math.round(totalResponseLatencyMs / responseLatencySamples)
      : 0;

  return {
    sessionId: manifest.sessionId,
    projectPath: manifest.projectPath,
    projectName: manifest.projectName,
    gitBranch,
    startTime,
    endTime,
    durationMs,
    activeDurationMs,
    avgResponseLatencyMs,
    version,
    models: finalModels,
    tools,
    skills,
    subagents,
    mcpTools,
    totalInputTokens,
    totalOutputTokens,
    totalCacheCreationTokens,
    totalCacheReadTokens,
    estimatedCost,
    turnCount,
    userMessageCount,
    errors: Array.from(errorPatternMap.values()).sort((a, b) => b.count - a.count),
    toolSuccessRate,
  };
}
