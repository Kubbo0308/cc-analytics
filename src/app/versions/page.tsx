import { fetchSessions, fetchFilterOptions, fetchTimeline } from "@/app/actions/analytics";
import { Header } from "@/components/layout/header";
import { StatCard } from "@/components/cards/stat-card";
import { TimelineChart } from "@/components/charts/timeline-chart";
import { ChartCard } from "@/components/ui/chart-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tag } from "lucide-react";
import { formatCost, formatTokens, formatPercent, formatDate, computeCacheEfficiency } from "@/lib/format";
import { FilterBar } from "@/components/filters/filter-bar";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";
import { CHART_COLORS } from "@/lib/chart-utils";

interface VersionData {
  version: string;
  sessions: number;
  totalTokens: number;
  totalCost: number;
  inputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  errorCount: number;
  toolCalls: number;
  toolFailures: number;
  firstSeen: string;
  lastSeen: string;
}

export default async function VersionsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = parseFilterParams(params);

  const [sessions, filterOptions, costTimeline] = await Promise.all([
    fetchSessions(filters),
    fetchFilterOptions(),
    fetchTimeline(filters, "daily"),
  ]);

  const { projects, models: availableModels } = filterOptions;

  // Aggregate version data
  const versionMap = new Map<string, VersionData>();

  for (const session of sessions) {
    const version = session.version || "unknown";
    const existing = versionMap.get(version);

    const sessionTokens = session.totalInputTokens + session.totalOutputTokens;
    const sessionErrors = session.errors.length;
    let toolCalls = 0;
    let toolFailures = 0;
    for (const stats of Object.values(session.toolSuccessRate)) {
      toolCalls += stats.success + stats.failure;
      toolFailures += stats.failure;
    }

    if (existing) {
      existing.sessions += 1;
      existing.totalTokens += sessionTokens;
      existing.totalCost += session.estimatedCost;
      existing.inputTokens += session.totalInputTokens;
      existing.cacheReadTokens += session.totalCacheReadTokens;
      existing.cacheCreationTokens += session.totalCacheCreationTokens;
      existing.errorCount += sessionErrors;
      existing.toolCalls += toolCalls;
      existing.toolFailures += toolFailures;
      if (session.startTime && (!existing.firstSeen || session.startTime < existing.firstSeen)) {
        existing.firstSeen = session.startTime;
      }
      const sessionEnd = session.endTime || session.startTime;
      if (sessionEnd && sessionEnd > existing.lastSeen) {
        existing.lastSeen = sessionEnd;
      }
    } else {
      versionMap.set(version, {
        version,
        sessions: 1,
        totalTokens: sessionTokens,
        totalCost: session.estimatedCost,
        inputTokens: session.totalInputTokens,
        cacheReadTokens: session.totalCacheReadTokens,
        cacheCreationTokens: session.totalCacheCreationTokens,
        errorCount: sessionErrors,
        toolCalls,
        toolFailures,
        firstSeen: session.startTime,
        lastSeen: session.endTime || session.startTime,
      });
    }
  }

  const versions = Array.from(versionMap.values())
    .sort((a, b) => {
      const at = a.lastSeen || "";
      const bt = b.lastSeen || "";
      return bt < at ? -1 : bt > at ? 1 : 0;
    });

  const currentVersion = versions[0]?.version ?? "unknown";
  const totalVersions = versions.length;

  return (
    <div className="space-y-6">
      <Header
        title="Version Analysis"
        description="Claude Code version tracking and efficiency comparison"
      />
      <FilterBar projects={projects} models={availableModels} />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard
          title="Most Recent Version"
          value={currentVersion}
          icon={<Tag className="h-4 w-4" />}
        />
        <StatCard
          title="Versions Seen"
          value={totalVersions}
        />
        <StatCard
          title="Total Sessions"
          value={sessions.length.toLocaleString()}
        />
        <StatCard
          title="Total Cost"
          value={formatCost(versions.reduce((s, v) => s + v.totalCost, 0))}
        />
      </div>

      {/* Cost over time */}
      {costTimeline.length > 0 ? (
        <ChartCard title="Cost Over Time">
          <TimelineChart
            data={costTimeline}
            dataKey="cost"
            color={CHART_COLORS.success}
            height={250}
          />
        </ChartCard>
      ) : null}

      {/* Version comparison table */}
      <ChartCard title="Version Comparison">
          {versions.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              No version data found. Version info is extracted from session transcripts.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-zinc-800 hover:bg-transparent">
                  <TableHead scope="col" className="text-zinc-400">Version</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Sessions</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Cost</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Tokens/Session</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Cache Efficiency</TableHead>
                  <TableHead scope="col" className="text-right text-zinc-400">Error Rate</TableHead>
                  <TableHead scope="col" className="text-zinc-400">First Seen</TableHead>
                  <TableHead scope="col" className="text-zinc-400">Last Seen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {versions.map((v) => {
                  const cacheEfficiency = computeCacheEfficiency(v.cacheReadTokens, v.inputTokens);
                  const errorRate = v.toolCalls > 0
                    ? (v.toolFailures / v.toolCalls) * 100
                    : 0;

                  return (
                    <TableRow
                      key={v.version}
                      className="border-zinc-800 hover:bg-zinc-800/50"
                    >
                      <TableCell className="font-medium text-zinc-100">
                        <div className="flex items-center gap-2">
                          <Tag className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                          {v.version}
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-zinc-300 tabular-nums">
                        {v.sessions.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right text-zinc-300 tabular-nums">
                        {formatCost(v.totalCost)}
                      </TableCell>
                      <TableCell className="text-right text-zinc-300 tabular-nums">
                        {v.sessions > 0
                          ? formatTokens(Math.round(v.totalTokens / v.sessions))
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span
                          className={
                            cacheEfficiency >= 70
                              ? "text-green-400"
                              : cacheEfficiency >= 40
                                ? "text-yellow-400"
                                : "text-zinc-400"
                          }
                        >
                          {formatPercent(cacheEfficiency)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span
                          className={
                            errorRate > 10
                              ? "text-red-400"
                              : errorRate > 5
                                ? "text-yellow-400"
                                : "text-zinc-400"
                          }
                        >
                          {formatPercent(errorRate)}
                        </span>
                      </TableCell>
                      <TableCell className="text-zinc-400 text-xs">
                        {v.firstSeen ? formatDate(v.firstSeen) : "-"}
                      </TableCell>
                      <TableCell className="text-zinc-400 text-xs">
                        {v.lastSeen ? formatDate(v.lastSeen) : "-"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
      </ChartCard>
    </div>
  );
}
