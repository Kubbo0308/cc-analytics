import { useEffect, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { StatCard } from '@/components/ui/stat-card'
import { fetchErrors, type ErrorsResponse } from '@/api/client'
import { formatDate, formatTime } from '@/lib/format'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: ErrorsResponse }
  | { status: 'error'; message: string }

const HIGH_COUNT_THRESHOLD = 10

export function ErrorsPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    fetchErrors()
      .then((data) => {
        if (!cancelled) setState({ status: 'success', data })
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load errors'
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
        <h1 className="text-xl font-semibold text-zinc-100">Errors</h1>
        <p className="mt-1 text-sm text-zinc-500">Error events recorded during Claude Code sessions</p>
      </div>

      {state.status === 'loading' && (
        <div className="space-y-4">
          <div className="h-24 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
          <div className="h-48 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
        </div>
      )}

      {state.status === 'error' && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-12 text-center text-sm text-red-400">
          {state.message}
        </div>
      )}

      {state.status === 'success' && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              title="Total Errors"
              value={state.data.total.toLocaleString()}
              icon={<AlertCircle className="h-4 w-4" />}
            />
          </div>

          {state.data.errors.length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-6 py-16 text-center text-sm text-zinc-500">
              No errors recorded.
            </div>
          ) : (
            <section className="rounded-lg border border-zinc-800 bg-zinc-900">
              <h2 className="border-b border-zinc-800 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Error Details
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800">
                      <th scope="col" className="px-4 py-3 text-left font-medium text-zinc-400">
                        Error Type
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium text-zinc-400">
                        Count
                      </th>
                      <th scope="col" className="px-4 py-3 text-left font-medium text-zinc-400">
                        Last Seen
                      </th>
                      <th scope="col" className="px-4 py-3 text-left font-medium text-zinc-400">
                        Project
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.data.errors.map((entry) => {
                      const isHighCount = entry.count >= HIGH_COUNT_THRESHOLD
                      return (
                        <tr
                          key={`${entry.errorType}::${entry.project}`}
                          className="border-b border-zinc-800 last:border-0 hover:bg-zinc-800/50"
                        >
                          <td className="px-4 py-3">
                            <span
                              className={[
                                'truncate font-mono text-xs max-w-[240px] block',
                                isHighCount ? 'text-red-400' : 'text-zinc-200',
                              ].join(' ')}
                            >
                              {entry.errorType}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            <span
                              className={[
                                'font-semibold',
                                isHighCount ? 'text-red-400' : 'text-zinc-300',
                              ].join(' ')}
                            >
                              {entry.count.toLocaleString()}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-zinc-400 tabular-nums whitespace-nowrap">
                            <div>{formatDate(entry.lastSeen)}</div>
                            <div className="text-xs text-zinc-500">{formatTime(entry.lastSeen)}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="truncate text-zinc-400 max-w-[160px] block text-xs">
                              {entry.project}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
