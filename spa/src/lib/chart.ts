const CHART_COLORS = [
  '#3b82f6', '#22c55e', '#f59e0b', '#a855f7',
  '#ef4444', '#06b6d4', '#f97316', '#84cc16',
]

export function chartColor(index: number): string {
  return CHART_COLORS[index % CHART_COLORS.length]
}
