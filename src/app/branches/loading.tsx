import { Skeleton } from "@/components/ui/skeleton";
import { StatCardsSkeleton } from "@/components/ui/stat-cards-skeleton";
import { ChartSkeleton } from "@/components/ui/chart-skeleton";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export default function BranchesLoading() {
  return (
    <PageSkeleton titleWidth="w-44" subtitleWidth="w-72">
      <StatCardsSkeleton count={4} cols={4} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartSkeleton height={310} />
        <ChartSkeleton height={310} />
      </div>

      <Skeleton className="h-64 w-full rounded-xl bg-zinc-800" />
    </PageSkeleton>
  );
}
