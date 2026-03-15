import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { ArrowLeft, Activity, DollarSign, Hash } from 'lucide-react'
import { StatCard } from '@/components/ui/stat-card'
import {
  fetchOverview,
  fetchTimeline,
  fetchToolsBreakdown,
  type OverviewStats,
  type TimelinePoint,
  type ToolsBreakdownResponse,
} from '@/api/client'
import { formatTokens, formatCost } from '@/lib/format'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: OverviewStats; timeline: TimelinePoint[]; toolsData: ToolsBreakdownResponse }
  | { status: 'error'; message: string }

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ef4444', '#06b6d4', '#f97316', '#84cc16']

interface MiniTooltipProps {
  active?: boolean
  payload?: Array<{ value: number; name: string }>
  label?: string
  formatter?: (v: number) => string
}

function MiniTooltip({ active, payload, label, formatter }: MiniTooltipProps) {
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
          {formatter ? formatter(entry.value) : entry.value}
        </p>
      ))}
    </div>
  )
}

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

function RankList({ items, valueFormatter }: { items: Array<{ name: string; value: number }>; valueFormatter?: (v: number) => string }) {
  return (
    <div className="divide-y divide-zinc-800">
      {items.map((item, i) => (
        <div key={item.name} className="flex items-center gap-3 px-4 py-2.5">
          <span className="shrink-0 text-xs font-medium text-zinc-500 w-5 text-right">{i + 1}</span>
          <span className="truncate text-sm text-zinc-200 flex-1">{item.name}</span>
          <span className="shrink-0 tabular-nums text-xs text-zinc-400">
            {valueFormatter ? valueFormatter(item.value) : item.value.toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  )
}

export function UserDetailPage() {
  const { userName } = useParams<{ userName: string }>()
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    if (!userName) return
    let cancelled = false

    const userFilter = { user: userName }
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const dateFrom = thirtyDaysAgo.toISOString().slice(0, 10)

    Promise.all([
      fetchOverview(userFilter),
      fetchTimeline({ ...userFilter, granularity: 'daily', dateFrom }),
      fetchToolsBreakdown(userFilter),
    ])
      .then(([overview, timelineRes, toolsData]) => {
        if (!cancelled) {
          setState({
            status: 'success',
            data: overview,
            timeline: timelineRes.data,
            toolsData,
          })
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load user data'
          setState({ status: 'error', message })
        }
      })

    return () => { cancelled = true }
  }, [userName])

  if (state.status === 'loading') {
    return (
      <div className="space-y-6">
        <UserHeader userName={userName ?? ''} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
          ))}
        </div>
        <div className="h-48 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="space-y-6">
        <UserHeader userName={userName ?? ''} />
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-12 text-center text-sm text-red-400">
          {state.message}
        </div>
      </div>
    )
  }

  const { data, timeline, toolsData } = state

  const topProjects = data.topProjects.slice(0, 6).map((p) => ({
    name: p.name,
    value: p.totalCost,
    count: p.count,
  }))

  const topTools = [...toolsData.tools].sort((a, b) => b.count - a.count).slice(0, 8)
  const topSubagents = [...toolsData.subagents].sort((a, b) => b.count - a.count).slice(0, 8)

  const pieData = topProjects.map((p, i) => ({ ...p, fill: COLORS[i % COLORS.length] }))

  return (
    <div className="space-y-6">
      <UserHeader userName={userName ?? ''} />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Sessions"
          value={data.totalSessions.toLocaleString()}
          icon={<Hash className="h-4 w-4" />}
        />
        <StatCard
          title="Tokens"
          value={formatTokens(data.totalTokens)}
          icon={<Activity className="h-4 w-4" />}
        />
        <StatCard
          title="Cost"
          value={formatCost(data.totalCost)}
          icon={<DollarSign className="h-4 w-4" />}
        />
      </div>

      {/* Cost trend (30 days) */}
      {timeline.length > 0 && (
        <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Daily Cost &amp; Sessions (30 Days)
          </h2>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={timeline} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="grad-user-cost" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="grad-user-sessions" x1="0" y1="0" x2="0" y2="1">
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
              <Tooltip content={<MiniTooltip />} />
              <Area
                yAxisId="sessions"
                type="monotone"
                dataKey="sessions"
                stroke="#3b82f6"
                strokeWidth={2}
                fill="url(#grad-user-sessions)"
                dot={false}
                activeDot={{ r: 3, strokeWidth: 0 }}
              />
              <Area
                yAxisId="cost"
                type="monotone"
                dataKey="cost"
                stroke="#f59e0b"
                strokeWidth={2}
                fill="url(#grad-user-cost)"
                dot={false}
                activeDot={{ r: 3, strokeWidth: 0 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </section>
      )}

      {/* Two-column: Projects pie + Top Tools bar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Project cost distribution */}
        {topProjects.length > 0 && (
          <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Cost by Project
            </h2>
            <div className="flex items-center gap-4">
              <ResponsiveContainer width="50%" height={180}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={70}
                    strokeWidth={0}
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={entry.name} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<SimpleBarTooltip formatter={formatCost} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-1.5">
                {pieData.map((p) => (
                  <div key={p.name} className="flex items-center gap-2 text-xs">
                    <span className="inline-block h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: p.fill }} />
                    <span className="truncate text-zinc-300 flex-1">{p.name}</span>
                    <span className="tabular-nums text-zinc-400 shrink-0">{formatCost(p.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Top tools */}
        {topTools.length > 0 && (
          <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Top Tools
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

      {/* Two-column: Subagents + Models */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {topSubagents.length > 0 && (
          <section className="rounded-lg border border-zinc-800 bg-zinc-900">
            <h2 className="border-b border-zinc-800 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Top Subagents
            </h2>
            <RankList
              items={topSubagents.map((s) => ({ name: s.agentType, value: s.count }))}
            />
          </section>
        )}

        {data.topModels.length > 0 && (
          <section className="rounded-lg border border-zinc-800 bg-zinc-900">
            <h2 className="border-b border-zinc-800 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Top Models
            </h2>
            <RankList
              items={data.topModels.map((m) => ({ name: m.name, value: m.totalCost }))}
              valueFormatter={formatCost}
            />
          </section>
        )}
      </div>
    </div>
  )
}

function UserHeader({ userName }: { userName: string }) {
  return (
    <div className="flex items-center gap-3">
      <Link
        to="/"
        className="flex items-center justify-center rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
      >
        <ArrowLeft className="h-4 w-4" />
      </Link>
      <div>
        <h1 className="text-xl font-semibold text-zinc-100">{userName}</h1>
        <p className="mt-0.5 text-sm text-zinc-500">User analytics</p>
      </div>
    </div>
  )
}
