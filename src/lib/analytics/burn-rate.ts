import { startOfDay, startOfWeek, startOfMonth } from "date-fns";
import { SessionSummary, BurnRateData } from "../types/analytics";
import { WEEK_STARTS_ON } from "../config";

export function calculateBurnRate(sessions: SessionSummary[]): BurnRateData {
  const now = new Date();
  const todayStart = startOfDay(now).getTime();
  const weekStart = startOfWeek(now, { weekStartsOn: WEEK_STARTS_ON }).getTime();
  const monthStart = startOfMonth(now).getTime();

  let todayCost = 0;
  let todaySessions = 0;
  let weekCost = 0;
  let monthCost = 0;

  // Sum active duration (ms) and cost across all sessions for rate calculation
  let totalActiveDurationMs = 0;
  let totalCostForRate = 0;
  const distinctDaySet = new Set<string>();

  for (const session of sessions) {
    const sessionStart = new Date(session.startTime).getTime();
    if (isNaN(sessionStart)) continue;

    // Accumulate for rate calculation (all-time data for a stable average)
    totalActiveDurationMs += session.activeDurationMs;
    totalCostForRate += session.estimatedCost;
    if (session.startTime) distinctDaySet.add(session.startTime.slice(0, 10));

    if (sessionStart >= todayStart) {
      todayCost += session.estimatedCost;
      todaySessions += 1;
    }

    if (sessionStart >= weekStart) {
      weekCost += session.estimatedCost;
    }

    if (sessionStart >= monthStart) {
      monthCost += session.estimatedCost;
    }
  }

  // $/hr based on total active time vs total cost
  // Guard against near-zero durations that would produce wildly inflated rates
  const activeHours = totalActiveDurationMs / (1000 * 60 * 60);
  const hourlyRate = activeHours > 0.01 ? totalCostForRate / activeHours : 0;

  // dailyRate: actual cost per calendar day (not hourlyRate * 24)
  const dailyRate = distinctDaySet.size > 0 ? totalCostForRate / distinctDaySet.size : 0;

  return {
    hourlyRate,
    dailyRate,
    todayCost,
    todaySessions,
    weekCost,
    monthCost,
  };
}
