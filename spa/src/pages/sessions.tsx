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
import { fetchSessions, fetchTimeline, type SessionsResponse, type TimelinePoint } from '@/api/client'
import { formatCost, formatDate, formatTime, formatTokens } from '@/lib/format'

type SessionsLoadState =
  | { status: 'loading' }
  | { status: 'success'; data: SessionsResponse }
  | { status: 'error'; message: string }

type ChartLoadState =
  | { status: 'loading' }
  | { status: 'success'; data: TimelinePoint[] }
  | { status: 'idle' }

interface ChartTooltipPayloadEntry {
  name: string
  value: number
  dataKey: string
}

interface ChartTooltipProps {
  active?: boolean
  payload?: ChartTooltipPayloadEntry[]
  label?: string
}

function SessionsChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const d = new Date(label ?? '')
  const dateLabel = isNaN(d.getTime())
    ? label
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-zinc-300">{dateLabel}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="text-zinc-400">
          {entry.dataKey === 'sessions'
            ? `${entry.value} sessions`
            : formatCost(entry.value)}
        </p>
      ))}
    </div>
  )
}

function SessionsChart({ chartState }: { chartState: ChartLoadState }) {
  if (chartState.status === 'loading') {
    return <div className="h-40 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
  }
  if (chartState.status !== 'success' || chartState.data.length === 0) {
    return null
  }

  return (
    <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
        Last 30 Days
      </h2>
      <ResponsiveContainer width="100%" height={160}>
        <AreaChart data={chartState.data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="grad-sessions" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="grad-cost" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />
          <XAxis
            dataKey="date"
            tickFormatter={(v: string) => {
              const d = new Date(v)
              return isNaN(d.getTime())
                ? v
                : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            }}
            tick={{ fontSize: 10, fill: '#71717a' }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            yAxisId="sessions"
            tick={{ fontSize: 10, fill: '#71717a' }}
            axisLine={false}
            tickLine={false}
            width={28}
          />
          <YAxis
            yAxisId="cost"
            orientation="right"
            tick={{ fontSize: 10, fill: '#71717a' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => `$${v.toFixed(1)}`}
            width={40}
          />
          <Tooltip content={<SessionsChartTooltip />} />
          <Area
            yAxisId="sessions"
            type="monotone"
            dataKey="sessions"
            stroke="#3b82f6"
            strokeWidth={2}
            fill="url(#grad-sessions)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
          <Area
            yAxisId="cost"
            type="monotone"
            dataKey="cost"
            stroke="#f59e0b"
            strokeWidth={2}
            fill="url(#grad-cost)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </section>
  )
}

export function SessionsPage() {
  const [page, setPage] = useState(1)
  const [state, setState] = useState<SessionsLoadState>({ status: 'loading' })
  const [chartState, setChartState] = useState<ChartLoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const dateFrom = thirtyDaysAgo.toISOString().slice(0, 10)

    fetchTimeline({ granularity: 'daily', dateFrom })
      .then((res) => {
        if (!cancelled) {
          setChartState({ status: 'success', data: res.data })
        }
      })
      .catch(() => {
        if (!cancelled) setChartState({ status: 'idle' })
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    fetchSessions({ page })
      .then((data) => {
        if (!cancelled) setState({ status: 'success', data })
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load sessions'
          setState({ status: 'error', message })
        }
      })
    return () => { cancelled = true }
  }, [page])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-100">Sessions</h1>
        <p className="mt-1 text-sm text-zinc-500">All recorded Claude Code sessions</p>
      </div>

      <SessionsChart chartState={chartState} />

      {state.status === 'loading' && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 h-64 animate-pulse" />
      )}

      {state.status === 'error' && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-12 text-center text-sm text-red-400">
          {state.message}
        </div>
      )}

      {state.status === 'success' && state.data.sessions.length === 0 && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-16 text-center text-sm text-zinc-500">
          No sessions found.
        </div>
      )}

      {state.status === 'success' && state.data.sessions.length > 0 && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th scope="col" className="px-4 py-3 text-left font-medium text-zinc-400">Date</th>
                  <th scope="col" className="px-4 py-3 text-left font-medium text-zinc-400">Project</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Tokens</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Cost</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Turns</th>
                </tr>
              </thead>
              <tbody>
                {state.data.sessions.map((session) => (
                  <tr key={session.sessionId} className="border-b border-zinc-800 last:border-0 hover:bg-zinc-800/50">
                    <td className="px-4 py-3 text-zinc-300 tabular-nums whitespace-nowrap">
                      <div>{formatDate(session.startTime)}</div>
                      <div className="text-xs text-zinc-500">{formatTime(session.startTime)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-zinc-200 max-w-[200px] truncate">{session.projectName}</div>
                    </td>
                    <td className="px-4 py-3 text-right text-zinc-300 tabular-nums">
                      {formatTokens(session.totalTokens)}
                    </td>
                    <td className="px-4 py-3 text-right text-zinc-300 tabular-nums">
                      {formatCost(session.estimatedCost)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-zinc-400">
                      {session.turnCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {state.data.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-zinc-800 px-4 py-3">
              <p className="text-xs text-zinc-500">
                Page {state.data.page} of {state.data.totalPages} &middot; {state.data.total} sessions
              </p>
              <div className="flex items-center gap-2">
                <PaginationButton
                  label="Previous"
                  disabled={state.data.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                />
                <PaginationButton
                  label="Next"
                  disabled={state.data.page >= state.data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

interface PaginationButtonProps {
  label: string
  disabled: boolean
  onClick: () => void
}

function PaginationButton({ label, disabled, onClick }: PaginationButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-md px-3 py-1.5 text-xs font-medium bg-zinc-800 text-zinc-100 hover:bg-zinc-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {label}
    </button>
  )
}
