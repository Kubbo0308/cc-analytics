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
import { Brain } from "lucide-react";
import { mergeCountMap } from "@/lib/utils";
import { calcBarChartHeight, CHART_COLORS } from "@/lib/chart-utils";
import { formatPercent } from "@/lib/format";
import { FilterBar } from "@/components/filters/filter-bar";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";

export default async function SkillsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = parseFilterParams(params);

  const [sessions, filterOptions] = await Promise.all([
    fetchSessions(filters),
    fetchFilterOptions(),
  ]);

  const { projects, models: availableModels } = filterOptions;

  const skillMap = new Map<string, number>();
  let sessionsWithSkills = 0;

  for (const session of sessions) {
    mergeCountMap(skillMap, session.skills);
    if (Object.keys(session.skills).length > 0) sessionsWithSkills++;
  }

  const skills = Array.from(skillMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const totalUses = skills.reduce((s, sk) => s + sk.count, 0);
  const chartData = skills.slice(0, 20);

  return (
    <div className="space-y-6">
      <Header
        title="Skills Analysis"
        description="Usage breakdown of Claude Code skills"
      />
      <FilterBar projects={projects} models={availableModels} />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Unique Skills"
          value={skills.length}
          icon={<Brain className="h-4 w-4" />}
        />
        <StatCard title="Total Skill Uses" value={totalUses.toLocaleString()} />
        <StatCard
          title="Sessions with Skills"
          value={sessionsWithSkills}
        />
      </div>

      {/* Frequency chart */}
      {skills.length > 0 ? (
        <ChartCard title="Skill Usage Frequency (Top 20)">
          <ToolFrequencyChart
            data={chartData}
            height={calcBarChartHeight(chartData.length, 32)}
            color={CHART_COLORS.secondary}
          />
        </ChartCard>
      ) : null}

      {/* Skills table */}
      <ChartCard title="All Skills">
          {skills.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              No skill usage data found
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-zinc-800 hover:bg-transparent">
                  <TableHead scope="col" className="text-zinc-400">Skill Name</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Usage Count</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">% of Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {skills.map((skill) => (
                  <TableRow
                    key={skill.name}
                    className="border-zinc-800 hover:bg-zinc-800/50"
                  >
                    <TableCell className="font-medium text-zinc-100">
                      {skill.name}
                    </TableCell>
                    <TableCell className="text-right text-zinc-300 tabular-nums">
                      {skill.count.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right text-zinc-400 tabular-nums">
                      {totalUses > 0
                        ? formatPercent((skill.count / totalUses) * 100)
                        : "0%"}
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
