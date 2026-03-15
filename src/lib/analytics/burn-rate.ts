import { SessionSummary, BurnRateData } from "../types/analytics";
import { WEEK_STARTS_ON } from "../config";
import { utcStartOfWeek, utcDaysInMonth } from "../utils";

const MIN_ACTIVE_MS = 60_000; // 1 minute — minimum for meaningful hourly rate

export function calculateBurnRate(sessions: SessionSummary[]): BurnRateData {
  // Single clock reading to avoid midnight-boundary skew between derived values
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const todayStart = new Date(todayStr + "T00:00:00Z").getTime();
  const weekStart = utcStartOfWeek(now, WEEK_STARTS_ON).getTime();
  const monthStart = new Date(todayStr.slice(0, 7) + "-01T00:00:00Z").getTime();

  let todayCost = 0;
  let todaySessions = 0;
  let weekCost = 0;
  let monthCost = 0;

  // Sum active duration (ms) and cost across all sessions for rate calculation
  let totalActiveDurationMs = 0;
  let totalCostForRate = 0;
  const distinctDaySet = new Set<string>();

  for (const session of sessions) {
    if (!session.startTime) continue;
    const sessionStart = Date.parse(session.startTime);
    if (isNaN(sessionStart)) continue;

    // Guard against negative or non-finite activeDurationMs — skip both cost and time for consistency
    const duration = session.activeDurationMs;
    if (!Number.isFinite(duration) || duration <= 0) continue;

    totalActiveDurationMs += duration;
    totalCostForRate += session.estimatedCost;
    distinctDaySet.add(session.startTime.slice(0, 10));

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
  const activeHours = totalActiveDurationMs / (1000 * 60 * 60);
  const hourlyRate = totalActiveDurationMs >= MIN_ACTIVE_MS ? totalCostForRate / activeHours : 0;

  // dailyRate: actual cost per calendar day (not hourlyRate * 24)
  const dailyRate = distinctDaySet.size > 0 ? totalCostForRate / distinctDaySet.size : 0;

  // projectedMonthlyCost: extrapolate current month's spending to end of month
  const daysElapsed = Math.max(1, (now.getTime() - monthStart) / (1000 * 60 * 60 * 24));
  const daysInMonth = utcDaysInMonth(now);
  const projectedMonthlyCost = (monthCost / daysElapsed) * daysInMonth;

  return {
    hourlyRate,
    dailyRate,
    todayCost,
    todaySessions,
    weekCost,
    monthCost,
    projectedMonthlyCost,
  };
}
