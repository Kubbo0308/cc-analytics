"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { formatCost } from "@/lib/format";
import { TOOLTIP_STYLE } from "@/lib/chart-utils";

interface CostPieChartProps {
  data: { name: string; value: number; color: string }[];
  height?: number;
  tooltipFormatter?: (value: number) => [string, string];
}

const defaultFormatter = (value: number): [string, string] => [formatCost(value), "Cost"];

export function CostPieChart({
  data,
  height = 300,
  tooltipFormatter = defaultFormatter,
}: CostPieChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-zinc-500" style={{ height }}>
        No cost data
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={90}
          paddingAngle={3}
          dataKey="value"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(value) =>
            typeof value === "number"
              ? tooltipFormatter(value)
              : [String(value), ""]
          }
        />
        <Legend wrapperStyle={{ fontSize: 11, color: "#a1a1aa" }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

/** Variant of CostPieChart that formats values as integer counts. */
export function CountPieChart({
  data,
  height = 300,
}: Omit<CostPieChartProps, "tooltipFormatter">) {
  return (
    <CostPieChart
      data={data}
      height={height}
      tooltipFormatter={(v) => [v.toLocaleString(), "Errors"]}
    />
  );
}
