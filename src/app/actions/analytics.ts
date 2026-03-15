"use server";

import {
  getOverview,
  getSessions,
  getTimeline,
  getErrorAnalysis,
  getHeatmap,
  getBurnRate,
  getFilterOptions,
  getSessionCount,
} from "@/lib/analytics/aggregator";
import {
  DashboardOverview,
  SessionSummary,
  TimelineDataPoint,
  FilterOptions,
  BurnRateData,
} from "@/lib/types/analytics";
import { TimeGranularity } from "@/lib/analytics/timeline-builder";
import { ErrorAnalysis } from "@/lib/analytics/error-analyzer";
import { HeatmapData } from "@/lib/analytics/heatmap-builder";

export async function fetchOverview(filters?: FilterOptions): Promise<DashboardOverview> {
  return getOverview(filters);
}

export async function fetchSessions(filters?: FilterOptions): Promise<SessionSummary[]> {
  return getSessions(filters);
}

export async function fetchTimeline(
  filters?: FilterOptions,
  granularity?: TimeGranularity
): Promise<TimelineDataPoint[]> {
  return getTimeline(filters, granularity);
}

export async function fetchErrorAnalysis(filters?: FilterOptions): Promise<ErrorAnalysis> {
  return getErrorAnalysis(filters);
}

export async function fetchHeatmap(filters?: FilterOptions, days?: number): Promise<HeatmapData> {
  return getHeatmap(filters, days);
}

export async function fetchBurnRate(filters?: FilterOptions): Promise<BurnRateData> {
  return getBurnRate(filters);
}

/** Fetch project & model lists for FilterBar dropdowns from cached data (no full reparse) */
export async function fetchFilterOptions(): Promise<{
  projects: string[];
  models: string[];
}> {
  return getFilterOptions();
}

/** Cheap session count from manifests (no full transcript parsing) */
export async function fetchSessionCount(): Promise<number> {
  return getSessionCount();
}
