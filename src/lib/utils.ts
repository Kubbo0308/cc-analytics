import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Lexicographic comparator for ISO date strings (yyyy-MM-dd, yyyy-MM, or full ISO). */
export function compareISODate(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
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
