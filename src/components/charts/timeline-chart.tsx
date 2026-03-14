"use client";

import { useId } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { TimelineDataPoint } from "@/lib/types/analytics";
import { TOOLTIP_STYLE } from "@/lib/chart-utils";

interface TimelineChartProps {
  data: TimelineDataPoint[];
  dataKey: keyof TimelineDataPoint;
  color?: string;
  height?: number;
}

export function TimelineChart({
  data,
  dataKey,
  color = "#3b82f6",
  height = 250,
}: TimelineChartProps) {
  const gradientId = useId();

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-zinc-500" style={{ height }}>
        No data for this period
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.3} />
            <stop offset="95%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="date"
          tick={{ fill: "#a1a1aa", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: "#a1a1aa", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Area
          type="monotone"
          dataKey={dataKey as string}
          stroke={color}
          fill={`url(#${gradientId})`}
          strokeWidth={2}
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
