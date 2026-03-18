import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts'
import { ChevronRight } from 'lucide-react'
import { fetchUsers, type UserSummary } from '@/api/client'
import { formatCost, formatTokens } from '@/lib/format'
import { chartColor } from '@/lib/chart'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: UserSummary[] }
  | { status: 'error'; message: string }

interface BarTooltipProps {
  active?: boolean
  payload?: Array<{ value: number; payload: UserSummary }>
  label?: string
}

function SessionsBarTooltip({ active, payload, label }: BarTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-zinc-300">{label}</p>
      <p className="text-zinc-400">{payload[0].value.toLocaleString()} sessions</p>
    </div>
  )
}

export function SessionsPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    fetchUsers()
      .then((res) => {
        if (!cancelled) {
          const sorted = [...res.users].sort((a, b) => b.totalSessions - a.totalSessions)
          setState({ status: 'success', data: sorted })
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load sessions'
          setState({ status: 'error', message })
        }
      })

    return () => { cancelled = true }
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-100">Sessions</h1>
        <p className="mt-1 text-sm text-zinc-500">Session count ranking by team member</p>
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
          No session data available.
        </div>
      )}

      {state.status === 'success' && state.data.length > 0 && (
        <>
          {/* Bar chart */}
          <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Sessions by User
            </h2>
            <ResponsiveContainer width="100%" height={Math.max(200, state.data.length * 40)}>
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
                />
                <YAxis
                  type="category"
                  dataKey="userName"
                  tick={{ fontSize: 11, fill: '#71717a' }}
                  axisLine={false}
                  tickLine={false}
                  width={100}
                />
                <Tooltip content={<SessionsBarTooltip />} cursor={{ fill: '#27272a' }} />
                <Bar dataKey="totalSessions" radius={[0, 3, 3, 0]}>
                  {state.data.map((_, i) => (
                    <Cell key={i} fill={chartColor(i)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </section>

          {/* Ranking table */}
          <section className="rounded-lg border border-zinc-800 bg-zinc-900">
            <h2 className="border-b border-zinc-800 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              User Ranking
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-800">
                    <th scope="col" className="px-4 py-3 text-left font-medium text-zinc-400 w-12">#</th>
                    <th scope="col" className="px-4 py-3 text-left font-medium text-zinc-400">User</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Sessions</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Tokens</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Cost</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">Top Project</th>
                    <th scope="col" className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {state.data.map((user, i) => (
                    <tr key={user.userName} className="border-b border-zinc-800 last:border-0 hover:bg-zinc-800/50 group">
                      <td className="px-4 py-3 text-zinc-500 tabular-nums">{i + 1}</td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/users/${encodeURIComponent(user.userName)}`}
                          className="flex items-center gap-2 text-zinc-200 hover:text-blue-400 transition-colors"
                        >
                          <span
                            className="inline-block h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: chartColor(i) }}
                          />
                          {user.userName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-zinc-200">
                        {user.totalSessions.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-300">
                        {formatTokens(user.totalTokens)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-300">
                        {formatCost(user.totalCost)}
                      </td>
                      <td className="px-4 py-3 text-right text-zinc-400 max-w-[160px] truncate">
                        {user.topProject ?? '-'}
                      </td>
                      <td className="px-2 py-3">
                        <Link
                          to={`/users/${encodeURIComponent(user.userName)}`}
                          className="text-zinc-600 group-hover:text-zinc-400 transition-colors"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Link>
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
