"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TimeGranularity } from "@/lib/analytics/timeline-builder";

interface TimelineGranularityTabsProps {
  active: TimeGranularity;
}

export function TimelineGranularityTabs({ active }: TimelineGranularityTabsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <Tabs
      value={active}
      onValueChange={(value) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("granularity", value);
        router.push(`/timeline?${params.toString()}`);
      }}
    >
      <TabsList>
        <TabsTrigger value="daily">Daily</TabsTrigger>
        <TabsTrigger value="weekly">Weekly</TabsTrigger>
        <TabsTrigger value="monthly">Monthly</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
