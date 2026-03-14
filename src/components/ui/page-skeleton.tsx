import { Skeleton } from "@/components/ui/skeleton";

interface PageSkeletonProps {
  titleWidth?: string;
  subtitleWidth?: string;
  children: React.ReactNode;
  headerAction?: React.ReactNode;
}

export function PageSkeleton({
  titleWidth = "w-40",
  subtitleWidth = "w-64",
  children,
  headerAction,
}: PageSkeletonProps) {
  return (
    <div className="space-y-6">
      {headerAction ? (
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className={`h-8 ${titleWidth} bg-zinc-800`} />
            <Skeleton className={`h-4 ${subtitleWidth} bg-zinc-800`} />
          </div>
          {headerAction}
        </div>
      ) : (
        <div className="space-y-2">
          <Skeleton className={`h-8 ${titleWidth} bg-zinc-800`} />
          <Skeleton className={`h-4 ${subtitleWidth} bg-zinc-800`} />
        </div>
      )}
      <Skeleton className="h-[52px] w-full rounded-lg bg-zinc-800" />
      {children}
    </div>
  );
}
