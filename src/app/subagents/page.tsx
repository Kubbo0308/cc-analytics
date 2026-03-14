import { fetchSessions, fetchFilterOptions } from "@/app/actions/analytics";
import { Header } from "@/components/layout/header";
import { StatCard } from "@/components/cards/stat-card";
import { ToolFrequencyChart } from "@/components/charts/tool-frequency-chart";
import { CostPieChart } from "@/components/charts/cost-pie-chart";
import { ChartCard } from "@/components/ui/chart-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCost } from "@/lib/format";
import { CHART_PALETTE, calcBarChartHeight, CHART_COLORS } from "@/lib/chart-utils";
import { BarChart3 } from "lucide-react";
import { FilterBar } from "@/components/filters/filter-bar";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";

export default async function SubagentsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = parseFilterParams(params);

  const [sessions, filterOptions] = await Promise.all([
    fetchSessions(filters),
    fetchFilterOptions(),
  ]);

  const { projects, models: availableModels } = filterOptions;

  // Aggregate subagent usage
  const subagentMap = new Map<string, { count: number; cost: number }>();

  for (const session of sessions) {
    for (const subagent of session.subagents) {
      const existing = subagentMap.get(subagent.agentType);
      const cost = subagent.tokenUsage?.estimatedCost ?? 0;
      if (existing) {
        existing.count += 1;
        existing.cost += cost;
      } else {
        subagentMap.set(subagent.agentType, { count: 1, cost });
      }
    }
  }

  const subagents = Array.from(subagentMap.entries())
    .map(([type, data]) => ({ type, ...data }))
    .sort((a, b) => b.count - a.count);

  const totalSpawns = subagents.reduce((s, a) => s + a.count, 0);
  const totalCost = subagents.reduce((s, a) => s + a.cost, 0);

  const chartData = subagents.slice(0, 15).map((a) => ({
    name: a.type,
    count: a.count,
  }));

  const pieData = subagents.slice(0, 8).map((a, i) => ({
    name: a.type,
    value: a.cost,
    color: CHART_PALETTE[i % CHART_PALETTE.length],
  }));

  return (
    <div className="space-y-6">
      <Header
        title="Subagent Analysis"
        description="Breakdown of spawned subagents and their costs"
      />
      <FilterBar projects={projects} models={availableModels} />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Subagent Spawns"
          value={totalSpawns.toLocaleString()}
          icon={<BarChart3 className="h-4 w-4" />}
        />
        <StatCard
          title="Unique Subagent Types"
          value={subagents.length}
        />
        <StatCard
          title="Total Subagent Cost"
          value={formatCost(totalCost)}
        />
      </div>

      {/* Charts */}
      {subagents.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard title="Subagent Type Frequency">
            <ToolFrequencyChart
              data={chartData}
              height={calcBarChartHeight(chartData.length)}
              color={CHART_COLORS.primary}
            />
          </ChartCard>

          <ChartCard title="Cost Breakdown by Subagent">
            <CostPieChart data={pieData} height={280} />
          </ChartCard>
        </div>
      ) : null}

      {/* Table */}
      <ChartCard title="Subagent Details">
          {subagents.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              No subagent data found
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-zinc-800 hover:bg-transparent">
                  <TableHead scope="col" className="text-zinc-400">Subagent Type</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Spawn Count</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Estimated Cost</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Avg Cost/Spawn</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subagents.map((agent) => (
                  <TableRow
                    key={agent.type}
                    className="border-zinc-800 hover:bg-zinc-800/50"
                  >
                    <TableCell className="font-medium text-zinc-100">
                      {agent.type}
                    </TableCell>
                    <TableCell className="text-right text-zinc-300 tabular-nums">
                      {agent.count.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right text-zinc-300 tabular-nums">
                      {formatCost(agent.cost)}
                    </TableCell>
                    <TableCell className="text-right text-zinc-400 tabular-nums">
                      {agent.count > 0
                        ? formatCost(agent.cost / agent.count)
                        : "$0.00"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
      </ChartCard>
    </div>
  );
}
