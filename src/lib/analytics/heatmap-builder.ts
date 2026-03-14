import { format, subDays, parseISO, getDay, startOfDay } from "date-fns";
import { SessionSummary } from "../types/analytics";
import { formatMonthLabel } from "../format";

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
  const today = startOfDay(new Date());

  // Build lookup: date string -> aggregated data
  const dateMap = new Map<string, { sessions: number; tokens: number; cost: number }>();

  for (const session of sessions) {
    if (!session.startTime) continue;
    const parsed = parseISO(session.startTime);
    if (isNaN(parsed.getTime())) continue;

    const dateKey = format(parsed, "yyyy-MM-dd");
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

  // Build ordered list of the last N days starting from Sunday before the start date
  // so week columns align cleanly (same approach as GitHub)
  const startDate = subDays(today, days - 1);

  // Collect all date entries ordered chronologically
  const orderedDates: Array<{ dateStr: string; date: Date }> = [];
  for (let i = 0; i < days; i++) {
    const d = subDays(today, days - 1 - i);
    orderedDates.push({ dateStr: format(d, "yyyy-MM-dd"), date: d });
  }

  // Determine max sessions across all days for ratio-based intensity
  let maxSessions = 0;
  for (const { dateStr } of orderedDates) {
    const s = dateMap.get(dateStr)?.sessions ?? 0;
    if (s > maxSessions) maxSessions = s;
  }

  function toIntensity(count: number): number {
    if (count === 0 || maxSessions === 0) return 0;
    const ratio = count / maxSessions;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
  }

  // Assign week indices: week 0 starts with the first day's column
  // We want full week columns so offset by the day-of-week of startDate
  const startDow = getDay(startDate); // 0=Sun

  const cells: HeatmapCell[] = orderedDates.map(({ dateStr, date }, i) => {
    const data = dateMap.get(dateStr);
    const sessions = data?.sessions ?? 0;
    const tokens = data?.tokens ?? 0;
    const cost = data?.cost ?? 0;

    const dayOfWeek = getDay(date);
    // Position in the grid: shift by startDow so week columns align to Sunday rows
    const weekIndex = Math.floor((i + startDow) / 7);

    return {
      date: dateStr,
      dayOfWeek,
      weekIndex,
      sessions,
      tokens,
      cost,
      intensity: toIntensity(sessions),
    };
  });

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
