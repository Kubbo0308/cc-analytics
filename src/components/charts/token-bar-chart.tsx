"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { formatTokens } from "@/lib/format";
import { TOOLTIP_STYLE, CHART_COLORS } from "@/lib/chart-utils";

interface TokenBarChartData {
  name: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
}

interface TokenBarChartProps {
  data: TokenBarChartData[];
  height?: number;
}

export function TokenBarChart({ data, height = 300 }: TokenBarChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-zinc-500" style={{ height }}>
        No token data
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
        <XAxis
          dataKey="name"
          tick={{ fill: "#a1a1aa", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: "#a1a1aa", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          tickFormatter={formatTokens}
        />
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend wrapperStyle={{ fontSize: 11, color: "#a1a1aa" }} />
        <Bar dataKey="inputTokens" name="Input" stackId="a" fill={CHART_COLORS.primary} radius={[0, 0, 0, 0]} />
        <Bar dataKey="outputTokens" name="Output" stackId="a" fill={CHART_COLORS.secondary} radius={[0, 0, 0, 0]} />
        <Bar dataKey="cacheReadTokens" name="Cache Read" stackId="a" fill={CHART_COLORS.success} radius={[0, 0, 0, 0]} />
        <Bar dataKey="cacheCreationTokens" name="Cache Create" stackId="a" fill={CHART_COLORS.warning} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
