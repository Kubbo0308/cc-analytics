import { ChartSkeleton } from "@/components/ui/chart-skeleton";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export default function SessionsLoading() {
  return (
    <PageSkeleton titleWidth="w-24" subtitleWidth="w-40">
      <ChartSkeleton height={480} />
    </PageSkeleton>
  );
}
