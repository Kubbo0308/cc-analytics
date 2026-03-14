import { fetchOverview, fetchTimeline, fetchHeatmap, fetchBurnRate, fetchFilterOptions } from "@/app/actions/analytics";
import { Header } from "@/components/layout/header";
import { StatCard } from "@/components/cards/stat-card";
import { RankingCard } from "@/components/cards/ranking-card";
import { CostPieChart } from "@/components/charts/cost-pie-chart";
import { TimelineChart } from "@/components/charts/timeline-chart";
import { ActivityHeatmap } from "@/components/charts/activity-heatmap";
import { ExportButton } from "@/components/export-button";
import { FilterBar } from "@/components/filters/filter-bar";
import { ChartCard } from "@/components/ui/chart-card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatTokens, formatCost, formatDuration } from "@/lib/format";
import { getModelColor, getModelDisplayName } from "@/lib/config";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";
import { CHART_COLORS } from "@/lib/chart-utils";
import {
  Activity,
  Clock,
  DollarSign,
  Hash,
  Flame,
  CalendarDays,
  Zap,
  TrendingUp,
} from "lucide-react";

export default async function OverviewPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = parseFilterParams(params);

  const [overview, timeline, heatmap, burnRate, filterOptions] = await Promise.all([
    fetchOverview(filters),
    fetchTimeline(filters, "daily"),
    fetchHeatmap(filters),
    fetchBurnRate(filters),
    fetchFilterOptions(),
  ]);

  const { projects, models: availableModels } = filterOptions;

  const modelPieData = overview.topModels.map((m) => ({
    name: getModelDisplayName(m.model),
    value: m.cost,
    color: getModelColor(m.model),
  }));

  const topProjectItems = overview.topProjects.map((p) => ({
    name: p.name,
    value: p.sessions,
    formattedValue: `${p.sessions} sessions`,
  }));

  const toCountItems = (items: Array<{ name: string; count: number }>) =>
    items.map(({ name, count }) => ({
      name,
      value: count,
      formattedValue: count.toLocaleString(),
    }));

  const topToolItems = toCountItems(overview.topTools);
  const topMcpToolItems = toCountItems(overview.topMcpTools);
  const topSkillItems = toCountItems(overview.topSkills);

  if (overview.totalSessions === 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Header
            title="Overview"
            description="Your Claude Code usage at a glance"
          />
          <ExportButton filters={filters} />
        </div>
        <FilterBar projects={projects} models={availableModels} />
        <EmptyState message="No session data found. Run some Claude Code sessions to see analytics here." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Header
          title="Overview"
          description="Your Claude Code usage at a glance"
        />
        <ExportButton filters={filters} />
      </div>
      <FilterBar projects={projects} models={availableModels} />

      {/* Primary stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Sessions"
          value={overview.totalSessions}
          icon={<Hash className="h-4 w-4" />}
        />
        <StatCard
          title="Total Tokens"
          value={formatTokens(overview.totalTokens)}
          icon={<Activity className="h-4 w-4" />}
        />
        <StatCard
          title="Total Cost"
          value={formatCost(overview.totalCost)}
          icon={<DollarSign className="h-4 w-4" />}
        />
        <StatCard
          title="Active Time"
          value={formatDuration(overview.totalActiveDurationMs)}
          icon={<Clock className="h-4 w-4" />}
        />
      </div>

      {/* Burn rate stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Burn Rate"
          value={`${formatCost(burnRate.hourlyRate)}/hr`}
          description={`${formatCost(burnRate.dailyRate)}/day average`}
          icon={<Flame className="h-4 w-4" />}
        />
        <StatCard
          title="Today's Cost"
          value={formatCost(burnRate.todayCost)}
          description={`${burnRate.todaySessions} session${burnRate.todaySessions !== 1 ? "s" : ""} today · This week: ${formatCost(burnRate.weekCost)}`}
          icon={<CalendarDays className="h-4 w-4" />}
        />
        <StatCard
          title="Projected Monthly"
          value={formatCost(burnRate.projectedMonthlyCost)}
          description={`Based on ${formatCost(burnRate.monthCost)} spent this month`}
          icon={<TrendingUp className="h-4 w-4" />}
        />
      </div>

      {/* Cache efficiency + coding streak */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          title="Cache Efficiency"
          value={`${overview.cacheEfficiency.toFixed(1)}%`}
          description={`~${formatCost(overview.estimatedCacheSavings)} estimated savings`}
          icon={<Zap className="h-4 w-4" />}
        />
        <StatCard
          title="Coding Streak"
          value={overview.currentStreak === 0 ? "No active streak" : `${overview.currentStreak} day${overview.currentStreak !== 1 ? "s" : ""}`}
          description={overview.currentStreak > 0 ? "consecutive days with sessions" : "Start a session today to begin your streak"}
          icon={<TrendingUp className="h-4 w-4" />}
        />
      </div>

      {/* Per-session averages */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          title="Tokens / Session"
          value={formatTokens(overview.tokensPerSession)}
          description="average tokens per session"
          icon={<Activity className="h-4 w-4" />}
        />
        <StatCard
          title="Cost / Session"
          value={formatCost(overview.costPerSession)}
          description="average cost per session"
          icon={<DollarSign className="h-4 w-4" />}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Model Cost Breakdown">
          <CostPieChart data={modelPieData} height={280} />
        </ChartCard>

        <ChartCard title="Daily Sessions">
          <TimelineChart
            data={timeline}
            dataKey="sessions"
            color={CHART_COLORS.primary}
            height={280}
          />
        </ChartCard>
      </div>

      {/* Rankings row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <RankingCard
          title="Top Projects"
          items={topProjectItems}
          maxItems={5}
        />
        <RankingCard
          title="Top Tools"
          items={topToolItems}
          maxItems={5}
        />
        <RankingCard
          title="Top MCP Tools"
          items={topMcpToolItems}
          maxItems={5}
        />
        <RankingCard
          title="Top Skills"
          items={topSkillItems}
          maxItems={5}
        />
      </div>

      {/* Activity heatmap */}
      <ChartCard title="Activity">
        <ActivityHeatmap data={heatmap} />
      </ChartCard>
    </div>
  );
}
