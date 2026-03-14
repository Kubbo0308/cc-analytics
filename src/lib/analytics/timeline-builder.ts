import { parseISO } from "date-fns";
import { SessionSummary, TimelineDataPoint } from "../types/analytics";
import { WEEK_STARTS_ON } from "../config";
import { compareISODate } from "../utils";

export type TimeGranularity = "daily" | "weekly" | "monthly";

const GRANULARITIES: TimeGranularity[] = ["daily", "weekly", "monthly"];
export function isTimeGranularity(v: string): v is TimeGranularity {
  return (GRANULARITIES as string[]).includes(v);
}

function utcStartOfWeek(date: Date, weekStartsOn: number): string {
  const dow = date.getUTCDay();
  // weekStartsOn: 0=Sun, 1=Mon. Compute days to subtract to reach week start.
  const diff = (dow - weekStartsOn + 7) % 7;
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() - diff);
  return d.toISOString().slice(0, 10);
}

function bucketKey(date: Date, granularity: TimeGranularity): string {
  switch (granularity) {
    case "daily":
      return date.toISOString().slice(0, 10);
    case "weekly":
      return utcStartOfWeek(date, WEEK_STARTS_ON);
    case "monthly":
      return date.toISOString().slice(0, 7);
  }
}

export function buildTimeline(
  sessions: SessionSummary[],
  granularity: TimeGranularity
): TimelineDataPoint[] {
  const buckets = new Map<string, TimelineDataPoint>();

  for (const session of sessions) {
    if (!session.startTime) continue;
    const date = parseISO(session.startTime);
    if (isNaN(date.getTime())) continue;
    const key = bucketKey(date, granularity);

    const existing = buckets.get(key);
    if (existing) {
      existing.sessions += 1;
      existing.tokens += session.totalInputTokens + session.totalOutputTokens;
      existing.cost += session.estimatedCost;
      existing.inputTokens += session.totalInputTokens;
      existing.outputTokens += session.totalOutputTokens;
      existing.cacheReadTokens += session.totalCacheReadTokens;
      existing.cacheCreationTokens += session.totalCacheCreationTokens;
    } else {
      buckets.set(key, {
        date: key,
        sessions: 1,
        tokens: session.totalInputTokens + session.totalOutputTokens,
        cost: session.estimatedCost,
        inputTokens: session.totalInputTokens,
        outputTokens: session.totalOutputTokens,
        cacheReadTokens: session.totalCacheReadTokens,
        cacheCreationTokens: session.totalCacheCreationTokens,
      });
    }
  }

  return Array.from(buckets.values()).sort((a, b) =>
    compareISODate(a.date, b.date)
  );
}
