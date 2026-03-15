import * as fs from "fs";
import { SubagentSummary, ModelUsage } from "../types/analytics";
import { readJsonlLines } from "./jsonl-reader";
import { calculateModelUsageCost } from "../analytics/cost-calculator";
import { isTokenUsage } from "../types/transcript";
import { isRecoverableFsError } from "./fs-errors";

interface MetaJson {
  agentType?: string;
  description?: string;
  agentId?: string;
}

function isMetaJson(value: unknown): value is MetaJson {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function extractRequestId(record: Record<string, unknown>): string | undefined {
  const requestId = record["requestId"];
  return typeof requestId === "string" ? requestId : undefined;
}

export async function parseSubagent(
  jsonlPath: string,
  metaPath?: string
): Promise<SubagentSummary | null> {
  let agentType = "unknown";
  let description = "";
  let agentId = "";

  if (metaPath) {
    try {
      const raw = await fs.promises.readFile(metaPath, "utf-8");
      const parsed: unknown = JSON.parse(raw);
      if (isMetaJson(parsed)) {
        agentType = parsed.agentType ?? agentType;
        description = parsed.description ?? description;
        agentId = parsed.agentId ?? agentId;
      }
    } catch {
      // Proceed with defaults if meta file is missing or malformed
    }
  }

  const modelAccumulator: Record<
    string,
    {
      inputTokens: number;
      outputTokens: number;
      cacheCreationTokens: number;
      cacheReadTokens: number;
      callCount: number;
    }
  > = {};

  const toolsUsed: Record<string, number> = {};
  const seenRequestIds = new Set<string>();
  try {
    for await (const record of readJsonlLines(jsonlPath)) {
      if (record["type"] !== "assistant") continue;

      const message = record["message"];
      if (message === null || typeof message !== "object" || Array.isArray(message))
        continue;

      const msg = message as Record<string, unknown>;
      const model = typeof msg["model"] === "string" ? msg["model"] : "unknown";

      const requestId = extractRequestId(record);
      if (requestId && seenRequestIds.has(requestId)) continue;
      if (requestId) seenRequestIds.add(requestId);

      const usage = msg["usage"];
      if (isTokenUsage(usage)) {
        const acc = modelAccumulator[model] ?? {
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
        modelAccumulator[model] = acc;
      }

      const content = msg["content"];
      if (!Array.isArray(content)) continue;

      for (const item of content) {
        if (
          item === null ||
          typeof item !== "object" ||
          Array.isArray(item)
        )
          continue;

        const contentItem = item as Record<string, unknown>;

        if (contentItem["type"] === "tool_use") {
          const toolName =
            typeof contentItem["name"] === "string"
              ? contentItem["name"]
              : "unknown";
          toolsUsed[toolName] = (toolsUsed[toolName] ?? 0) + 1;
        } else if (contentItem["type"] === "text") {
          // Extract MCP tool calls embedded as XML in text content
          // Pattern: <invoke name="mcp__server__tool">
          const text = contentItem["text"];
          if (typeof text === "string" && text.includes("mcp__")) {
            const mcpPattern = /invoke\s+name="(mcp__[\w]+)"/g;
            let match: RegExpExecArray | null;
            while ((match = mcpPattern.exec(text)) !== null) {
              const mcpName = match[1];
              toolsUsed[mcpName] = (toolsUsed[mcpName] ?? 0) + 1;
            }
          }
        }
      }
    }
  } catch (err) {
    // Filesystem errors → return null to exclude from aggregates
    if (isRecoverableFsError(err)) {
      return null;
    }
    // For parsing errors, partial data is acceptable - continue with what we have
    console.warn(`[subagent-parser] Non-fatal parse error for subagent ${jsonlPath}:`, err);
  }

  // Derive primaryModel from the model with the highest call count (Fix 9)
  const primaryModel =
    Object.entries(modelAccumulator).sort(
      ([, a], [, b]) => b.callCount - a.callCount
    )[0]?.[0] ?? "unknown";

  // Aggregate usage across ALL models (not just the primary model)
  let totalInput = 0;
  let totalOutput = 0;
  let totalCacheCreation = 0;
  let totalCacheRead = 0;
  let totalCalls = 0;
  let totalCost = 0;

  for (const [model, acc] of Object.entries(modelAccumulator)) {
    totalInput += acc.inputTokens;
    totalOutput += acc.outputTokens;
    totalCacheCreation += acc.cacheCreationTokens;
    totalCacheRead += acc.cacheReadTokens;
    totalCalls += acc.callCount;
    totalCost += calculateModelUsageCost({ model, ...acc, estimatedCost: 0 });
  }

  const tokenUsage: ModelUsage = {
    model: primaryModel,
    inputTokens: totalInput,
    outputTokens: totalOutput,
    cacheCreationTokens: totalCacheCreation,
    cacheReadTokens: totalCacheRead,
    callCount: totalCalls,
    estimatedCost: totalCost,
  };

  return {
    agentId,
    agentType,
    description,
    model: primaryModel,
    tokenUsage,
    toolsUsed,
  };
}
