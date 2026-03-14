import { fetchTimeline, fetchFilterOptions } from "@/app/actions/analytics";
import { Header } from "@/components/layout/header";
import { TimelineChart } from "@/components/charts/timeline-chart";
import { ChartCard } from "@/components/ui/chart-card";
import { EmptyState } from "@/components/ui/empty-state";
import { TimelineGranularityTabs } from "./timeline-granularity-tabs";
import { TimeGranularity, isTimeGranularity } from "@/lib/analytics/timeline-builder";
import { FilterBar } from "@/components/filters/filter-bar";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";
import { CHART_COLORS } from "@/lib/chart-utils";

export default async function TimelinePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawGranularity = typeof params.granularity === "string" ? params.granularity : "daily";
  const granularity: TimeGranularity = isTimeGranularity(rawGranularity)
    ? rawGranularity
    : "daily";

  const filters = parseFilterParams(params);

  const [timeline, filterOptions] = await Promise.all([
    fetchTimeline(filters, granularity),
    fetchFilterOptions(),
  ]);

  const { projects, models: availableModels } = filterOptions;

  const hasData = timeline.some(
    (point) => point.sessions > 0 || point.tokens > 0 || point.cost > 0
  );

  return (
    <div className="space-y-6">
      <Header
        title="Timeline"
        description="Usage trends over time"
      />
      <FilterBar projects={projects} models={availableModels} />

      {/* Granularity selector */}
      <TimelineGranularityTabs active={granularity} />

      {!hasData ? (
        <EmptyState message="No timeline data for the selected period. Try adjusting your filters or date range." />
      ) : (
        <>
          {/* Token usage chart */}
          <ChartCard title="Token Usage">
            <TimelineChart
              data={timeline}
              dataKey="tokens"
              color={CHART_COLORS.primary}
              height={250}
            />
          </ChartCard>

          {/* Cost chart */}
          <ChartCard title="Cost ($)">
            <TimelineChart
              data={timeline}
              dataKey="cost"
              color={CHART_COLORS.success}
              height={250}
            />
          </ChartCard>

          {/* Sessions chart */}
          <ChartCard title="Sessions">
            <TimelineChart
              data={timeline}
              dataKey="sessions"
              color={CHART_COLORS.secondary}
              height={250}
            />
          </ChartCard>
        </>
      )}
    </div>
  );
}
