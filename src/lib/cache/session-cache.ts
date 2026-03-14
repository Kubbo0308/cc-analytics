import { SessionSummary } from "../types/analytics";

interface CacheEntry {
  summary: SessionSummary;
  mtime: number;
}

const MAX_CACHE_SIZE = 500;
const cache = new Map<string, CacheEntry>();

export function getCachedSession(sessionId: string, mtime: number): SessionSummary | null {
  const entry = cache.get(sessionId);
  if (entry && entry.mtime === mtime) {
    // Move to end (most recently used) by deleting and re-inserting
    cache.delete(sessionId);
    cache.set(sessionId, entry);
    return entry.summary;
  }
  return null;
}

export function setCachedSession(
  sessionId: string,
  mtime: number,
  summary: SessionSummary
): void {
  if (cache.has(sessionId)) {
    cache.delete(sessionId);
  }
  cache.set(sessionId, { summary, mtime });
  // Evict oldest entries if over limit
  while (cache.size > MAX_CACHE_SIZE) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
    else break;
  }
}

export function clearCache(): void {
  cache.clear();
}
