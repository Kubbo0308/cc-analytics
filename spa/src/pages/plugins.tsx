import { useEffect, useState, useCallback } from 'react'
import { Package, Github, Clock, Play, ToggleLeft, ToggleRight, RefreshCw, Database, Loader2 } from 'lucide-react'

interface PluginInfo {
  name: string
  version: string
  description: string
  githubUrl: string
  enabled: boolean
  cronSchedule?: string
  lastRun?: string
  lastResult?: { success: boolean; recordsSynced?: number; message?: string }
}

interface PluginsResponse {
  plugins: PluginInfo[]
  syncStatus?: {
    lastSyncAt: string
    totalFiles: number
  }
}

type LoadState =
  | { status: 'loading' }
  | { status: 'success'; data: PluginsResponse }
  | { status: 'error'; message: string }

interface RunState {
  pluginName: string
  status: 'running' | 'success' | 'error'
  message?: string
}

export function PluginsPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [runStates, setRunStates] = useState<Map<string, RunState>>(new Map())

  const loadPlugins = useCallback(() => {
    fetch('/api/plugins')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((data: PluginsResponse) => {
        setState({ status: 'success', data })
      })
      .catch((_err: unknown) => {
        setState({ status: 'success', data: { plugins: [] } })
      })
  }, [])

  useEffect(() => {
    loadPlugins()
  }, [loadPlugins])

  const handleToggle = async (pluginName: string) => {
    try {
      const res = await fetch(`/api/plugins/${pluginName}/toggle`, { method: 'POST' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const result: { name: string; enabled: boolean } = await res.json()

      // Update local state
      setState((prev) => {
        if (prev.status !== 'success') return prev
        return {
          ...prev,
          data: {
            ...prev.data,
            plugins: prev.data.plugins.map((p) =>
              p.name === result.name ? { ...p, enabled: result.enabled } : p
            ),
          },
        }
      })
    } catch (err) {
      console.error('Failed to toggle plugin:', err)
    }
  }

  const handleRun = async (pluginName: string) => {
    setRunStates((prev) => {
      const next = new Map(prev)
      next.set(pluginName, { pluginName, status: 'running' })
      return next
    })

    try {
      const res = await fetch(`/api/plugins/${pluginName}/run`, { method: 'POST' })
      const result = await res.json()

      setRunStates((prev) => {
        const next = new Map(prev)
        next.set(pluginName, {
          pluginName,
          status: result.success ? 'success' : 'error',
          message: result.message ?? (result.success ? 'Completed' : 'Failed'),
        })
        return next
      })

      // Clear result after 5 seconds
      setTimeout(() => {
        setRunStates((prev) => {
          const next = new Map(prev)
          next.delete(pluginName)
          return next
        })
      }, 5000)

      // Reload plugins to get updated state
      loadPlugins()
    } catch (err) {
      setRunStates((prev) => {
        const next = new Map(prev)
        next.set(pluginName, {
          pluginName,
          status: 'error',
          message: err instanceof Error ? err.message : 'Unknown error',
        })
        return next
      })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-100">Plugins</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage data collection plugins and sync status
        </p>
      </div>

      {/* Sync Status */}
      {state.status === 'success' && state.data.syncStatus && (
        <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex items-center gap-3">
            <Database className="h-5 w-5 text-green-400" />
            <div>
              <p className="text-sm font-medium text-zinc-200">Sync Active</p>
              <p className="text-xs text-zinc-500">
                Last sync: {new Date(state.data.syncStatus.lastSyncAt).toLocaleString()} · {state.data.syncStatus.totalFiles} files tracked
              </p>
            </div>
            <button
              onClick={loadPlugins}
              className="ml-auto rounded-md p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Getting started guide */}
      <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="mb-3 text-sm font-semibold text-zinc-200 flex items-center gap-2">
          <Package className="h-4 w-4 text-blue-400" />
          Plugin Marketplace
        </h2>
        <p className="text-sm text-zinc-400 mb-4">
          Install plugins from GitHub to extend cc-analytics with new data collectors and analyzers.
        </p>
        <div className="rounded-md bg-zinc-950 p-4 font-mono text-xs text-zinc-300 space-y-2">
          <p className="text-zinc-500"># 1. Initial setup — configure GCP credentials &amp; create BigQuery table</p>
          <p><span className="text-green-400">$</span> cc-analytics setup</p>
          <p className="text-zinc-500 mt-3"># 2. Install the transcript sync plugin from GitHub</p>
          <p><span className="text-green-400">$</span> cc-analytics plugin add owner/cc-analytics-plugin-transcript-sync</p>
          <p className="text-zinc-500 mt-3"># 3. Start cron scheduler (auto-sync every 30 min)</p>
          <p><span className="text-green-400">$</span> cc-analytics cron start</p>
          <p className="text-zinc-500 mt-3"># Or run a one-time manual sync</p>
          <p><span className="text-green-400">$</span> cc-analytics sync run</p>
        </div>
      </section>

      {/* Plugin cards */}
      {state.status === 'loading' && (
        <div className="h-32 rounded-lg border border-zinc-800 bg-zinc-900 animate-pulse" />
      )}

      {state.status === 'success' && state.data.plugins.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Installed Plugins
          </h2>
          {state.data.plugins.map((plugin) => {
            const runState = runStates.get(plugin.name)
            return (
              <div key={plugin.name} className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`h-2 w-2 rounded-full ${plugin.enabled ? 'bg-green-400' : 'bg-zinc-600'}`} />
                    <span className="text-sm font-medium text-zinc-100">{plugin.name}</span>
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">v{plugin.version}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Run button */}
                    <button
                      onClick={() => handleRun(plugin.name)}
                      disabled={!plugin.enabled || runState?.status === 'running'}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed bg-blue-500/15 text-blue-400 hover:bg-blue-500/25"
                    >
                      {runState?.status === 'running' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Play className="h-3 w-3" />
                      )}
                      Run
                    </button>
                    {/* Toggle button */}
                    <button
                      onClick={() => handleToggle(plugin.name)}
                      className="text-zinc-400 hover:text-zinc-200 transition-colors"
                      title={plugin.enabled ? 'Disable plugin' : 'Enable plugin'}
                    >
                      {plugin.enabled ? (
                        <ToggleRight className="h-5 w-5 text-green-400" />
                      ) : (
                        <ToggleLeft className="h-5 w-5 text-zinc-600" />
                      )}
                    </button>
                    {/* GitHub link */}
                    <a
                      href={plugin.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-500 hover:text-zinc-300 transition-colors"
                    >
                      <Github className="h-4 w-4" />
                    </a>
                  </div>
                </div>
                <p className="text-xs text-zinc-400 mb-3">{plugin.description}</p>
                <div className="flex items-center gap-4 text-xs text-zinc-500">
                  {plugin.cronSchedule && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {plugin.cronSchedule}
                    </span>
                  )}
                  {runState && runState.status !== 'running' && (
                    <span className={`flex items-center gap-1 ${runState.status === 'success' ? 'text-green-400' : 'text-red-400'}`}>
                      {runState.status === 'success' ? '✓' : '✗'}
                      {runState.message}
                    </span>
                  )}
                  {!runState && plugin.lastResult && (
                    <span className={`flex items-center gap-1 ${plugin.lastResult.success ? 'text-green-400' : 'text-red-400'}`}>
                      {plugin.lastResult.success ? '✓' : '✗'}
                      {plugin.lastResult.message}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </section>
      )}

      {state.status === 'success' && state.data.plugins.length === 0 && (
        <div className="rounded-lg border border-dashed border-zinc-700 bg-zinc-900/50 p-8 text-center">
          <Package className="mx-auto h-8 w-8 text-zinc-600 mb-3" />
          <p className="text-sm text-zinc-400">No plugins installed yet.</p>
          <p className="text-xs text-zinc-500 mt-1">
            Use <code className="rounded bg-zinc-800 px-1.5 py-0.5">cc-analytics plugin add</code> to get started.
          </p>
        </div>
      )}

      {/* How it works */}
      <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-6">
        <h2 className="mb-4 text-sm font-semibold text-zinc-200">How Plugin Distribution Works</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Step number={1} title="Run Setup" description="'cc-analytics setup' configures GCP auth, creates the BigQuery dataset and sessions table." />
          <Step number={2} title="Install Plugin" description="'cc-analytics plugin add owner/repo' clones from GitHub, validates manifest, and auto-checks BigQuery access." />
          <Step number={3} title="Create a Plugin" description="Create a GitHub repo with plugin.json manifest and an entry point that exports a run() function." />
          <Step number={4} title="Auto-Sync" description="Plugins with cron schedules auto-run on a timer. Start with 'cc-analytics cron start'." />
        </div>
      </section>
    </div>
  )
}

function Step({ number, title, description }: { number: number; title: string; description: string }) {
  return (
    <div className="flex gap-3">
      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-500/15 text-xs font-bold text-blue-400">
        {number}
      </div>
      <div>
        <p className="text-sm font-medium text-zinc-200">{title}</p>
        <p className="mt-0.5 text-xs text-zinc-400">{description}</p>
      </div>
    </div>
  )
}
