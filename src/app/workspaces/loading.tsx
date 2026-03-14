import { Skeleton } from "@/components/ui/skeleton";
import { StatCardsSkeleton } from "@/components/ui/stat-cards-skeleton";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export default function WorkspacesLoading() {
  return (
    <PageSkeleton titleWidth="w-36" subtitleWidth="w-60">
      <StatCardsSkeleton count={3} cols={3} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-48 rounded-xl bg-zinc-800" />
        ))}
      </div>
    </PageSkeleton>
  );
}
