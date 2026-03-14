import { fetchSessions, fetchFilterOptions } from "@/app/actions/analytics";
import { Header } from "@/components/layout/header";
import { StatCard } from "@/components/cards/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCost, formatDate } from "@/lib/format";
import { FolderOpen } from "lucide-react";
import { mergeCountMap } from "@/lib/utils";
import { FilterBar } from "@/components/filters/filter-bar";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";

export default async function WorkspacesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = parseFilterParams(params);

  const [sessions, filterOptions] = await Promise.all([
    fetchSessions(filters),
    fetchFilterOptions(),
  ]);

  const { projects: filterProjects, models: availableModels } = filterOptions;

  // Aggregate per-project data
  const projectMap = new Map<
    string,
    {
      name: string;
      sessionCount: number;
      totalCost: number;
      tools: Map<string, number>;
      lastActive: string;
    }
  >();

  for (const session of sessions) {
    const key = session.projectPath;
    const existing = projectMap.get(key);

    if (existing) {
      existing.sessionCount += 1;
      existing.totalCost += session.estimatedCost;
      const sessionTime = session.endTime || session.startTime;
      if (sessionTime && sessionTime > existing.lastActive) {
        existing.lastActive = sessionTime;
      }
      mergeCountMap(existing.tools, session.tools);
    } else {
      const tools = new Map<string, number>();
      mergeCountMap(tools, session.tools);
      projectMap.set(key, {
        name: session.projectName,
        sessionCount: 1,
        totalCost: session.estimatedCost,
        tools,
        lastActive: session.endTime || session.startTime,
      });
    }
  }

  const projects = Array.from(projectMap.values())
    .sort((a, b) => b.sessionCount - a.sessionCount);

  const totalCost = projects.reduce((s, p) => s + p.totalCost, 0);

  return (
    <div className="space-y-6">
      <Header
        title="Workspaces"
        description="Per-project usage breakdown"
      />
      <FilterBar projects={filterProjects} models={availableModels} />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Projects"
          value={projects.length}
          icon={<FolderOpen className="h-4 w-4" />}
        />
        <StatCard
          title="Total Sessions"
          value={sessions.length.toLocaleString()}
        />
        <StatCard
          title="Total Cost"
          value={formatCost(totalCost)}
        />
      </div>

      {/* Project cards grid */}
      {projects.length === 0 ? (
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="py-16 text-center text-sm text-zinc-500">
            No project data found
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const topTools = Array.from(project.tools.entries())
              .sort((a, b) => b[1] - a[1])
              .slice(0, 3);

            return (
              <Card
                key={project.name}
                className="bg-zinc-900 border-zinc-800"
              >
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                    <FolderOpen className="h-4 w-4 shrink-0 text-blue-400" />
                    <span className="truncate">{project.name}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="text-xs text-zinc-500">Sessions</div>
                      <div className="text-sm font-medium text-zinc-100">
                        {project.sessionCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-zinc-500">Total Cost</div>
                      <div className="text-sm font-medium text-zinc-100">
                        {formatCost(project.totalCost)}
                      </div>
                    </div>
                  </div>

                  {topTools.length > 0 && (
                    <div>
                      <div className="mb-1 text-xs text-zinc-500">
                        Top Tools
                      </div>
                      <div className="space-y-0.5">
                        {topTools.map(([tool, count]) => (
                          <div
                            key={tool}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="truncate text-zinc-300 max-w-[75%]">
                              {tool}
                            </span>
                            <span className="text-zinc-500 tabular-nums">
                              {count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-xs text-zinc-500">Last Active</div>
                    <div className="text-xs text-zinc-400">
                      {project.lastActive
                        ? formatDate(project.lastActive)
                        : "Unknown"}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
