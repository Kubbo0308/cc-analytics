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
import { TOOLTIP_STYLE } from "@/lib/chart-utils";

interface BarDef {
  dataKey: string;
  fill: string;
  name?: string;
  stackId?: string;
}

interface ToolFrequencyChartProps {
  data: Array<Record<string, unknown>>;
  height?: number;
  color?: string;
  bars?: BarDef[];
  showLegend?: boolean;
}

export function ToolFrequencyChart({
  data,
  height = 300,
  color = "#3b82f6",
  bars,
  showLegend = false,
}: ToolFrequencyChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-zinc-500" style={{ height }}>
        No tool usage data
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
      >
        <XAxis
          type="number"
          tick={{ fill: "#a1a1aa", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fill: "#a1a1aa", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          width={120}
        />
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        {showLegend && (
          <Legend wrapperStyle={{ fontSize: 11, color: "#a1a1aa" }} />
        )}
        {bars ? (
          bars.map((bar, index) => (
            <Bar
              key={bar.dataKey}
              dataKey={bar.dataKey}
              fill={bar.fill}
              name={bar.name}
              stackId={bar.stackId}
              radius={index === bars.length - 1 ? [0, 4, 4, 0] : [0, 0, 0, 0]}
            />
          ))
        ) : (
          <Bar dataKey="count" fill={color} radius={[0, 4, 4, 0]} />
        )}
      </BarChart>
    </ResponsiveContainer>
  );
}
