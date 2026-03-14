import { fetchSessions, fetchFilterOptions } from "@/app/actions/analytics";
import { Header } from "@/components/layout/header";
import { StatCard } from "@/components/cards/stat-card";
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
import { Hammer } from "lucide-react";
import { mergeCountMap } from "@/lib/utils";
import { calcBarChartHeight, CHART_COLORS } from "@/lib/chart-utils";
import { FilterBar } from "@/components/filters/filter-bar";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";

function ToolSection({
  title,
  tools,
  color,
  emptyMessage,
}: {
  title: string;
  tools: Array<{ name: string; count: number }>;
  color: string;
  emptyMessage: string;
}) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-zinc-100">{title}</h2>

      {tools.length > 0 ? (
        <ChartCard title="Frequency (Top 20)">
          <ToolFrequencyChart
            data={tools.slice(0, 20)}
            height={calcBarChartHeight(tools.length)}
            color={color}
          />
        </ChartCard>
      ) : null}

      <ChartCard title={`All ${title}`}>
        {tools.length === 0 ? (
          <p className="py-8 text-center text-sm text-zinc-500">
            {emptyMessage}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-zinc-800 hover:bg-transparent">
                <TableHead scope="col" className="text-zinc-400">Tool Name</TableHead>
                <TableHead scope="col" className="text-right text-zinc-400">Usage Count</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tools.map((tool) => (
                <TableRow
                  key={tool.name}
                  className="border-zinc-800 hover:bg-zinc-800/50"
                >
                  <TableCell className="font-medium text-zinc-100">
                    {tool.name}
                  </TableCell>
                  <TableCell className="text-right text-zinc-300 tabular-nums">
                    {tool.count.toLocaleString()}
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

export default async function ToolsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = parseFilterParams(params);

  const [sessions, filterOptions] = await Promise.all([
    fetchSessions(filters),
    fetchFilterOptions(),
  ]);

  const { projects, models: availableModels } = filterOptions;

  const builtinMap = new Map<string, number>();
  const mcpMap = new Map<string, number>();

  for (const session of sessions) {
    mergeCountMap(builtinMap, session.tools);
    mergeCountMap(mcpMap, session.mcpTools);
  }

  const builtinTools = Array.from(builtinMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const mcpTools = Array.from(mcpMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const totalBuiltin = builtinTools.reduce((s, t) => s + t.count, 0);
  const totalMcp = mcpTools.reduce((s, t) => s + t.count, 0);

  return (
    <div className="space-y-6">
      <Header
        title="Tool Analysis"
        description="Usage breakdown of built-in and MCP tools"
      />
      <FilterBar projects={projects} models={availableModels} />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard
          title="Built-in Tools"
          value={builtinTools.length}
          icon={<Hammer className="h-4 w-4" />}
        />
        <StatCard
          title="Built-in Uses"
          value={totalBuiltin.toLocaleString()}
        />
        <StatCard
          title="MCP Tools"
          value={mcpTools.length}
        />
        <StatCard
          title="MCP Uses"
          value={totalMcp.toLocaleString()}
        />
      </div>

      <ToolSection
        title="Built-in Tools"
        tools={builtinTools}
        color={CHART_COLORS.primary}
        emptyMessage="No built-in tool usage data found"
      />

      <ToolSection
        title="MCP Tools"
        tools={mcpTools}
        color={CHART_COLORS.success}
        emptyMessage="No MCP tool usage data found"
      />
    </div>
  );
}
