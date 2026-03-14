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
import { GitBranch } from "lucide-react";
import { formatCost, formatDuration } from "@/lib/format";
import { calcBarChartHeight, CHART_COLORS } from "@/lib/chart-utils";
import { FilterBar } from "@/components/filters/filter-bar";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";

interface BranchData {
  branch: string;
  project: string;
  sessions: number;
  totalCost: number;
  totalDurationMs: number;
  isFeatureBranch: boolean;
}

const MAIN_BRANCHES = new Set(["main", "master", "develop", "dev"]);

export default async function BranchesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = parseFilterParams(params);

  const [sessions, filterOptions] = await Promise.all([
    fetchSessions(filters),
    fetchFilterOptions(),
  ]);

  const { projects, models: availableModels } = filterOptions;

  // Aggregate branch data
  const branchMap = new Map<string, BranchData>();

  for (const session of sessions) {
    const branch = session.gitBranch || "(no branch)";
    const key = `${session.projectName}::${branch}`;
    const existing = branchMap.get(key);

    if (existing) {
      existing.sessions += 1;
      existing.totalCost += session.estimatedCost;
      existing.totalDurationMs += session.activeDurationMs;
    } else {
      branchMap.set(key, {
        branch,
        project: session.projectName,
        sessions: 1,
        totalCost: session.estimatedCost,
        totalDurationMs: session.activeDurationMs,
        isFeatureBranch: !MAIN_BRANCHES.has(branch),
      });
    }
  }

  const branches = Array.from(branchMap.values())
    .sort((a, b) => b.totalCost - a.totalCost);

  // Summary stats
  const featureBranches = branches.filter((b) => b.isFeatureBranch);
  const mainBranches = branches.filter((b) => !b.isFeatureBranch);
  const featureCost = featureBranches.reduce((s, b) => s + b.totalCost, 0);
  const mainCost = mainBranches.reduce((s, b) => s + b.totalCost, 0);
  const uniqueBranches = new Set(branches.map((b) => b.branch)).size;

  // Chart data: top branches by cost
  const topBranchChart = branches.slice(0, 15).map((b) => ({
    name: `${b.project}/${b.branch}`,
    count: b.sessions,
  }));

  // Pie: feature vs main cost
  const pieData = [
    { name: "Feature branches", value: featureCost, color: CHART_COLORS.primary },
    { name: "Main branches", value: mainCost, color: CHART_COLORS.success },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      <Header
        title="Branch Analysis"
        description="Cost and usage breakdown by git branch"
      />
      <FilterBar projects={projects} models={availableModels} />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard
          title="Unique Branches"
          value={uniqueBranches}
          icon={<GitBranch className="h-4 w-4" />}
        />
        <StatCard
          title="Feature Branch Cost"
          value={formatCost(featureCost)}
          description={`${featureBranches.length} branches`}
        />
        <StatCard
          title="Main Branch Cost"
          value={formatCost(mainCost)}
          description={`${mainBranches.length} branches`}
        />
        <StatCard
          title="Feature/Main Ratio"
          value={mainCost > 0 ? `${(featureCost / mainCost).toFixed(1)}x` : "N/A"}
        />
      </div>

      {/* Charts */}
      {branches.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard title="Sessions by Branch (Top 15)">
            <ToolFrequencyChart
              data={topBranchChart}
              height={calcBarChartHeight(topBranchChart.length)}
              color={CHART_COLORS.secondary}
            />
          </ChartCard>

          <ChartCard title="Cost: Feature vs Main Branches">
            <CostPieChart data={pieData} height={280} />
          </ChartCard>
        </div>
      ) : null}

      {/* Branch table */}
      <ChartCard title="All Branches">
          {branches.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              No branch data found. Git branch info is extracted from session transcripts.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-zinc-800 hover:bg-transparent">
                  <TableHead scope="col" className="text-zinc-400">Branch</TableHead>
                  <TableHead scope="col" className="text-zinc-400">Project</TableHead>
                  <TableHead scope="col" className="text-zinc-400">Type</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Sessions</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Cost</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Avg Duration</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {branches.map((b) => (
                  <TableRow
                    key={`${b.project}-${b.branch}`}
                    className="border-zinc-800 hover:bg-zinc-800/50"
                  >
                    <TableCell className="font-medium text-zinc-100">
                      <div className="flex items-center gap-2">
                        <GitBranch className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        <span className="truncate max-w-xs">{b.branch}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-zinc-300 truncate max-w-xs">
                      {b.project}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          b.isFeatureBranch
                            ? "bg-blue-500/10 text-blue-400"
                            : "bg-green-500/10 text-green-400"
                        }`}
                      >
                        {b.isFeatureBranch ? "feature" : "main"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right text-zinc-300 tabular-nums">
                      {b.sessions.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right text-zinc-300 tabular-nums">
                      {formatCost(b.totalCost)}
                    </TableCell>
                    <TableCell className="text-right text-zinc-400 tabular-nums">
                      {b.sessions > 0
                        ? formatDuration(b.totalDurationMs / b.sessions)
                        : "-"}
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
