"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback } from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FilterBarProps {
  projects: string[];
  models: string[];
}

const PRESETS = [
  { label: "7d", days: 7 },
  { label: "30d", days: 30 },
  { label: "90d", days: 90 },
] as const;

import { offsetDayUTC, todayUTC } from "@/lib/utils";

function getMonthStartUTC(): string {
  const d = new Date();
  d.setUTCDate(1);
  return d.toISOString().slice(0, 10);
}

function FilterBarInner({ projects, models }: FilterBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const updateParams = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      router.push(`${pathname}?${params.toString()}`);
    },
    [router, searchParams, pathname]
  );

  const dateFrom = searchParams.get("dateFrom") ?? "";
  const dateTo = searchParams.get("dateTo") ?? "";
  const project = searchParams.get("project") ?? "";
  const model = searchParams.get("model") ?? "";

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3">
      <div className="flex items-center gap-1.5">
        {PRESETS.map(({ label, days }) => (
          <button
            key={label}
            type="button"
            onClick={() => updateParams({ dateFrom: offsetDayUTC(todayUTC(), -days + 1), dateTo: todayUTC() })}
            className="rounded-full border border-zinc-700 px-2.5 py-0.5 text-xs text-zinc-400 hover:border-zinc-500 hover:text-zinc-200 transition-colors"
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => updateParams({ dateFrom: getMonthStartUTC(), dateTo: todayUTC() })}
          className="rounded-full border border-zinc-700 px-2.5 py-0.5 text-xs text-zinc-400 hover:border-zinc-500 hover:text-zinc-200 transition-colors"
        >
          This month
        </button>
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="filter-date-from" className="text-xs text-zinc-400 whitespace-nowrap">From</label>
        <Input
          id="filter-date-from"
          type="date"
          value={dateFrom}
          onChange={(e) => updateParams({ dateFrom: e.target.value })}
          className="h-8 w-36 text-xs"
        />
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="filter-date-to" className="text-xs text-zinc-400 whitespace-nowrap">To</label>
        <Input
          id="filter-date-to"
          type="date"
          value={dateTo}
          onChange={(e) => updateParams({ dateTo: e.target.value })}
          className="h-8 w-36 text-xs"
        />
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="filter-project" className="text-xs text-zinc-400">Project</label>
        <Select value={project} onValueChange={(v) => updateParams({ project: v ?? "" })}>
          <SelectTrigger id="filter-project" className="h-8 w-40 text-xs">
            <SelectValue placeholder="All projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="filter-model" className="text-xs text-zinc-400">Model</label>
        <Select value={model} onValueChange={(v) => updateParams({ model: v ?? "" })}>
          <SelectTrigger id="filter-model" className="h-8 w-44 text-xs">
            <SelectValue placeholder="All models" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All models</SelectItem>
            {models.map((m) => (
              <SelectItem key={m} value={m}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {(dateFrom || dateTo || project || model) && (
        <button
          type="button"
          onClick={() => router.push(pathname)}
          className="ml-auto text-xs text-zinc-500 hover:text-zinc-300 underline"
        >
          Reset
        </button>
      )}
    </div>
  );
}

function FilterBarFallback() {
  return (
    <div className="h-[52px] rounded-lg border border-zinc-800 bg-zinc-900" />
  );
}

export function FilterBar({ projects, models }: FilterBarProps) {
  return (
    <Suspense fallback={<FilterBarFallback />}>
      <FilterBarInner projects={projects} models={models} />
    </Suspense>
  );
}
