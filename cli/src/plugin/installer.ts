import { execSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join, basename } from 'node:path'
import { getPluginsDir, addPlugin, removePlugin, findPlugin } from './registry.js'
import type { InstalledPlugin, PluginManifest } from './types.js'

/** Extract repo name from a GitHub URL */
function repoName(url: string): string {
  const cleaned = url.replace(/\.git$/, '').replace(/\/$/, '')
  return basename(cleaned)
}

/** Normalize GitHub URL to HTTPS clone URL */
function normalizeGitUrl(url: string): string {
  // Handle shorthand: owner/repo
  if (/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+$/.test(url)) {
    return `https://github.com/${url}.git`
  }
  // Handle full GitHub URL
  if (url.startsWith('https://github.com/')) {
    return url.endsWith('.git') ? url : `${url}.git`
  }
  // Handle SSH
  if (url.startsWith('git@github.com:')) {
    const path = url.replace('git@github.com:', '').replace('.git', '')
    return `https://github.com/${path}.git`
  }
  return url
}

/** Validate a plugin.json manifest */
function validateManifest(manifest: unknown): manifest is PluginManifest {
  if (!manifest || typeof manifest !== 'object') return false
  const m = manifest as Record<string, unknown>
  return (
    typeof m.name === 'string' &&
    typeof m.version === 'string' &&
    typeof m.description === 'string' &&
    typeof m.main === 'string' &&
    ['data-collector', 'analyzer', 'webhook'].includes(m.type as string)
  )
}

export async function installFromGitHub(url: string): Promise<InstalledPlugin> {
  const gitUrl = normalizeGitUrl(url)
  const name = repoName(url)
  const pluginsDir = getPluginsDir()
  const targetDir = join(pluginsDir, name)

  // Remove existing if present
  if (existsSync(targetDir)) {
    rmSync(targetDir, { recursive: true, force: true })
  }

  // Clone the repo
  console.log(`Cloning ${gitUrl} ...`)
  execSync(`git clone --depth 1 ${gitUrl} ${targetDir}`, {
    stdio: 'pipe',
    timeout: 60_000,
  })

  // Read and validate manifest
  const manifestPath = join(targetDir, 'plugin.json')
  if (!existsSync(manifestPath)) {
    rmSync(targetDir, { recursive: true, force: true })
    throw new Error(`No plugin.json found in ${url}. Not a valid cc-analytics plugin.`)
  }

  const raw = readFileSync(manifestPath, 'utf-8')
  const manifest: unknown = JSON.parse(raw)

  if (!validateManifest(manifest)) {
    rmSync(targetDir, { recursive: true, force: true })
    throw new Error(`Invalid plugin.json in ${url}. Required: name, version, description, main, type.`)
  }

  // Install npm dependencies if package.json exists
  const pkgPath = join(targetDir, 'package.json')
  if (existsSync(pkgPath)) {
    console.log('Installing plugin dependencies...')
    execSync('npm install --production', { cwd: targetDir, stdio: 'pipe', timeout: 120_000 })
  }

  // Build if build script exists
  const pkg = existsSync(pkgPath) ? JSON.parse(readFileSync(pkgPath, 'utf-8')) : {}
  if (pkg.scripts?.build) {
    console.log('Building plugin...')
    execSync('npm run build', { cwd: targetDir, stdio: 'pipe', timeout: 120_000 })
  }

  // Register the plugin
  const plugin: InstalledPlugin = {
    name: manifest.name,
    version: manifest.version,
    githubUrl: gitUrl,
    localPath: targetDir,
    installedAt: new Date().toISOString(),
    enabled: true,
    cronSchedule: manifest.cron,
    config: {},
  }

  addPlugin(plugin)
  return plugin
}

export async function uninstallPlugin(name: string): Promise<void> {
  const plugin = findPlugin(name)
  if (!plugin) {
    throw new Error(`Plugin "${name}" is not installed.`)
  }

  if (existsSync(plugin.localPath)) {
    rmSync(plugin.localPath, { recursive: true, force: true })
  }

  removePlugin(name)
}

export async function updatePlugin(name: string): Promise<InstalledPlugin> {
  const plugin = findPlugin(name)
  if (!plugin) {
    throw new Error(`Plugin "${name}" is not installed.`)
  }
  return installFromGitHub(plugin.githubUrl)
}
