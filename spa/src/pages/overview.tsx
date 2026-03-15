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
} from 'recharts'
import { DollarSign, Hash, Users, ChevronRight } from 'lucide-react'
import { StatCard } from '@/components/ui/stat-card'
import {
  fetchOverview,
  fetchUsers,
  fetchToolsBreakdown,
  type OverviewStats,
  type UsersResponse,
  type ToolsBreakdownResponse,
} from '@/api/client'
import { formatTokens, formatCost } from '@/lib/format'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: OverviewStats; usersData: UsersResponse; toolsData: ToolsBreakdownResponse }
  | { status: 'error'; message: string }

interface BarTooltipProps {
  active?: boolean
  payload?: Array<{ value: number }>
  label?: string
  formatter?: (v: number) => string
}

function SimpleBarTooltip({ active, payload, label, formatter }: BarTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-zinc-300 max-w-[180px] truncate">{label}</p>
      <p className="text-zinc-400">{formatter ? formatter(payload[0].value) : payload[0].value.toLocaleString()}</p>
    </div>
  )
}

export function OverviewPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    Promise.all([
      fetchOverview(),
      fetchUsers(),
      fetchToolsBreakdown(),
    ])
      .then(([overview, usersData, toolsData]) => {
        if (!cancelled) {
          setState({ status: 'success', data: overview, usersData, toolsData })
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load overview'
          setState({ status: 'error', message })
        }
      })

    return () => { cancelled = true }
  }, [])

  if (state.status === 'loading') {
    return (
      <div className="space-y-6">
        <PageHeader />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="space-y-6">
        <PageHeader />
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-12 text-center text-sm text-red-400">
          {state.message}
        </div>
      </div>
    )
  }

  const { data, usersData, toolsData } = state
  const topTools = [...toolsData.tools].sort((a, b) => b.count - a.count).slice(0, 8)

  return (
    <div className="space-y-6">
      <PageHeader />

      {/* Team stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Total Sessions"
          value={data.totalSessions.toLocaleString()}
          icon={<Hash className="h-4 w-4" />}
        />
        <StatCard
          title="Total Tokens"
          value={formatTokens(data.totalTokens)}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          title="Total Cost"
          value={formatCost(data.totalCost)}
          icon={<DollarSign className="h-4 w-4" />}
        />
      </div>

      {/* User cards */}
      {usersData.users.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Team Members
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {usersData.users.map((user) => (
              <Link
                key={user.userName}
                to={`/users/${encodeURIComponent(user.userName)}`}
                className="group rounded-lg border border-zinc-800 bg-zinc-900 p-4 transition-colors hover:border-zinc-700 hover:bg-zinc-800/50"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500/10 text-blue-400 text-sm font-semibold">
                      {user.userName.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm font-medium text-zinc-100">{user.userName}</span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-zinc-600 transition-colors group-hover:text-zinc-400" />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-zinc-500">Sessions</p>
                    <p className="tabular-nums text-zinc-300">{user.totalSessions.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Tokens</p>
                    <p className="tabular-nums text-zinc-300">{formatTokens(user.totalTokens)}</p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Cost</p>
                    <p className="tabular-nums text-zinc-300">{formatCost(user.totalCost)}</p>
                  </div>
                </div>
                {user.topProject && (
                  <p className="mt-2 truncate text-xs text-zinc-500">
                    Top: {user.topProject}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Top tools */}
      {topTools.length > 0 && (
        <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Top Tools (Team)
          </h2>
          <ResponsiveContainer width="100%" height={Math.max(160, topTools.length * 24)}>
            <BarChart
              data={topTools}
              layout="vertical"
              margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#71717a' }} axisLine={false} tickLine={false} />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 10, fill: '#71717a' }}
                axisLine={false}
                tickLine={false}
                width={80}
              />
              <Tooltip content={<SimpleBarTooltip />} cursor={{ fill: '#27272a' }} />
              <Bar dataKey="count" fill="#3b82f6" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}
    </div>
  )
}

function PageHeader() {
  return (
    <div>
      <h1 className="text-xl font-semibold text-zinc-100">Team Overview</h1>
      <p className="mt-1 text-sm text-zinc-500">Claude Code usage across the team</p>
    </div>
  )
}
