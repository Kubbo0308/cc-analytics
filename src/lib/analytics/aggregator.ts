import { scanSessions } from "../parser/session-scanner";
import { parseSession } from "../parser/transcript-parser";
import { getCachedSession, setCachedSession } from "../cache/session-cache";
import { buildTimeline, TimeGranularity } from "./timeline-builder";
import { buildHeatmap, HeatmapData } from "./heatmap-builder";
import {
  SessionSummary,
  DashboardOverview,
  FilterOptions,
  TimelineDataPoint,
  BurnRateData,
} from "../types/analytics";
import { SessionManifest } from "../parser/session-scanner";
import { extractErrors, ErrorAnalysis } from "./error-analyzer";
import { calculateBurnRate } from "./burn-rate";
import { getModelPricing } from "../config";
import { computeCacheEfficiency } from "../format";
import { mergeCountMap, compareISODate } from "../utils";

// ---------------------------------------------------------------------------
// Manifest cache (Fix 1: TTL-based instead of directory mtime)
// ---------------------------------------------------------------------------

let manifestCache: { timestamp: number; manifests: SessionManifest[] } | null = null;
let manifestInflight: Promise<SessionManifest[]> | null = null;
const MANIFEST_CACHE_TTL_MS = 30_000; // 30 seconds

async function getCachedManifests(): Promise<SessionManifest[]> {
  const now = Date.now();
  if (manifestCache && now - manifestCache.timestamp < MANIFEST_CACHE_TTL_MS) {
    return manifestCache.manifests;
  }
  // Prevent duplicate concurrent scans
  if (manifestInflight) return manifestInflight;
  manifestInflight = scanSessions()
    .then((manifests) => {
      manifestCache = { timestamp: Date.now(), manifests };
      return manifests;
    })
    .finally(() => {
      manifestInflight = null;
    });
  return manifestInflight;
}

// ---------------------------------------------------------------------------
// Concurrency helpers
// ---------------------------------------------------------------------------

async function processInChunks<T, R>(
  items: T[],
  processor: (item: T) => Promise<R>,
  chunkSize: number
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const chunkResults = await Promise.all(chunk.map(processor));
    results.push(...chunkResults);
  }
  return results;
}

// ---------------------------------------------------------------------------
// Filtering (Fix 10: pre-compute date boundaries)
// ---------------------------------------------------------------------------

function isWithinDateRange(
  isoTimestamp: string,
  fromMs: number | undefined,
  toMs: number | undefined
): boolean {
  if (fromMs === undefined && toMs === undefined) return true;
  // Sessions with empty startTime are included when no date filter is active
  if (!isoTimestamp) return false;

  const time = new Date(isoTimestamp).getTime();
  if (isNaN(time)) return false;

  if (fromMs !== undefined && time < fromMs) return false;
  if (toMs !== undefined && time > toMs) return false;
  return true;
}

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

function computeDateBoundaries(
  dateFrom: string | undefined,
  dateTo: string | undefined
): { fromMs: number | undefined; toMs: number | undefined } {
  let fromMs: number | undefined;
  if (dateFrom && DATE_ONLY_RE.test(dateFrom)) {
    const v = new Date(dateFrom + "T00:00:00Z").getTime();
    fromMs = isNaN(v) ? undefined : v;
  }
  let toMs: number | undefined;
  if (dateTo && DATE_ONLY_RE.test(dateTo)) {
    const v = new Date(dateTo + "T23:59:59.999Z").getTime();
    toMs = isNaN(v) ? undefined : v;
  }
  return { fromMs, toMs };
}

// ---------------------------------------------------------------------------
// Aggregation helpers
// ---------------------------------------------------------------------------

const TOP_N = 10;


// ---------------------------------------------------------------------------
// Core: load & filter sessions (Fix 2: in-flight deduplication)
// ---------------------------------------------------------------------------

const inflight = new Map<string, Promise<SessionSummary[]>>();

function filterCacheKey(filters?: FilterOptions): string {
  return JSON.stringify({
    dateFrom: filters?.dateFrom ?? "",
    dateTo: filters?.dateTo ?? "",
    project: filters?.project ?? "",
    model: filters?.model ?? "",
  });
}

