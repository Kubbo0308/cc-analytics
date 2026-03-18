/** Plugin manifest — every plugin repo must have a plugin.json at its root */
export interface PluginManifest {
  name: string
  version: string
  description: string
  author: string
  /** Plugin entry point relative to the plugin root */
  main: string
  /** What kind of plugin: "data-collector" sends data to BigQuery, "analyzer" processes data */
  type: 'data-collector' | 'analyzer' | 'webhook'
  /** Cron schedule expression, e.g. every 30 min */
  cron?: string
  /** Environment variables the plugin requires */
  requiredEnv?: string[]
  /** Configuration schema */
  config?: Record<string, PluginConfigField>
}

export interface PluginConfigField {
  type: 'string' | 'number' | 'boolean'
  description: string
  default?: string | number | boolean
  required?: boolean
}

/** Installed plugin entry stored in the registry */
export interface InstalledPlugin {
  name: string
  version: string
  githubUrl: string
  localPath: string
  installedAt: string
  enabled: boolean
  cronSchedule?: string
  config: Record<string, unknown>
}

/** Plugin registry — persisted at ~/.cc-analytics/plugins.json */
export interface PluginRegistry {
  plugins: InstalledPlugin[]
}

/** Runtime interface that every plugin must export as default */
export interface PluginRuntime {
  /** Called once when the plugin is loaded */
  init?: (config: Record<string, unknown>) => Promise<void>
  /** Main execution — called by cron or manual trigger */
  run: (context: PluginContext) => Promise<PluginResult>
  /** Called on shutdown */
  cleanup?: () => Promise<void>
}

export interface PluginContext {
  config: Record<string, unknown>
  dataDir: string
  logFn: (message: string) => void
}

export interface PluginResult {
  success: boolean
  recordsSynced?: number
  message?: string
  errors?: string[]
}
