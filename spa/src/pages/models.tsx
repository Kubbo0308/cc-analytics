import { useEffect, useState } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
} from 'recharts'
import { fetchModels, type ModelDetail } from '@/api/client'
import { formatCost, formatTokens } from '@/lib/format'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: ModelDetail[] }
  | { status: 'error'; message: string }

const BAR_COLORS = [
  '#3b82f6',
  '#22c55e',
  '#f59e0b',
  '#a855f7',
  '#ef4444',
  '#06b6d4',
  '#f97316',
  '#84cc16',
]

function barColor(index: number): string {
  return BAR_COLORS[index % BAR_COLORS.length]
}

interface BarTooltipProps {
  active?: boolean
  payload?: Array<{ value: number }>
  label?: string
}

function CostBarTooltip({ active, payload, label }: BarTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-zinc-300 max-w-[180px] truncate">{label}</p>
      <p className="text-zinc-400">{formatCost(payload[0].value)}</p>
    </div>
  )
}

export function ModelsPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    fetchModels()
      .then((res) => {
        if (!cancelled) setState({ status: 'success', data: res.models })
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load models'
          setState({ status: 'error', message })
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-100">Models</h1>
        <p className="mt-1 text-sm text-zinc-500">Usage and cost breakdown by model</p>
      </div>

      {state.status === 'loading' && (
        <div className="space-y-4">
          <div className="h-64 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
          <div className="h-48 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
        </div>
      )}

      {state.status === 'error' && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-12 text-center text-sm text-red-400">
          {state.message}
        </div>
      )}

      {state.status === 'success' && state.data.length === 0 && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-16 text-center text-sm text-zinc-500">
          No model data available.
        </div>
      )}

      {state.status === 'success' && state.data.length > 0 && (
        <>
          <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Cost by Model
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={state.data}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#71717a' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `$${v.toFixed(2)}`}
                />
                <YAxis
                  type="category"
                  dataKey="model"
                  tick={{ fontSize: 10, fill: '#71717a' }}
                  axisLine={false}
                  tickLine={false}
                  width={120}
                  tickFormatter={(v: string) =>
                    v.length > 18 ? `${v.slice(0, 16)}…` : v
                  }
                />
                <Tooltip content={<CostBarTooltip />} cursor={{ fill: '#27272a' }} />
                <Bar dataKey="totalCost" radius={[0, 3, 3, 0]}>
                  {state.data.map((_, index) => (
                    <Cell key={index} fill={barColor(index)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </section>

          <section className="rounded-lg border border-zinc-800 bg-zinc-900">
            <h2 className="border-b border-zinc-800 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Model Stats
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-800">
                    <th scope="col" className="px-4 py-3 text-left font-medium text-zinc-400">Model</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Sessions</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Input Tokens</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Output Tokens</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Cache Read</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Cache Write</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Calls</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {state.data.map((m, index) => (
                    <tr
                      key={m.model}
                      className="border-b border-zinc-800 last:border-0 hover:bg-zinc-800/50"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: barColor(index) }}
                          />
                          <span className="text-zinc-200 truncate max-w-[180px]">{m.model}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-300">
                        {m.sessionCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-300">
                        {formatTokens(m.totalInputTokens)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-300">
                        {formatTokens(m.totalOutputTokens)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-400">
                        {formatTokens(m.totalCacheReadTokens)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-400">
                        {formatTokens(m.totalCacheCreationTokens)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-400">
                        {m.totalCallCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-zinc-200">
                        {formatCost(m.totalCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
