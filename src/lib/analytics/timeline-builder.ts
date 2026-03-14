import { format, startOfWeek, parseISO } from "date-fns";
import { SessionSummary, TimelineDataPoint } from "../types/analytics";
import { WEEK_STARTS_ON } from "../config";
import { compareISODate } from "../utils";

export type TimeGranularity = "daily" | "weekly" | "monthly";

const GRANULARITIES: TimeGranularity[] = ["daily", "weekly", "monthly"];
export function isTimeGranularity(v: string): v is TimeGranularity {
  return (GRANULARITIES as string[]).includes(v);
}

function bucketKey(date: Date, granularity: TimeGranularity): string {
  switch (granularity) {
    case "daily":
      return format(date, "yyyy-MM-dd");
    case "weekly":
      return format(startOfWeek(date, { weekStartsOn: WEEK_STARTS_ON }), "yyyy-MM-dd");
    case "monthly":
      return format(date, "yyyy-MM");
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
