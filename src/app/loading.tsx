import { Skeleton } from "@/components/ui/skeleton";
import { StatCardsSkeleton } from "@/components/ui/stat-cards-skeleton";
import { ChartSkeleton } from "@/components/ui/chart-skeleton";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export default function OverviewLoading() {
  return (
    <PageSkeleton
      titleWidth="w-40"
      subtitleWidth="w-64"
      headerAction={<Skeleton className="h-9 w-24 bg-zinc-800" />}
    >
      <StatCardsSkeleton count={4} cols={4} />
      <StatCardsSkeleton count={2} cols={2} />
      <StatCardsSkeleton count={2} cols={2} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartSkeleton height={310} />
        <ChartSkeleton height={310} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-64 rounded-xl bg-zinc-800" />
        ))}
      </div>

      <ChartSkeleton height={180} />
    </PageSkeleton>
  );
}
