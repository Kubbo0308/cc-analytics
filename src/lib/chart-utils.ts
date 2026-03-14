export const CHART_COLORS = {
  primary: "#3b82f6",   // blue-500 (sessions, default)
  secondary: "#8b5cf6", // violet-500 (skills, branches)
  success: "#10b981",   // emerald-500 (cost, MCP tools)
  warning: "#f59e0b",   // amber-500
  danger: "#ef4444",    // red-500
} as const;

export const TOOLTIP_STYLE = {
  backgroundColor: "#18181b",
  border: "1px solid #3f3f46",
  borderRadius: 8,
  color: "#f4f4f5",
  fontSize: 12,
} as const;

export const CHART_PALETTE = [
  "#3b82f6", "#8b5cf6", "#10b981", "#f59e0b",
  "#ef4444", "#06b6d4", "#ec4899", "#84cc16",
] as const;

export function calcBarChartHeight(
  itemCount: number,
  rowPx = 36,
  maxItems = 20,
  minHeight = 250
): number {
  return Math.max(minHeight, Math.min(itemCount, maxItems) * rowPx);
}
