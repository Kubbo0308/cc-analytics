import { SessionSummary } from "../types/analytics";
import { formatMonthLabel } from "../format";
import { offsetDayUTC, todayUTC } from "../utils";

export interface HeatmapCell {
  date: string;      // "yyyy-MM-dd"
  dayOfWeek: number; // 0=Sun, 6=Sat
  weekIndex: number; // week column index
  sessions: number;
  tokens: number;
  cost: number;
  intensity: number; // 0-4, like GitHub contribution levels
}

export interface HeatmapData {
  cells: HeatmapCell[];
  months: Array<{ label: string; weekIndex: number }>;
  maxSessions: number;
  totalDays: number;
}

export function buildHeatmap(sessions: SessionSummary[], days = 365): HeatmapData {
  const todayStr = todayUTC();

  // Build lookup: date string -> aggregated data
  const dateMap = new Map<string, { sessions: number; tokens: number; cost: number }>();

  for (const session of sessions) {
    if (!session.startTime) continue;
    // session.startTime is always a full ISO UTC timestamp — slice directly for date key
    const dateKey = session.startTime.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
    const existing = dateMap.get(dateKey);
    if (existing) {
      existing.sessions += 1;
      existing.tokens += session.totalInputTokens + session.totalOutputTokens;
      existing.cost += session.estimatedCost;
    } else {
      dateMap.set(dateKey, {
        sessions: 1,
        tokens: session.totalInputTokens + session.totalOutputTokens,
        cost: session.estimatedCost,
      });
    }
  }

  // Build cells for the last N days, computing dayOfWeek arithmetically
  const startDow = new Date(offsetDayUTC(todayStr, -(days - 1)) + "T00:00:00Z").getUTCDay();

  // Single pass: build cells and find maxSessions
  let maxSessions = 0;
  const cells: HeatmapCell[] = [];

  for (let i = 0; i < days; i++) {
    const dateStr = offsetDayUTC(todayStr, -(days - 1 - i));
    const data = dateMap.get(dateStr);
    const sessions = data?.sessions ?? 0;
    if (sessions > maxSessions) maxSessions = sessions;

    const dayOfWeek = (startDow + i) % 7;
    const weekIndex = Math.floor((i + startDow) / 7);

    cells.push({
      date: dateStr,
      dayOfWeek,
      weekIndex,
      sessions,
      tokens: data?.tokens ?? 0,
      cost: data?.cost ?? 0,
      intensity: 0, // computed in second pass after maxSessions is known
    });
  }

  // Second pass: assign intensity levels now that maxSessions is known
  for (const cell of cells) {
    if (cell.sessions === 0 || maxSessions === 0) continue;
    const ratio = cell.sessions / maxSessions;
    cell.intensity = ratio <= 0.25 ? 1 : ratio <= 0.5 ? 2 : ratio <= 0.75 ? 3 : 4;
  }

  // Build month labels: track the first weekIndex each month appears in
  const monthsSeen = new Map<string, number>();
  for (const cell of cells) {
    const monthKey = cell.date.slice(0, 7); // "yyyy-MM"
    if (!monthsSeen.has(monthKey)) {
      monthsSeen.set(monthKey, cell.weekIndex);
    }
  }

  const months = Array.from(monthsSeen.entries()).map(([key, weekIndex]) => ({
    label: formatMonthLabel(key),
    weekIndex,
  }));

  return {
    cells,
    months,
    maxSessions,
    totalDays: days,
  };
}
