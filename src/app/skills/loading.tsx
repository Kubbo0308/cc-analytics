import { Skeleton } from "@/components/ui/skeleton";
import { StatCardsSkeleton } from "@/components/ui/stat-cards-skeleton";
import { ChartSkeleton } from "@/components/ui/chart-skeleton";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export default function SkillsLoading() {
  return (
    <PageSkeleton titleWidth="w-44" subtitleWidth="w-72">
      <StatCardsSkeleton count={3} cols={3} />
      <ChartSkeleton height={300} />
      <Skeleton className="h-64 w-full rounded-xl bg-zinc-800" />
    </PageSkeleton>
  );
}
