import path from "path";
import { CHART_COLORS } from "./chart-utils";

// Anthropic pricing per 1M tokens
export const MODEL_PRICING: Record<
  string,
  { input: number; output: number; cacheCreation: number; cacheRead: number }
> = {
  "claude-opus-4-6": {
    input: 15,
    output: 75,
    cacheCreation: 18.75,
    cacheRead: 1.5,
  },
  "claude-opus-4-5-20250514": {
    input: 15,
    output: 75,
    cacheCreation: 18.75,
    cacheRead: 1.5,
  },
  "claude-sonnet-4-6": {
    input: 3,
    output: 15,
    cacheCreation: 3.75,
    cacheRead: 0.3,
  },
  "claude-sonnet-4-5-20250514": {
    input: 3,
    output: 15,
    cacheCreation: 3.75,
    cacheRead: 0.3,
  },
  "claude-haiku-4-5-20251001": {
    input: 0.8,
    output: 4,
    cacheCreation: 1,
    cacheRead: 0.08,
  },
  default: {
    input: 3,
    output: 15,
    cacheCreation: 3.75,
    cacheRead: 0.3,
  },
};

export function getModelPricing(
  model: string
): { input: number; output: number; cacheCreation: number; cacheRead: number } {
  if (MODEL_PRICING[model]) return MODEL_PRICING[model];
  // Prefix-based fallback for versioned model strings (e.g., "claude-opus-4-6-20250901")
  if (model.includes("opus")) return MODEL_PRICING["claude-opus-4-6"];
  if (model.includes("sonnet")) return MODEL_PRICING["claude-sonnet-4-6"];
  if (model.includes("haiku")) return MODEL_PRICING["claude-haiku-4-5-20251001"];
  return MODEL_PRICING["default"];
}

export function getClaudeProjectsDir(): string {
  return (
    process.env.CLAUDE_PROJECTS_DIR ||
    path.join(process.env.HOME || "~", ".claude", "projects")
  );
}

/** Standardized week start: 1 = Monday (ISO 8601). Used by burn-rate, timeline, and heatmap. */
export const WEEK_STARTS_ON = 1 as const;

export const MAX_CACHE_SIZE = 500;
export const MANIFEST_CACHE_TTL_MS = 30_000;
export const TOP_N = 10;

export function getModelDisplayName(model: string): string {
  if (model.includes("opus")) return "Opus";
  if (model.includes("sonnet")) return "Sonnet";
  if (model.includes("haiku")) return "Haiku";
  return model;
}

export function getModelColor(model: string): string {
  if (model.includes("opus")) return CHART_COLORS.secondary;
  if (model.includes("sonnet")) return CHART_COLORS.primary;
  if (model.includes("haiku")) return CHART_COLORS.success;
  return "#6b7280";
}
