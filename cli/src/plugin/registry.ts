import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import type { InstalledPlugin, PluginRegistry } from './types.js'

const CC_ANALYTICS_DIR = join(homedir(), '.cc-analytics')
const REGISTRY_PATH = join(CC_ANALYTICS_DIR, 'plugins.json')
const PLUGINS_DIR = join(CC_ANALYTICS_DIR, 'plugins')

export function getBaseDir(): string {
  return CC_ANALYTICS_DIR
}

export function getPluginsDir(): string {
  return PLUGINS_DIR
}

function ensureDirs(): void {
  mkdirSync(CC_ANALYTICS_DIR, { recursive: true })
  mkdirSync(PLUGINS_DIR, { recursive: true })
}

export function loadRegistry(): PluginRegistry {
  ensureDirs()
  if (!existsSync(REGISTRY_PATH)) {
    return { plugins: [] }
  }
  const raw = readFileSync(REGISTRY_PATH, 'utf-8')
  return JSON.parse(raw) as PluginRegistry
}

export function saveRegistry(registry: PluginRegistry): void {
  ensureDirs()
  writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2), 'utf-8')
}

export function findPlugin(name: string): InstalledPlugin | undefined {
  const registry = loadRegistry()
  return registry.plugins.find((p) => p.name === name)
}

export function addPlugin(plugin: InstalledPlugin): void {
  const registry = loadRegistry()
  const existing = registry.plugins.findIndex((p) => p.name === plugin.name)
  if (existing >= 0) {
    registry.plugins[existing] = plugin
  } else {
    registry.plugins.push(plugin)
  }
  saveRegistry(registry)
}

export function removePlugin(name: string): boolean {
  const registry = loadRegistry()
  const before = registry.plugins.length
  registry.plugins = registry.plugins.filter((p) => p.name !== name)
  if (registry.plugins.length < before) {
    saveRegistry(registry)
    return true
  }
  return false
}

export function listPlugins(): InstalledPlugin[] {
  return loadRegistry().plugins
}
