import { Skeleton } from "@/components/ui/skeleton";

const GRID_CLASS: Record<number, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
};

export function StatCardsSkeleton({ count = 4, cols }: { count?: number; cols?: 2 | 3 | 4 }) {
  const effectiveCols = cols ?? Math.min(Math.max(count, 2), 4);
  const colClass = GRID_CLASS[effectiveCols] ?? "sm:grid-cols-4";
  return (
    <div className={`grid grid-cols-1 gap-4 ${colClass}`}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-28 rounded-xl bg-zinc-800" />
      ))}
    </div>
  );
}
