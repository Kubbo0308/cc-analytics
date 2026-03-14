import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface RankingItem {
  name: string;
  value: number;
  formattedValue: string;
  percentage?: number;
}

interface RankingCardProps {
  title: string;
  items: RankingItem[];
  maxItems?: number;
}

export function RankingCard({ title, items, maxItems = 10 }: RankingCardProps) {
  const displayed = items.slice(0, maxItems);

  if (displayed.length === 0) {
    return (
      <Card className="bg-zinc-900 border-zinc-800">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-zinc-400">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-zinc-500 text-center py-4">No data available</p>
        </CardContent>
      </Card>
    );
  }

  const maxValue = Math.max(...displayed.map((item) => item.value), 1);

  return (
    <Card className="bg-zinc-900 border-zinc-800">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-zinc-400">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {displayed.map((item, index) => {
            const barWidth =
              item.percentage !== undefined
                ? item.percentage
                : (item.value / maxValue) * 100;
            return (
              <li key={`${item.name}-${index}`} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate text-zinc-300 max-w-[60%]">
                    {item.name}
                  </span>
                  <span className="text-zinc-400 tabular-nums">
                    {item.formattedValue}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-zinc-800">
                  <div
                    className="h-1.5 rounded-full bg-blue-500"
                    style={{ width: `${Math.min(barWidth, 100)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
