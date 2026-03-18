import { Hono } from 'hono'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { spawnSync } from 'node:child_process'

const app = new Hono()

interface PluginEntry {
  name: string
  version: string
  githubUrl: string
  localPath: string
  installedAt: string
  enabled: boolean
  cronSchedule?: string
  config: Record<string, unknown>
}

interface PluginRegistry {
  plugins: PluginEntry[]
}

interface PluginManifest {
  name: string
  version: string
  description: string
  author: string
  requiredEnv?: string[]
}

const REGISTRY_PATH = join(homedir(), '.cc-analytics', 'plugins.json')

function loadRegistry(): PluginRegistry {
  if (!existsSync(REGISTRY_PATH)) {
    return { plugins: [] }
  }
  return JSON.parse(readFileSync(REGISTRY_PATH, 'utf-8')) as PluginRegistry
}

function saveRegistry(registry: PluginRegistry): void {
  writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2), 'utf-8')
}

/** Collect env vars needed to run a plugin via the CLI subprocess. */
function buildPluginEnv(plugin: PluginEntry): Record<string, string> {
  // Base vars used by the CLI and common plugins
  const knownVars = ['PATH', 'HOME', 'NODE_ENV', 'GCP_PROJECT_ID', 'BQ_DATASET', 'CC_USER_NAME', 'USER']

  // Add any vars declared in the plugin manifest
  try {
    const manifestPath = join(plugin.localPath, 'plugin.json')
    if (existsSync(manifestPath)) {
      const manifest: PluginManifest = JSON.parse(readFileSync(manifestPath, 'utf-8'))
      if (manifest.requiredEnv) {
        knownVars.push(...manifest.requiredEnv)
      }
    }
  } catch {
    // Skip — missing manifest is caught later in the CLI runner
  }

  const env: Record<string, string> = {}
  for (const key of knownVars) {
    const value = process.env[key]
    if (value !== undefined) {
      env[key] = value
    }
  }
  return env
}

app.get('/', (c) => {
  try {
    const registry = loadRegistry()
    const plugins = registry.plugins.map((p) => {
      let description = ''
      try {
        const manifestPath = join(p.localPath, 'plugin.json')
        if (existsSync(manifestPath)) {
          const manifest: PluginManifest = JSON.parse(readFileSync(manifestPath, 'utf-8'))
          description = manifest.description
        }
      } catch {
        // Skip
      }

      return {
        name: p.name,
        version: p.version,
        description,
        githubUrl: p.githubUrl,
        enabled: p.enabled,
        cronSchedule: p.cronSchedule,
      }
    })

    let syncStatus = undefined
    const statePath = join(homedir(), '.cc-analytics', 'data', 'sync-state.json')
    if (existsSync(statePath)) {
      try {
        const state = JSON.parse(readFileSync(statePath, 'utf-8'))
        syncStatus = {
          lastSyncAt: state.lastSyncAt ?? '',
          totalFiles: Object.keys(state.synced ?? {}).length,
        }
      } catch {
        // Skip
      }
    }

    return c.json({ plugins, syncStatus })
  } catch {
    return c.json({ plugins: [] })
  }
})

app.post('/:name/toggle', (c) => {
  const { name } = c.req.param()

  try {
    const registry = loadRegistry()
    const plugin = registry.plugins.find((p) => p.name === name)

    if (!plugin) {
      return c.json({ error: `Plugin "${name}" not found` }, 404)
    }

    plugin.enabled = !plugin.enabled
    saveRegistry(registry)

    return c.json({ name: plugin.name, enabled: plugin.enabled })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return c.json({ error: `Failed to toggle plugin: ${message}` }, 500)
  }
})

app.post('/:name/run', (c) => {
  const { name } = c.req.param()

  const registry = loadRegistry()
  const plugin = registry.plugins.find((p) => p.name === name)

  if (!plugin) {
    return c.json({ error: `Plugin "${name}" not found` }, 404)
  }

  if (!plugin.enabled) {
    return c.json({ success: false, message: `Plugin "${name}" is disabled` }, 400)
  }

  const result = spawnSync('npx', ['cc-analytics-cli', 'plugin', 'run', name], {
    encoding: 'utf-8',
    timeout: 120_000,
    env: buildPluginEnv(plugin),
  })

  if (result.error) {
    return c.json({ success: false, message: result.error.message }, 500)
  }

  if (result.status !== 0) {
    const stderr = result.stderr?.trim()
    return c.json(
      { success: false, message: stderr || `Plugin exited with code ${result.status}` },
      500,
    )
  }

  return c.json({ success: true, output: result.stdout?.trim() })
})

export default app
