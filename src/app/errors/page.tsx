import { fetchErrorAnalysis, fetchFilterOptions } from "@/app/actions/analytics";
import { Header } from "@/components/layout/header";
import { StatCard } from "@/components/cards/stat-card";
import { CountPieChart } from "@/components/charts/cost-pie-chart";
import { ToolFrequencyChart } from "@/components/charts/tool-frequency-chart";
import { ChartCard } from "@/components/ui/chart-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AlertTriangle } from "lucide-react";
import { CHART_PALETTE, calcBarChartHeight, CHART_COLORS } from "@/lib/chart-utils";
import { formatErrorType } from "@/lib/analytics/error-analyzer";
import { formatPercent } from "@/lib/format";
import { FilterBar } from "@/components/filters/filter-bar";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";

export default async function ErrorsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = parseFilterParams(params);

  const [analysis, filterOptions] = await Promise.all([
    fetchErrorAnalysis(filters),
    fetchFilterOptions(),
  ]);

  const { projects, models: availableModels } = filterOptions;

  const {
    errorsByType,
    errorsByTool,
    topErrors,
    totalErrors,
    totalToolCalls,
    overallSuccessRate,
  } = analysis;

  // Build sortedErrorTypes once and derive both topErrorType and pieData from it
  const sortedErrorTypes = Object.entries(errorsByType).sort(
    ([, a], [, b]) => b - a
  );

  const topErrorType = sortedErrorTypes[0]?.[0] ?? "none";

  const pieData = sortedErrorTypes.map(([type, count], index) => ({
    name: formatErrorType(type),
    value: count,
    color: CHART_PALETTE[index % CHART_PALETTE.length],
  }));

  // Derive most error-prone tool (highest failure count)
  const mostErrorProneTool =
    Object.entries(errorsByTool)
      .filter(([, s]) => s.failure > 0)
      .sort(([, a], [, b]) => b.failure - a.failure)[0]?.[0] ?? "none";

  // Bar chart data for tool success/failure (top 20 by failure count)
  const toolChartData = Object.entries(errorsByTool)
    .sort(([, a], [, b]) => b.failure - a.failure)
    .slice(0, 20)
    .map(([name, stats]) => ({
      name,
      success: stats.success,
      failure: stats.failure,
    }));

  return (
    <div className="space-y-6">
      <Header
        title="Error Analysis"
        description="Tool failure patterns and error classification across all sessions"
      />
      <FilterBar projects={projects} models={availableModels} />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard
          title="Total Errors"
          value={totalErrors.toLocaleString()}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatCard
          title="Success Rate"
          value={formatPercent(overallSuccessRate)}
          description={`${totalToolCalls.toLocaleString()} total tool calls`}
        />
        <StatCard
          title="Top Error Type"
          value={formatErrorType(topErrorType)}
          description={
            topErrorType !== "none"
              ? `${(errorsByType[topErrorType] ?? 0).toLocaleString()} occurrences`
              : undefined
          }
        />
        <StatCard
          title="Most Error-Prone Tool"
          value={mostErrorProneTool}
          description={
            mostErrorProneTool !== "none"
              ? `${(errorsByTool[mostErrorProneTool]?.failure ?? 0).toLocaleString()} failures`
              : undefined
          }
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {pieData.length > 0 ? (
          <ChartCard title="Error Types Distribution">
            <CountPieChart data={pieData} height={280} />
          </ChartCard>
        ) : null}

        {toolChartData.length > 0 ? (
          <ChartCard title="Tool Success vs Failure (Top 20 by failures)">
            <ToolFrequencyChart
              data={toolChartData}
              bars={[
                {
                  dataKey: "success",
                  fill: CHART_COLORS.success,
                  name: "Success",
                  stackId: "stack",
                },
                {
                  dataKey: "failure",
                  fill: CHART_COLORS.danger,
                  name: "Failure",
                  stackId: "stack",
                },
              ]}
              showLegend
              height={calcBarChartHeight(toolChartData.length)}
            />
          </ChartCard>
        ) : null}
      </div>

      {/* Error patterns table */}
      <ChartCard title="Detailed Error Patterns">
          {topErrors.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              No error data found. Tool errors will appear here once sessions
              are processed.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-zinc-800 hover:bg-transparent">
                  <TableHead scope="col" className="text-zinc-400">Error Type</TableHead>
                  <TableHead scope="col" className="text-zinc-400">Tool</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">
                    Count
                  </TableHead>
                  <TableHead scope="col" className="text-zinc-400">Sample Message</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topErrors.map((error, index) => (
                  <TableRow
                    key={`${error.type}-${error.toolName}-${index}`}
                    className="border-zinc-800 hover:bg-zinc-800/50"
                  >
                    <TableCell className="font-medium text-zinc-100">
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        {formatErrorType(error.type)}
                      </span>
                    </TableCell>
                    <TableCell className="text-zinc-300">
                      {error.toolName}
                    </TableCell>
                    <TableCell className="text-right text-zinc-300 tabular-nums">
                      {error.count.toLocaleString()}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-zinc-500">
                      {error.message}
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
