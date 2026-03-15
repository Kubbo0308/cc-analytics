import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Lexicographic comparator for ISO date strings (yyyy-MM-dd, yyyy-MM, or full ISO). */
export function compareISODate(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Offset an ISO date string (yyyy-MM-dd) by N days in UTC. */
export function offsetDayUTC(isoDate: string, delta: number): string {
  const d = new Date(isoDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Get today's date as a yyyy-MM-dd string in UTC. */
export function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

/** UTC start-of-week as a Date (midnight UTC). */
export function utcStartOfWeek(date: Date, weekStartsOn: number): Date {
  const diff = (date.getUTCDay() - weekStartsOn + 7) % 7;
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() - diff);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/** Number of days in the UTC month of the given date. */
export function utcDaysInMonth(date: Date): number {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
}

/** Merge counts from a Record into a Map accumulator. */
export function mergeCountMap(
  target: Map<string, number>,
  source: Record<string, number>
): void {
  for (const [key, count] of Object.entries(source)) {
    target.set(key, (target.get(key) ?? 0) + count);
  }
}
