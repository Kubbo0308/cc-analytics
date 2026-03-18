import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { Activity, DollarSign, Hash, ChevronRight, TrendingUp, Users, Zap } from 'lucide-react'
import { StatCard } from '@/components/ui/stat-card'
import {
  fetchOverview,
  fetchUsers,
  fetchTimeline,
  fetchToolsBreakdown,
  type OverviewStats,
  type UsersResponse,
  type TimelinePoint,
  type ToolsBreakdownResponse,
} from '@/api/client'
import { formatTokens, formatCost } from '@/lib/format'
import { chartColor } from '@/lib/chart'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: OverviewStats; usersData: UsersResponse; timeline: TimelinePoint[]; toolsData: ToolsBreakdownResponse }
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

interface MiniTooltipProps {
  active?: boolean
  payload?: Array<{ value: number; name: string }>
  label?: string
}

function TimelineTooltip({ active, payload, label }: MiniTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const d = new Date(label ?? '')
  const dateLabel = isNaN(d.getTime())
    ? label
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-zinc-300">{dateLabel}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="text-zinc-400">
          {entry.name === 'cost' ? formatCost(entry.value) : entry.value.toLocaleString()} {entry.name}
        </p>
      ))}
    </div>
  )
}

export function OverviewPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const dateFrom = thirtyDaysAgo.toISOString().slice(0, 10)

    Promise.all([
      fetchOverview(),
      fetchUsers(),
      fetchTimeline({ granularity: 'daily', dateFrom }),
      fetchToolsBreakdown(),
    ])
      .then(([overview, usersData, timelineRes, toolsData]) => {
        if (!cancelled) {
          setState({ status: 'success', data: overview, usersData, timeline: timelineRes.data, toolsData })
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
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

  const { data, usersData, timeline, toolsData } = state
  const topTools = data.topTools.slice(0, 8)
  const topSkills = toolsData.skills.slice(0, 5)
  const topSubagents = toolsData.subagents.slice(0, 5)
  const topUsers = [...usersData.users].sort((a, b) => b.totalCost - a.totalCost).slice(0, 5)

  // Model cost pie
  const modelPie = data.topModels.slice(0, 6).map((m, i) => ({
    name: m.name,
    value: m.totalCost,
    fill: chartColor(i),
  }))

  return (
    <div className="space-y-6">
      <PageHeader />

      {/* Team stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Sessions"
          value={data.totalSessions.toLocaleString()}
          icon={<Hash className="h-4 w-4" />}
        />
        <StatCard
          title="Total Tokens"
          value={formatTokens(data.totalTokens)}
          icon={<Activity className="h-4 w-4" />}
        />
        <StatCard
          title="Total Cost"
          value={formatCost(data.totalCost)}
          icon={<DollarSign className="h-4 w-4" />}
        />
        <StatCard
          title="Team Members"
          value={usersData.users.length.toLocaleString()}
          icon={<Users className="h-4 w-4" />}
        />
      </div>

      {/* Cost & Sessions trend (30 days) */}
      {timeline.length > 0 && (
        <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-blue-400" />
            Daily Activity (30 Days)
          </h2>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={timeline} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="grad-cost" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="grad-sessions" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />
              <XAxis
                dataKey="date"
                tickFormatter={(v: string) => {
                  const d = new Date(v)
                  return isNaN(d.getTime()) ? v : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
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
                tickFormatter={(v: number) => `$${v.toFixed(0)}`}
                width={40}
              />
              <Tooltip content={<TimelineTooltip />} />
              <Area
                yAxisId="sessions"
                type="monotone"
                dataKey="sessions"
                stroke="#3b82f6"
                strokeWidth={2}
                fill="url(#grad-sessions)"
                dot={false}
                activeDot={{ r: 3, strokeWidth: 0 }}
              />
              <Area
                yAxisId="cost"
                type="monotone"
                dataKey="cost"
                stroke="#f59e0b"
                strokeWidth={2}
                fill="url(#grad-cost)"
                dot={false}
                activeDot={{ r: 3, strokeWidth: 0 }}
              />
            </AreaChart>
          </ResponsiveContainer>
          <div className="mt-2 flex items-center justify-center gap-6 text-[10px] text-zinc-500">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
              Sessions
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-amber-500" />
              Cost (USD)
            </span>
          </div>
        </section>
      )}

      {/* Two-column: User ranking preview + Model cost distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Users quick ranking */}
        <section className="rounded-lg border border-zinc-800 bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Top Users by Cost
            </h2>
            <Link to="/rankings" className="text-xs text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1">
              View All <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-zinc-800">
            {topUsers.map((user, i) => (
              <Link
                key={user.userName}
                to={`/users/${encodeURIComponent(user.userName)}`}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-zinc-800/50"
              >
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                  i === 0 ? 'bg-yellow-500/15 text-yellow-400' :
                  i === 1 ? 'bg-zinc-400/15 text-zinc-300' :
                  i === 2 ? 'bg-orange-500/15 text-orange-400' :
                  'bg-zinc-800 text-zinc-500'
                }`}>
                  {i + 1}
                </span>
                <div className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold"
                     style={{ backgroundColor: `${chartColor(i)}20`, color: chartColor(i) }}>
                  {user.userName.charAt(0).toUpperCase()}
                </div>
                <span className="flex-1 truncate text-sm text-zinc-200">{user.userName}</span>
                <span className="tabular-nums text-xs text-zinc-400">{user.totalSessions} sess</span>
                <span className="tabular-nums text-xs font-medium text-zinc-100">{formatCost(user.totalCost)}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Model cost pie */}
        {modelPie.length > 0 && (
          <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Cost by Model
            </h2>
            <div className="flex items-center gap-4">
              <ResponsiveContainer width="50%" height={180}>
                <PieChart>
                  <Pie
                    data={modelPie}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={70}
                    strokeWidth={0}
                  >
                    {modelPie.map((entry, i) => (
                      <Cell key={entry.name} fill={chartColor(i)} />
                    ))}
                  </Pie>
                  <Tooltip content={<SimpleBarTooltip formatter={formatCost} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-1.5">
                {modelPie.map((m) => (
                  <div key={m.name} className="flex items-center gap-2 text-xs">
                    <span className="inline-block h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: m.fill }} />
                    <span className="truncate text-zinc-300 flex-1">{m.name}</span>
                    <span className="tabular-nums text-zinc-400 shrink-0">{formatCost(m.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Two-column: Skills + Subagents quick view */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {topSkills.length > 0 && (
          <section className="rounded-lg border border-zinc-800 bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
                <Zap className="h-3.5 w-3.5 text-yellow-400" />
                Popular Skills
              </h2>
              <Link to="/tools" className="text-xs text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1">
                View All <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-zinc-800">
              {topSkills.map((skill, i) => (
                <div key={skill.name} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: chartColor(i) }} />
                  <span className="truncate text-sm text-zinc-200 flex-1">{skill.name}</span>
                  <span className="shrink-0 tabular-nums text-xs text-zinc-400">{skill.count.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {topSubagents.length > 0 && (
          <section className="rounded-lg border border-zinc-800 bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-purple-400" />
                Top Subagents
              </h2>
              <Link to="/tools" className="text-xs text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1">
                View All <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="divide-y divide-zinc-800">
              {topSubagents.map((sa, i) => (
                <div key={sa.agentType} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: chartColor(i) }} />
                  <span className="truncate text-sm text-zinc-200 flex-1">{sa.agentType}</span>
                  <span className="shrink-0 tabular-nums text-xs text-zinc-400">{sa.count.toLocaleString()}</span>
                  <span className="shrink-0 tabular-nums text-xs text-zinc-300">{formatCost(sa.totalCost)}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Team Members grid */}
      {usersData.users.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Team Members
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {usersData.users.map((user, i) => (
              <Link
                key={user.userName}
                to={`/users/${encodeURIComponent(user.userName)}`}
                className="group rounded-lg border border-zinc-800 bg-zinc-900 p-4 transition-colors hover:border-zinc-700 hover:bg-zinc-800/50"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold"
                         style={{ backgroundColor: `${chartColor(i)}20`, color: chartColor(i) }}>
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
