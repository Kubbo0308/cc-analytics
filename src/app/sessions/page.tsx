import { fetchSessions, fetchFilterOptions } from "@/app/actions/analytics";
import { Header } from "@/components/layout/header";
import { FilterBar } from "@/components/filters/filter-bar";
import { ChartCard } from "@/components/ui/chart-card";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCost, formatDate, formatDuration, formatTime, formatTokens } from "@/lib/format";
import { parseFilterParams, type PageProps } from "@/lib/types/filters";
import { type FilterOptions } from "@/lib/types/analytics";

const PAGE_SIZE = 50;

function buildPageHref(filters: FilterOptions, page: number): string {
  const params = new URLSearchParams();
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.project) params.set("project", filters.project);
  if (filters.model) params.set("model", filters.model);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/sessions?${qs}` : "/sessions";
}

function PaginationLink({ href, label }: { href: string | null; label: string }) {
  if (href) {
    return (
      <a
        href={href}
        className="rounded-md px-3 py-1.5 text-xs font-medium bg-zinc-800 text-zinc-100 hover:bg-zinc-700 transition-colors"
      >
        {label}
      </a>
    );
  }
  return (
    <span className="rounded-md px-3 py-1.5 text-xs font-medium bg-zinc-800/40 text-zinc-600 cursor-not-allowed">
      {label}
    </span>
  );
}

export default async function SessionsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = parseFilterParams(params);

  const pageParam = typeof params.page === "string" ? parseInt(params.page, 10) : 1;
  const currentPage = Number.isFinite(pageParam) && pageParam >= 1 ? pageParam : 1;

  const [sessions, filterOptions] = await Promise.all([
    fetchSessions(filters),
    fetchFilterOptions(),
  ]);

  const { projects, models: availableModels } = filterOptions;

  if (sessions.length === 0) {
    return (
      <div className="space-y-6">
        <Header title="Sessions" description="All recorded Claude Code sessions" />
        <FilterBar projects={projects} models={availableModels} />
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="py-16 text-center text-sm text-zinc-500">
            No sessions found. Run some Claude Code sessions first.
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalPages = Math.ceil(sessions.length / PAGE_SIZE);
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageSessions = sessions.slice(pageStart, pageStart + PAGE_SIZE);

  return (
    <div className="space-y-6">
      <Header
        title="Sessions"
        description={`${sessions.length} session${sessions.length !== 1 ? "s" : ""} recorded`}
      />
      <FilterBar projects={projects} models={availableModels} />

      <ChartCard title="Session History">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-zinc-800 hover:bg-transparent">
                <TableHead scope="col" className="text-zinc-400">Date</TableHead>
                <TableHead scope="col" className="text-zinc-400">Project</TableHead>
                <TableHead scope="col" className="text-right text-zinc-400">Duration</TableHead>
                <TableHead scope="col" className="text-right text-zinc-400">Cost</TableHead>
                <TableHead scope="col" className="text-right text-zinc-400">Tokens</TableHead>
                <TableHead scope="col" className="text-zinc-400">Model(s)</TableHead>
                <TableHead scope="col" className="text-right text-zinc-400">Turns</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageSessions.map((session) => {
                const modelNames = Object.keys(session.models);
                const primaryModel =
                  modelNames.length > 0
                    ? modelNames[0].split("-").slice(0, 3).join("-")
                    : "-";
                const modelLabel =
                  modelNames.length > 1
                    ? `${primaryModel} +${modelNames.length - 1}`
                    : primaryModel;

                const dateLabel = formatDate(session.startTime);
                const timeLabel = formatTime(session.startTime);

                const totalTokens =
                  session.totalInputTokens + session.totalOutputTokens;

                return (
                  <TableRow
                    key={session.sessionId}
                    className="border-zinc-800 hover:bg-zinc-800/50"
                  >
                    <TableCell className="text-zinc-300 tabular-nums whitespace-nowrap">
                      <div className="text-sm">{dateLabel}</div>
                      <div className="text-xs text-zinc-500">{timeLabel}</div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm text-zinc-200 max-w-[180px] truncate">
                        {session.projectName}
                      </div>
                      {session.gitBranch && session.gitBranch !== "unknown" && (
                        <div className="text-xs text-zinc-500 truncate max-w-[180px]">
                          {session.gitBranch}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-zinc-300 tabular-nums">
                      {formatDuration(session.durationMs)}
                    </TableCell>
                    <TableCell className="text-right text-zinc-300 tabular-nums">
                      {formatCost(session.estimatedCost)}
                    </TableCell>
                    <TableCell className="text-right text-zinc-300 tabular-nums">
                      {formatTokens(totalTokens)}
                    </TableCell>
                    <TableCell className="text-zinc-400 text-sm max-w-[160px] truncate">
                      {modelLabel}
                    </TableCell>
                    <TableCell className="text-right text-zinc-300 tabular-nums">
                      {session.turnCount}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-800 px-4 py-3">
            <p className="text-xs text-zinc-500">
              Showing {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, sessions.length)} of{" "}
              {sessions.length} sessions
            </p>
            <div className="flex items-center gap-2">
              <PaginationLink
                href={safePage > 1 ? buildPageHref(filters, safePage - 1) : null}
                label="Previous"
              />
              <span className="text-xs text-zinc-500">
                {safePage} / {totalPages}
              </span>
              <PaginationLink
                href={safePage < totalPages ? buildPageHref(filters, safePage + 1) : null}
                label="Next"
              />
            </div>
          </div>
        )}
      </ChartCard>
    </div>
  );
}
