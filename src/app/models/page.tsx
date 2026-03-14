import { fetchSessions, fetchFilterOptions } from "@/app/actions/analytics";
import { Header } from "@/components/layout/header";
import { StatCard } from "@/components/cards/stat-card";
import { TokenBarChart } from "@/components/charts/token-bar-chart";
import { CostPieChart } from "@/components/charts/cost-pie-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartCard } from "@/components/ui/chart-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatTokens, formatCost } from "@/lib/format";
import { getModelColor, getModelDisplayName } from "@/lib/config";
import { ModelUsage } from "@/lib/types/analytics";
import { FilterBar } from "@/components/filters/filter-bar";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";

export default async function ModelsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = parseFilterParams(params);

  const [sessions, filterOptions] = await Promise.all([
    fetchSessions(filters),
    fetchFilterOptions(),
  ]);

  const { projects, models: availableModels } = filterOptions;

  // Aggregate model usage across all sessions
  const modelMap = new Map<string, ModelUsage>();

  for (const session of sessions) {
    for (const [model, usage] of Object.entries(session.models)) {
      const existing = modelMap.get(model);
      if (existing) {
        existing.inputTokens += usage.inputTokens;
        existing.outputTokens += usage.outputTokens;
        existing.cacheCreationTokens += usage.cacheCreationTokens;
        existing.cacheReadTokens += usage.cacheReadTokens;
        existing.callCount += usage.callCount;
        existing.estimatedCost += usage.estimatedCost;
      } else {
        modelMap.set(model, { ...usage });
      }
    }
  }

  const models = Array.from(modelMap.entries())
    .map(([modelId, usage]) => ({ ...usage, model: modelId }))
    .sort((a, b) => b.estimatedCost - a.estimatedCost);

  if (models.length === 0) {
    return (
      <div className="space-y-6">
        <Header title="Model Analysis" description="Token usage and cost breakdown by model" />
        <FilterBar projects={projects} models={availableModels} />
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="py-16 text-center text-sm text-zinc-500">
            No model usage data found. Run some Claude Code sessions first.
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalCost = models.reduce((s, m) => s + m.estimatedCost, 0);
  const totalTokens = models.reduce(
    (s, m) => s + m.inputTokens + m.outputTokens + m.cacheReadTokens + m.cacheCreationTokens,
    0
  );
  const totalCalls = models.reduce((s, m) => s + m.callCount, 0);

  const barChartData = models.map((m) => ({
    name: getModelDisplayName(m.model),
    inputTokens: m.inputTokens,
    outputTokens: m.outputTokens,
    cacheReadTokens: m.cacheReadTokens,
    cacheCreationTokens: m.cacheCreationTokens,
  }));

  const pieData = models.map((m) => ({
    name: getModelDisplayName(m.model),
    value: m.estimatedCost,
    color: getModelColor(m.model),
  }));

  return (
    <div className="space-y-6">
      <Header
        title="Model Analysis"
        description="Token usage and cost breakdown by model"
      />
      <FilterBar projects={projects} models={availableModels} />

      {/* Summary stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Total Cost" value={formatCost(totalCost)} />
        <StatCard title="Total Tokens" value={formatTokens(totalTokens)} />
        <StatCard title="Total API Calls" value={totalCalls.toLocaleString()} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Token Type Breakdown by Model">
          <TokenBarChart data={barChartData} height={280} />
        </ChartCard>

        <ChartCard title="Cost Distribution">
          <CostPieChart data={pieData} height={280} />
        </ChartCard>
      </div>

      {/* Per-model stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {models.map((m) => (
          <Card key={m.model} className="bg-zinc-900 border-zinc-800">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-zinc-100">
                {getModelDisplayName(m.model)}
              </CardTitle>
              <p className="text-xs text-zinc-500 truncate">{m.model}</p>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Cost</span>
                <span className="text-zinc-100 font-medium">
                  {formatCost(m.estimatedCost)}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Input tokens</span>
                <span className="text-zinc-100">{formatTokens(m.inputTokens)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Output tokens</span>
                <span className="text-zinc-100">{formatTokens(m.outputTokens)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Cache read</span>
                <span className="text-zinc-100">{formatTokens(m.cacheReadTokens)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">API calls</span>
                <span className="text-zinc-100">{m.callCount.toLocaleString()}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Model comparison table */}
      <ChartCard title="Model Comparison">
        <Table>
          <TableHeader>
            <TableRow className="border-zinc-800 hover:bg-transparent">
              <TableHead scope="col" className="text-zinc-400">Model</TableHead>
              <TableHead scope="col" className="text-right text-zinc-400">Cost</TableHead>
              <TableHead scope="col" className="text-right text-zinc-400">Total Tokens</TableHead>
              <TableHead scope="col" className="text-right text-zinc-400">API Calls</TableHead>
              <TableHead scope="col" className="text-right text-zinc-400">Cost/Call</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {models.map((m) => {
              const total =
                m.inputTokens +
                m.outputTokens +
                m.cacheReadTokens +
                m.cacheCreationTokens;
              return (
                <TableRow key={m.model} className="border-zinc-800 hover:bg-zinc-800/50">
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: getModelColor(m.model) }}
                      />
                      <div>
                        <div className="text-zinc-100 text-sm">
                          {getModelDisplayName(m.model)}
                        </div>
                        <div className="text-zinc-500 text-xs truncate max-w-xs">
                          {m.model}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right text-zinc-300 tabular-nums">
                    {formatCost(m.estimatedCost)}
                  </TableCell>
                  <TableCell className="text-right text-zinc-300 tabular-nums">
                    {formatTokens(total)}
                  </TableCell>
                  <TableCell className="text-right text-zinc-300 tabular-nums">
                    {m.callCount.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right text-zinc-300 tabular-nums">
                    {m.callCount > 0
                      ? formatCost(m.estimatedCost / m.callCount)
                      : "$0.00"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </ChartCard>
    </div>
  );
}
