import { useEffect, useState } from 'react'
import { fetchSessions, type SessionsResponse } from '@/api/client'
import { formatCost, formatDate, formatTime, formatTokens } from '@/lib/format'

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: SessionsResponse }
  | { status: 'error'; message: string }

export function SessionsPage() {
  const [page, setPage] = useState(1)
  const [state, setState] = useState<LoadState>({ status: 'loading' })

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
