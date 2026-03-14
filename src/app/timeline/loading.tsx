import { Skeleton } from "@/components/ui/skeleton";
import { ChartSkeleton } from "@/components/ui/chart-skeleton";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export default function TimelineLoading() {
  return (
    <PageSkeleton titleWidth="w-36" subtitleWidth="w-56">
      <Skeleton className="h-10 w-72 rounded-lg bg-zinc-800" />
      <ChartSkeleton height={282} />
      <ChartSkeleton height={282} />
      <ChartSkeleton height={282} />
    </PageSkeleton>
  );
}
