"use client";

import { useState, useMemo } from "react";
import { HeatmapData, HeatmapCell } from "@/lib/analytics/heatmap-builder";
import { formatCost, formatDate } from "@/lib/format";

interface ActivityHeatmapProps {
  data: HeatmapData;
}

// Intensity -> Tailwind bg class (dark theme, blue scale matching dashboard)
const INTENSITY_CLASSES: Record<number, string> = {
  0: "bg-zinc-800",
  1: "bg-blue-900",
  2: "bg-blue-700",
  3: "bg-blue-500",
  4: "bg-blue-400",
};

const DAY_LABELS: Array<{ label: string; row: number }> = [
  { label: "Mon", row: 1 },
  { label: "Wed", row: 3 },
  { label: "Fri", row: 5 },
];

const TOOLTIP_HEIGHT = 80;
const TOOLTIP_WIDTH = 160;

interface TooltipState {
  cell: HeatmapCell;
  x: number;
  y: number;
  containerWidth: number;
}

function HeatmapTooltip({ tooltip, cellSize }: { tooltip: TooltipState; cellSize: number }) {
  const showAbove = tooltip.y >= TOOLTIP_HEIGHT + 8;
  const topPos = showAbove
    ? tooltip.y - TOOLTIP_HEIGHT - 8
    : tooltip.y + cellSize + 8;

  const halfWidth = TOOLTIP_WIDTH / 2;
  const clampedLeft = Math.max(
    0,
    Math.min(tooltip.x - halfWidth, tooltip.containerWidth - TOOLTIP_WIDTH)
  );

  return (
    <div
      className="absolute z-50 pointer-events-none px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 shadow-lg text-xs whitespace-nowrap"
      style={{
        left: clampedLeft,
        top: topPos,
        width: TOOLTIP_WIDTH,
      }}
    >
      <div className="text-zinc-300 font-medium mb-1">
        {formatDate(tooltip.cell.date)}
      </div>
      <div className="text-zinc-400">
        {tooltip.cell.sessions === 0
          ? "No sessions"
          : `${tooltip.cell.sessions} session${tooltip.cell.sessions !== 1 ? "s" : ""}`}
      </div>
      <div className="text-zinc-400">
        {formatCost(tooltip.cell.cost)}
      </div>
    </div>
  );
}

export function ActivityHeatmap({ data }: ActivityHeatmapProps) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  if (data.cells.length === 0) {
    return (
      <div className="flex items-center justify-center text-sm text-zinc-500 py-8">
        No activity data available
      </div>
    );
  }

  const { cells, months } = data;

  // Total number of week columns
  const totalWeeks = cells.length > 0 ? cells[cells.length - 1].weekIndex + 1 : 0;

  // Build a grid map: weekIndex -> dayOfWeek -> cell (memoized to avoid rebuild on hover)
  const grid = useMemo(() => {
    const map = new Map<number, Map<number, HeatmapCell>>();
    for (const cell of cells) {
      if (!map.has(cell.weekIndex)) {
        map.set(cell.weekIndex, new Map());
      }
      map.get(cell.weekIndex)!.set(cell.dayOfWeek, cell);
    }
    return map;
  }, [cells]);

  const CELL_SIZE = 12;
  const CELL_GAP = 2;
  const STEP = CELL_SIZE + CELL_GAP;

  function handleMouseEnter(cell: HeatmapCell, e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const container = e.currentTarget.closest("[data-heatmap]");
    const containerRect = container?.getBoundingClientRect();
    if (!containerRect) return;

    const cellCenterX = rect.left - containerRect.left + CELL_SIZE / 2;
    const cellTopY = rect.top - containerRect.top;

    setTooltip({
      cell,
      x: cellCenterX,
      y: cellTopY,
      containerWidth: containerRect.width,
    });
  }

  function handleMouseLeave() {
    setTooltip(null);
  }

  return (
    <div className="overflow-x-auto">
      <div className="inline-flex gap-0 min-w-max" style={{ paddingLeft: 32 }}>
        {/* Month labels + grid wrapper */}
        <div className="relative" data-heatmap>
          {/* Month labels row */}
          <div
            className="relative mb-1"
            style={{ height: 16 }}
          >
            {months.map(({ label, weekIndex }) => (
              <span
                key={`${label}-${weekIndex}`}
                className="absolute text-xs text-zinc-500 select-none"
                style={{ left: weekIndex * STEP }}
              >
                {label}
              </span>
            ))}
          </div>

          {/* Day-of-week labels + cell grid */}
          <div className="flex gap-0">
            {/* Day labels column */}
            <div
              className="relative mr-1 flex-shrink-0"
              style={{ width: 28 }}
            >
              {DAY_LABELS.map(({ label, row }) => (
                <div
                  key={label}
                  className="absolute text-xs text-zinc-500 select-none leading-none"
                  style={{
                    top: row * STEP + CELL_SIZE / 2 - 5,
                    right: 0,
                  }}
                >
                  {label}
                </div>
              ))}
            </div>

            {/* Grid of week columns */}
            <div className="flex" style={{ gap: CELL_GAP }}>
              {Array.from({ length: totalWeeks }, (_, weekIdx) => (
                <div
                  key={weekIdx}
                  className="flex flex-col"
                  style={{ gap: CELL_GAP }}
                >
                  {Array.from({ length: 7 }, (_, dow) => {
                    const cell = grid.get(weekIdx)?.get(dow);
                    if (!cell) {
                      // Empty placeholder to maintain grid alignment
                      return (
                        <div
                          key={dow}
                          style={{ width: CELL_SIZE, height: CELL_SIZE }}
                        />
                      );
                    }
                    return (
                      <div
                        key={dow}
                        className={`rounded-sm cursor-default transition-opacity hover:opacity-80 ${INTENSITY_CLASSES[cell.intensity]}`}
                        style={{ width: CELL_SIZE, height: CELL_SIZE }}
                        onMouseEnter={(e) => handleMouseEnter(cell, e)}
                        onMouseLeave={handleMouseLeave}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Tooltip */}
          {tooltip && <HeatmapTooltip tooltip={tooltip} cellSize={CELL_SIZE} />}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex items-center gap-1 text-xs text-zinc-500">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <div
            key={level}
            className={`rounded-sm ${INTENSITY_CLASSES[level]}`}
            style={{ width: CELL_SIZE, height: CELL_SIZE }}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
