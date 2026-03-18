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
import { Trophy, Zap, Star } from 'lucide-react'
import {
  fetchUsers,
  fetchToolsBreakdown,
  type UsersResponse,
  type ToolsBreakdownResponse,
} from '@/api/client'
import { formatCost, formatTokens } from '@/lib/format'
import { chartColor } from '@/lib/chart'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; users: UsersResponse; tools: ToolsBreakdownResponse }
  | { status: 'error'; message: string }

type RankMetric = 'cost' | 'sessions' | 'tokens'

interface BarTooltipProps {
  active?: boolean
  payload?: Array<{ value: number; dataKey: string }>
  label?: string
}

function RankTooltip({ active, payload, label }: BarTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const dataKey = payload[0].dataKey
  const value = payload[0].value
  const formatted =
    dataKey === 'cost' ? formatCost(value)
    : dataKey === 'tokens' ? formatTokens(value)
    : value.toLocaleString()
  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-zinc-300">{label}</p>
      <p className="text-zinc-400">{formatted}</p>
    </div>
  )
}

export function RankingsPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [metric, setMetric] = useState<RankMetric>('cost')

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchUsers(), fetchToolsBreakdown()])
      .then(([users, tools]) => {
        if (!cancelled) setState({ status: 'success', users, tools })
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ status: 'error', message: err instanceof Error ? err.message : 'Failed to load' })
      })
    return () => { cancelled = true }
  }, [])

  if (state.status === 'loading') {
    return (
      <div className="space-y-6">
        <PageHeader />
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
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

  const { users, tools } = state
  const sorted = [...users.users].sort((a, b) => {
    if (metric === 'cost') return b.totalCost - a.totalCost
    if (metric === 'sessions') return b.totalSessions - a.totalSessions
    return b.totalTokens - a.totalTokens
  })

  const chartData = sorted.slice(0, 15).map((u) => ({
    name: u.userName,
    cost: u.totalCost,
    sessions: u.totalSessions,
    tokens: u.totalTokens,
  }))

  const dataKey = metric
  const barColor = metric === 'cost' ? '#f59e0b' : metric === 'sessions' ? '#3b82f6' : '#22c55e'
  const formatter = metric === 'cost' ? formatCost : metric === 'tokens' ? formatTokens : (v: number) => v.toLocaleString()

  // Compute skill diversity score per user (would need per-user data, show placeholder radar)
  const topSkills = tools.skills.slice(0, 6)
  const topSubagents = tools.subagents.slice(0, 6)

  return (
    <div className="space-y-6">
      <PageHeader />

      {/* Metric selector */}
      <div className="flex items-center gap-2">
        {(['cost', 'sessions', 'tokens'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMetric(m)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              metric === m
                ? 'bg-zinc-700 text-zinc-100'
                : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-300'
            }`}
          >
            {m === 'cost' ? 'Cost' : m === 'sessions' ? 'Sessions' : 'Tokens'}
          </button>
        ))}
      </div>

      {/* User ranking chart */}
      <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
          User Ranking — {metric === 'cost' ? 'Total Cost' : metric === 'sessions' ? 'Session Count' : 'Token Usage'}
        </h2>
        <ResponsiveContainer width="100%" height={Math.max(200, chartData.length * 32)}>
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: '#71717a' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => formatter(v)}
            />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 11, fill: '#a1a1aa' }}
              axisLine={false}
              tickLine={false}
              width={120}
            />
            <Tooltip content={<RankTooltip />} cursor={{ fill: '#27272a' }} />
            <Bar dataKey={dataKey} fill={barColor} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </section>

      {/* User cards with rank badges */}
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Leaderboard
        </h2>
        <div className="space-y-2">
          {sorted.map((user, index) => (
            <Link
              key={user.userName}
              to={`/users/${encodeURIComponent(user.userName)}`}
              className="group flex items-center gap-4 rounded-lg border border-zinc-800 bg-zinc-900 p-4 transition-colors hover:border-zinc-700 hover:bg-zinc-800/50"
            >
              {/* Rank badge */}
              <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                index === 0 ? 'bg-yellow-500/15 text-yellow-400' :
                index === 1 ? 'bg-zinc-400/15 text-zinc-300' :
                index === 2 ? 'bg-orange-500/15 text-orange-400' :
                'bg-zinc-800 text-zinc-500'
              }`}>
                {index < 3 ? <Trophy className="h-4 w-4" /> : index + 1}
              </div>

              {/* User avatar */}
              <div className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold"
                   style={{ backgroundColor: `${chartColor(index)}20`, color: chartColor(index) }}>
                {user.userName.charAt(0).toUpperCase()}
              </div>

              {/* User info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-zinc-100">{user.userName}</p>
                {user.topProject && (
                  <p className="truncate text-xs text-zinc-500">Top: {user.topProject}</p>
                )}
              </div>

              {/* Stats */}
              <div className="flex items-center gap-6 text-xs">
                <div className="text-right">
                  <p className="text-zinc-500">Sessions</p>
                  <p className="tabular-nums text-zinc-300 font-medium">{user.totalSessions.toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-zinc-500">Tokens</p>
                  <p className="tabular-nums text-zinc-300 font-medium">{formatTokens(user.totalTokens)}</p>
                </div>
                <div className="text-right">
                  <p className="text-zinc-500">Cost</p>
                  <p className="tabular-nums text-zinc-100 font-semibold">{formatCost(user.totalCost)}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Skill adoption overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {topSkills.length > 0 && (
          <section className="rounded-lg border border-zinc-800 bg-zinc-900">
            <h2 className="border-b border-zinc-800 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-yellow-400" />
                Top Skills (Team)
              </div>
            </h2>
            <div className="divide-y divide-zinc-800">
              {topSkills.map((skill, i) => (
                <div key={skill.name} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="shrink-0 text-xs font-medium text-zinc-500 w-5 text-right">{i + 1}</span>
                  <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: chartColor(i) }} />
                  <span className="truncate text-sm text-zinc-200 flex-1">{skill.name}</span>
                  <span className="shrink-0 tabular-nums text-xs text-zinc-400">{skill.count.toLocaleString()} uses</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {topSubagents.length > 0 && (
          <section className="rounded-lg border border-zinc-800 bg-zinc-900">
            <h2 className="border-b border-zinc-800 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-purple-400" />
                Top Subagents (Team)
              </div>
            </h2>
            <div className="divide-y divide-zinc-800">
              {topSubagents.map((sa, i) => (
                <div key={sa.agentType} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="shrink-0 text-xs font-medium text-zinc-500 w-5 text-right">{i + 1}</span>
                  <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: chartColor(i) }} />
                  <span className="truncate text-sm text-zinc-200 flex-1">{sa.agentType}</span>
                  <div className="flex items-center gap-3">
                    <span className="shrink-0 tabular-nums text-xs text-zinc-400">{sa.count.toLocaleString()} calls</span>
                    <span className="shrink-0 tabular-nums text-xs text-zinc-300">{formatCost(sa.totalCost)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

function PageHeader() {
  return (
    <div>
      <h1 className="text-xl font-semibold text-zinc-100">Rankings</h1>
      <p className="mt-1 text-sm text-zinc-500">User leaderboard and skill adoption across the team</p>
    </div>
  )
}