async function loadFilteredSessions(filters?: FilterOptions): Promise<SessionSummary[]> {
  const key = filterCacheKey(filters);
  const existing = inflight.get(key);
  if (existing) return existing;
  const p = _loadFilteredSessions(filters);
  inflight.set(key, p);
  p.finally(() => inflight.delete(key));
  return p;
}

async function _loadFilteredSessions(filters?: FilterOptions): Promise<SessionSummary[]> {
  const manifests = await getCachedManifests();

  const rawSummaries = await processInChunks(
    manifests,
    async (manifest) => {
      const mtime = manifest.lastModified.getTime();
      const cached = getCachedSession(manifest.sessionId, mtime);
      if (cached) return cached;

      const summary = await parseSession(manifest);
      if (!summary) return null; // File disappeared between scan and parse
      setCachedSession(manifest.sessionId, mtime, summary);
      return summary;
    },
    10
  );

  // Filter out null entries (sessions whose files disappeared)
  const summaries = rawSummaries.filter((s): s is SessionSummary => s !== null);

  // Pre-compute date boundaries once before the filter loop (Fix 10)
  const { fromMs, toMs } = computeDateBoundaries(filters?.dateFrom, filters?.dateTo);

  return summaries.filter((session) => {
    if (!isWithinDateRange(session.startTime, fromMs, toMs)) {
      return false;
    }
    if (filters?.project && session.projectName !== filters.project) {
      return false;
    }
    if (filters?.model && !(filters.model in session.models)) {
      return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

function offsetDayUTC(isoDate: string, delta: number): string {
  const d = new Date(isoDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function calculateStreak(sessionsPerDay: Record<string, number>): number {
  const todayUTC = new Date().toISOString().slice(0, 10);
  // If no sessions today, start counting from yesterday to preserve active streaks
  let day = sessionsPerDay[todayUTC] ? todayUTC : offsetDayUTC(todayUTC, -1);
  let streak = 0;
  while (sessionsPerDay[day]) {
    streak += 1;
    day = offsetDayUTC(day, -1);
  }
  return streak;
}

export async function getOverview(filters?: FilterOptions): Promise<DashboardOverview> {
  const sessions = await loadFilteredSessions(filters);

  let totalTokens = 0;
  let totalInputTokens = 0;
  let totalCost = 0;
  let totalActiveDurationMs = 0;
  let totalCacheReadTokens = 0;
  let totalCacheCreationTokens = 0;
  let estimatedCacheSavings = 0;

  const sessionsPerDay: Record<string, number> = {};
  const projectSessions = new Map<string, number>();
  const projectCost = new Map<string, number>();
  const modelTokens = new Map<string, number>();
  const modelCost = new Map<string, number>();
  const toolCounts = new Map<string, number>();
  const mcpToolCounts = new Map<string, number>();
  const skillCounts = new Map<string, number>();
  const subagentCounts = new Map<string, number>();
  const subagentCost = new Map<string, number>();
  const pricingCache = new Map<string, ReturnType<typeof getModelPricing>>();

  for (const session of sessions) {
    const sessionTokens = session.totalInputTokens + session.totalOutputTokens;
    totalTokens += sessionTokens;
    totalInputTokens += session.totalInputTokens;
    totalCost += session.estimatedCost;
    totalActiveDurationMs += session.activeDurationMs;
    totalCacheReadTokens += session.totalCacheReadTokens;
    totalCacheCreationTokens += session.totalCacheCreationTokens;

    // Sessions per day (validate yyyy-MM-dd format)
    const day = session.startTime.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      sessionsPerDay[day] = (sessionsPerDay[day] ?? 0) + 1;
    }

    // Project aggregation
    projectSessions.set(
      session.projectName,
      (projectSessions.get(session.projectName) ?? 0) + 1
    );
    projectCost.set(
      session.projectName,
      (projectCost.get(session.projectName) ?? 0) + session.estimatedCost
    );

    // Model aggregation + per-model cache savings
    for (const [model, usage] of Object.entries(session.models)) {
      modelTokens.set(
        model,
        (modelTokens.get(model) ?? 0) + usage.inputTokens + usage.outputTokens
      );
      modelCost.set(
        model,
        (modelCost.get(model) ?? 0) + usage.estimatedCost
      );
      let pricing = pricingCache.get(model);
      if (!pricing) {
        pricing = getModelPricing(model);
        pricingCache.set(model, pricing);
      }
      estimatedCacheSavings += usage.cacheReadTokens * (pricing.input - pricing.cacheRead) / 1_000_000;
    }

    // Tool / skill / mcp aggregation (keep tools and mcpTools separate)
    mergeCountMap(toolCounts, session.tools);
    mergeCountMap(mcpToolCounts, session.mcpTools);
    mergeCountMap(skillCounts, session.skills);

    // Subagent aggregation
    for (const subagent of session.subagents) {
      subagentCounts.set(
        subagent.agentType,
        (subagentCounts.get(subagent.agentType) ?? 0) + 1
      );
      subagentCost.set(
        subagent.agentType,
        (subagentCost.get(subagent.agentType) ?? 0) + subagent.tokenUsage.estimatedCost
      );
    }
  }

  const topProjects = Array.from(projectSessions.entries())
    .map(([name, count]) => ({
      name,
      sessions: count,
      cost: projectCost.get(name) ?? 0,
    }))
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, TOP_N);

  const topModels = Array.from(modelTokens.entries())
    .map(([model, tokens]) => ({
      model,
      tokens,
      cost: modelCost.get(model) ?? 0,
      percentage: totalTokens > 0 ? (tokens / totalTokens) * 100 : 0,
    }))
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, TOP_N);

  const topTools = Array.from(toolCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_N);

  const topMcpTools = Array.from(mcpToolCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_N);

  const topSkills = Array.from(skillCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_N);

  const topSubagents = Array.from(subagentCounts.entries())
    .map(([type, count]) => ({
      type,
      count,
      cost: subagentCost.get(type) ?? 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_N);

  const cacheEfficiency = computeCacheEfficiency(totalCacheReadTokens, totalInputTokens);

  const currentStreak = calculateStreak(sessionsPerDay);

  return {
    totalSessions: sessions.length,
    totalTokens,
    totalCost,
    totalActiveDurationMs,
    tokensPerSession: sessions.length > 0 ? Math.round(totalTokens / sessions.length) : 0,
    costPerSession: sessions.length > 0 ? totalCost / sessions.length : 0,
    sessionsPerDay,
    topProjects,
    topModels,
    topTools,
    topMcpTools,
    topSkills,
    topSubagents,
    cacheEfficiency,
    estimatedCacheSavings,
    currentStreak,
  };
}

export async function getSessions(filters?: FilterOptions): Promise<SessionSummary[]> {
  const sessions = await loadFilteredSessions(filters);
  // ISO 8601 UTC strings sort correctly with lexicographic comparison
  return sessions.sort((a, b) =>
    compareISODate(b.startTime || "", a.startTime || "")
  );
}

export async function getTimeline(
  filters?: FilterOptions,
  granularity: TimeGranularity = "daily"
): Promise<TimelineDataPoint[]> {
  const sessions = await loadFilteredSessions(filters);
  return buildTimeline(sessions, granularity);
}

export async function getErrorAnalysis(filters?: FilterOptions): Promise<ErrorAnalysis> {
  const sessions = await loadFilteredSessions(filters);
  return extractErrors(sessions);
}

export async function getHeatmap(filters?: FilterOptions, days = 365): Promise<HeatmapData> {
  const sessions = await loadFilteredSessions(filters);
  return buildHeatmap(sessions, days);
}

export async function getBurnRate(filters?: FilterOptions): Promise<BurnRateData> {
  const sessions = await loadFilteredSessions(filters);
  return calculateBurnRate(sessions);
}

/** Derive filter options from manifests + cached sessions (no full reparse) */
export async function getFilterOptions(): Promise<{
  projects: string[];
  models: string[];
}> {
  const manifests = await getCachedManifests();
  // Projects are available directly from manifests (no I/O)
  const projects = [...new Set(manifests.map((m) => m.projectName))].sort();
  // Models from already-cached session summaries only (no forced reparse)
  const modelSet = new Set<string>();
  for (const manifest of manifests) {
    const cached = getCachedSession(manifest.sessionId, manifest.lastModified.getTime());
    if (cached) {
      for (const model of Object.keys(cached.models)) {
        modelSet.add(model);
      }
    }
  }
  return { projects, models: [...modelSet].sort() };
}
