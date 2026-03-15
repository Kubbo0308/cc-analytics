import { useEffect, useState } from 'react'
import { Activity, DollarSign, Hash } from 'lucide-react'
import { StatCard } from '@/components/ui/stat-card'
import { fetchOverview, type OverviewStats } from '@/api/client'
import { formatTokens, formatCost } from '@/lib/format'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: OverviewStats }
  | { status: 'error'; message: string }

export function OverviewPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    fetchOverview()
      .then((data) => {
        if (!cancelled) setState({ status: 'success', data })
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load overview'
          setState({ status: 'error', message })
        }
      })

    return () => {
      cancelled = true
    }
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

  const { data } = state

  return (
    <div className="space-y-6">
      <PageHeader />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Total Sessions"
          value={data.totalSessions}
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
      </div>

      {data.topProjects.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-zinc-400 uppercase tracking-wider">
            Top Projects
          </h2>
          <div className="rounded-lg border border-zinc-800 bg-zinc-900 divide-y divide-zinc-800">
            {data.topProjects.map((p) => (
              <div key={p.name} className="flex items-center justify-between px-4 py-3">
                <span className="text-sm text-zinc-200 truncate max-w-xs">{p.name}</span>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-xs text-zinc-500 tabular-nums">{p.count} sessions</span>
                  <span className="text-xs text-zinc-400 tabular-nums">{formatCost(p.totalCost)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {data.topModels.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-zinc-400 uppercase tracking-wider">
            Top Models
          </h2>
          <div className="rounded-lg border border-zinc-800 bg-zinc-900 divide-y divide-zinc-800">
            {data.topModels.map((m) => (
              <div key={m.name} className="flex items-center justify-between px-4 py-3">
                <span className="text-sm text-zinc-200 truncate max-w-xs">{m.name}</span>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-xs text-zinc-500 tabular-nums">{formatTokens(m.count)} tokens</span>
                  <span className="text-xs text-zinc-400 tabular-nums">{formatCost(m.totalCost)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function PageHeader() {
  return (
    <div>
      <h1 className="text-xl font-semibold text-zinc-100">Overview</h1>
      <p className="mt-1 text-sm text-zinc-500">Your Claude Code usage at a glance</p>
    </div>
  )
}
