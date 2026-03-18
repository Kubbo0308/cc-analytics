import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { findPlugin, getBaseDir } from './registry.js'
import type { PluginContext, PluginManifest, PluginResult, PluginRuntime } from './types.js'

/** Load and execute a plugin by name */
export async function runPlugin(name: string): Promise<PluginResult> {
  const plugin = findPlugin(name)
  if (!plugin) {
    return { success: false, message: `Plugin "${name}" is not installed.` }
  }

  if (!plugin.enabled) {
    return { success: false, message: `Plugin "${name}" is disabled.` }
  }

  // Load manifest
  const manifestPath = join(plugin.localPath, 'plugin.json')
  if (!existsSync(manifestPath)) {
    return { success: false, message: `plugin.json not found at ${plugin.localPath}` }
  }

  const manifest: PluginManifest = JSON.parse(readFileSync(manifestPath, 'utf-8'))

  // Check required env vars
  if (manifest.requiredEnv) {
    const missing = manifest.requiredEnv.filter((env) => !process.env[env])
    if (missing.length > 0) {
      return {
        success: false,
        message: `Missing required env vars: ${missing.join(', ')}`,
      }
    }
  }

  // Resolve entry point
  const entryPoint = join(plugin.localPath, manifest.main)
  if (!existsSync(entryPoint)) {
    return { success: false, message: `Entry point not found: ${entryPoint}` }
  }

  // Dynamic import
  const moduleUrl = pathToFileURL(entryPoint).href
  const mod = await import(moduleUrl)
  const runtime: PluginRuntime = mod.default ?? mod

  if (typeof runtime.run !== 'function') {
    return { success: false, message: `Plugin "${name}" does not export a run() function.` }
  }

  // Build context
  const dataDir = join(getBaseDir(), 'data', name)
  const context: PluginContext = {
    config: { ...getDefaultConfig(manifest), ...plugin.config },
    dataDir,
    logFn: (msg: string) => console.log(`[${name}] ${msg}`),
  }

  // Init if available
  if (runtime.init) {
    await runtime.init(context.config)
  }

  // Run
  const result = await runtime.run(context)

  // Cleanup if available
  if (runtime.cleanup) {
    await runtime.cleanup()
  }

  return result
}

function getDefaultConfig(manifest: PluginManifest): Record<string, unknown> {
  if (!manifest.config) return {}
  const defaults: Record<string, unknown> = {}
  for (const [key, field] of Object.entries(manifest.config)) {
    if (field.default !== undefined) {
      defaults[key] = field.default
    }
  }
  return defaults
}
