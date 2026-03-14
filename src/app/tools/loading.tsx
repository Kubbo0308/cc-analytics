import { Skeleton } from "@/components/ui/skeleton";
import { StatCardsSkeleton } from "@/components/ui/stat-cards-skeleton";
import { ChartSkeleton } from "@/components/ui/chart-skeleton";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export default function ToolsLoading() {
  return (
    <PageSkeleton titleWidth="w-40" subtitleWidth="w-72">
      <StatCardsSkeleton count={4} cols={4} />

      {[{ titleWidth: "w-32" }, { titleWidth: "w-28" }].map(({ titleWidth }, i) => (
        <div key={i} className="space-y-4">
          <Skeleton className={`h-6 ${titleWidth} bg-zinc-800`} />
          <ChartSkeleton height={300} />
          <Skeleton className="h-48 w-full rounded-xl bg-zinc-800" />
        </div>
      ))}
    </PageSkeleton>
  );
}
