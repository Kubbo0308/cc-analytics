import { useEffect, useState } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts'
import {
  fetchToolsBreakdown,
  type ToolUsageEntry,
  type SubagentUsageEntry,
  type ToolsBreakdownResponse,
} from '@/api/client'
import { formatCost } from '@/lib/format'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: ToolsBreakdownResponse }
  | { status: 'error'; message: string }

const TOP_N = 10

interface BarTooltipProps {
  active?: boolean
  payload?: Array<{ value: number }>
  label?: string
}

function CountBarTooltip({ active, payload, label }: BarTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-zinc-300 max-w-[200px] truncate">{label}</p>
      <p className="text-zinc-400">{payload[0].value.toLocaleString()} calls</p>
    </div>
  )
}

interface ToolSectionProps {
  title: string
  entries: ToolUsageEntry[]
  barColor: string
  emptyMessage: string
}

function ToolSection({ title, entries, barColor, emptyMessage }: ToolSectionProps) {
  const sorted = [...entries].sort((a, b) => b.count - a.count)
  const topEntries = sorted.slice(0, TOP_N)

  return (
    <section className="rounded-lg border border-zinc-800 bg-zinc-900">
      <h2 className="border-b border-zinc-800 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
        {title}
      </h2>

      {entries.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-zinc-500">{emptyMessage}</p>
      ) : (
        <>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={Math.max(160, topEntries.length * 28)}>
              <BarChart
                data={topEntries}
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
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#71717a' }}
                  axisLine={false}
                  tickLine={false}
                  width={130}
                  tickFormatter={(v: string) =>
                    v.length > 20 ? `${v.slice(0, 18)}…` : v
                  }
                />
                <Tooltip content={<CountBarTooltip />} cursor={{ fill: '#27272a' }} />
                <Bar dataKey="count" fill={barColor} radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="divide-y divide-zinc-800 border-t border-zinc-800">
            {sorted.map((entry) => (
              <div
                key={entry.name}
                className="flex items-center justify-between px-4 py-2.5"
              >
                <span className="truncate text-sm text-zinc-200 max-w-xs">{entry.name}</span>
                <span className="ml-4 shrink-0 tabular-nums text-xs text-zinc-400">
                  {entry.count.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

interface SubagentSectionProps {
  entries: SubagentUsageEntry[]
}

function SubagentSection({ entries }: SubagentSectionProps) {
  const topEntries = [...entries]
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_N)
    .map((e) => ({ name: e.agentType, count: e.count }))

  return (
    <section className="rounded-lg border border-zinc-800 bg-zinc-900">
      <h2 className="border-b border-zinc-800 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
        Subagents
      </h2>

      {entries.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-zinc-500">No subagent usage recorded.</p>
      ) : (
        <>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={Math.max(160, topEntries.length * 28)}>
              <BarChart
                data={topEntries}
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
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#71717a' }}
                  axisLine={false}
                  tickLine={false}
                  width={130}
                  tickFormatter={(v: string) =>
                    v.length > 20 ? `${v.slice(0, 18)}…` : v
                  }
                />
                <Tooltip content={<CountBarTooltip />} cursor={{ fill: '#27272a' }} />
                <Bar dataKey="count" fill="#a855f7" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="divide-y divide-zinc-800 border-t border-zinc-800">
            {entries
              .slice()
              .sort((a, b) => b.count - a.count)
              .map((entry) => (
                <div
                  key={entry.agentType}
                  className="flex items-center justify-between px-4 py-2.5"
                >
                  <span className="truncate text-sm text-zinc-200 max-w-xs">{entry.agentType}</span>
                  <div className="ml-4 flex shrink-0 items-center gap-4">
                    <span className="tabular-nums text-xs text-zinc-400">
                      {entry.count.toLocaleString()} calls
                    </span>
                    <span className="tabular-nums text-xs text-zinc-300">
                      {formatCost(entry.totalCost)}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </>
      )}
    </section>
  )
}

export function ToolsPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    fetchToolsBreakdown()
      .then((data) => {
        if (!cancelled) setState({ status: 'success', data })
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load tools breakdown'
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
        <h1 className="text-xl font-semibold text-zinc-100">Tools</h1>
        <p className="mt-1 text-sm text-zinc-500">Usage breakdown across tools, MCP tools, skills, and subagents</p>
      </div>

      {state.status === 'loading' && (
        <div className="space-y-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-48 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-12 text-center text-sm text-red-400">
          {state.message}
        </div>
      )}

      {state.status === 'success' && (
        <div className="space-y-6">
          <ToolSection
            title="Built-in Tools"
            entries={state.data.tools}
            barColor="#3b82f6"
            emptyMessage="No built-in tool usage recorded."
          />
          <ToolSection
            title="MCP Tools"
            entries={state.data.mcpTools}
            barColor="#22c55e"
            emptyMessage="No MCP tool usage recorded."
          />
          <ToolSection
            title="Skills"
            entries={state.data.skills}
            barColor="#f59e0b"
            emptyMessage="No skill usage recorded."
          />
          <SubagentSection entries={state.data.subagents} />
        </div>
      )}
    </div>
  )
}
