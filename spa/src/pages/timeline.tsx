import { useEffect, useState } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts'
import { fetchTimeline, type Granularity, type TimelinePoint } from '@/api/client'
import { formatCost, formatTokens } from '@/lib/format'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: TimelinePoint[]; granularity: Granularity }
  | { status: 'error'; message: string }

const GRANULARITIES: { label: string; value: Granularity }[] = [
  { label: 'Daily', value: 'daily' },
  { label: 'Weekly', value: 'weekly' },
  { label: 'Monthly', value: 'monthly' },
]

function formatXAxisDate(date: string, granularity: Granularity): string {
  const d = new Date(date)
  if (isNaN(d.getTime())) return date
  if (granularity === 'monthly') {
    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

interface ChartTooltipProps {
  active?: boolean
  payload?: Array<{ value: number; name: string }>
  label?: string
  valueFormatter?: (v: number) => string
}

function ChartTooltip({ active, payload, label, valueFormatter }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-zinc-300">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="text-zinc-400">
          {valueFormatter ? valueFormatter(entry.value) : entry.value}
        </p>
      ))}
    </div>
  )
}

interface MiniChartProps {
  data: TimelinePoint[]
  dataKey: keyof TimelinePoint
  color: string
  label: string
  granularity: Granularity
  valueFormatter?: (v: number) => string
  yTickFormatter?: (v: number) => string
}

function MiniChart({
  data,
  dataKey,
  color,
  label,
  granularity,
  valueFormatter,
  yTickFormatter,
}: MiniChartProps) {
  return (
    <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">
        {label}
      </h2>
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`grad-${dataKey as string}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.25} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />
          <XAxis
            dataKey="date"
            tickFormatter={(v: string) => formatXAxisDate(v, granularity)}
            tick={{ fontSize: 11, fill: '#71717a' }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#71717a' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={yTickFormatter}
            width={48}
          />
          <Tooltip
            content={
              <ChartTooltip
                valueFormatter={valueFormatter}
              />
            }
          />
          <Area
            type="monotone"
            dataKey={dataKey as string}
            stroke={color}
            strokeWidth={2}
            fill={`url(#grad-${dataKey as string})`}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </section>
  )
}

export function TimelinePage() {
  const [granularity, setGranularity] = useState<Granularity>('daily')
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })

    fetchTimeline({ granularity })
      .then((res) => {
        if (!cancelled) setState({ status: 'success', data: res.data, granularity: res.granularity })
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load timeline'
          setState({ status: 'error', message })
        }
      })

    return () => {
      cancelled = true
    }
  }, [granularity])

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Timeline</h1>
          <p className="mt-1 text-sm text-zinc-500">Token and cost usage over time</p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1">
          {GRANULARITIES.map((g) => (
            <button
              key={g.value}
              type="button"
              onClick={() => setGranularity(g.value)}
              className={[
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                granularity === g.value
                  ? 'bg-zinc-700 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200',
              ].join(' ')}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {state.status === 'loading' && (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-64 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-12 text-center text-sm text-red-400">
          {state.message}
        </div>
      )}

      {state.status === 'success' && state.data.length === 0 && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-16 text-center text-sm text-zinc-500">
          No timeline data available.
        </div>
      )}

      {state.status === 'success' && state.data.length > 0 && (
        <div className="space-y-4">
          <MiniChart
            data={state.data}
            dataKey="sessions"
            color="#3b82f6"
            label="Sessions"
            granularity={state.granularity}
          />
          <MiniChart
            data={state.data}
            dataKey="tokens"
            color="#22c55e"
            label="Tokens"
            granularity={state.granularity}
            valueFormatter={formatTokens}
            yTickFormatter={formatTokens}
          />
          <MiniChart
            data={state.data}
            dataKey="cost"
            color="#f59e0b"
            label="Cost"
            granularity={state.granularity}
            valueFormatter={formatCost}
            yTickFormatter={(v) => `$${v.toFixed(2)}`}
          />
        </div>
      )}
    </div>
  )
}
