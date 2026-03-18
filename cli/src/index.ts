#!/usr/bin/env node
import { Command } from 'commander'
import { installFromGitHub, uninstallPlugin, updatePlugin } from './plugin/installer.js'
import { listPlugins, loadRegistry, saveRegistry } from './plugin/registry.js'
import { runPlugin } from './plugin/runner.js'
import { startAllCronJobs, getCronStatus, stopAllCronJobs } from './plugin/cron-manager.js'
import { syncTranscripts } from './transcript/sync.js'
import { discoverAllTranscripts, discoverProjectDirs } from './transcript/parser.js'
import { runInteractiveSetup, preflight, loadConfig, applyConfigToEnv, runSetup } from './setup.js'

// ── Apply saved config to env on every invocation ───────────────────────────

applyConfigToEnv(loadConfig())

const program = new Command()
  .name('cc-analytics')
  .description('Claude Code Analytics CLI — plugin marketplace & transcript sync')
  .version('0.1.0')

// ── Setup Command ───────────────────────────────────────────────────────────

program
  .command('setup')
  .description('Interactive setup: configure GCP credentials and create BigQuery dataset/table')
  .option('--project-id <id>', 'GCP project ID (skip prompt)')
  .option('--dataset <name>', 'BigQuery dataset name (skip prompt)')
  .option('--user <name>', 'User name (skip prompt)')
  .option('--key <path>', 'Service account key path (skip prompt)')
  .option('--non-interactive', 'Run without prompts (requires --project-id)')
  .action(async (opts: Record<string, string | boolean | undefined>) => {
    if (opts['non-interactive']) {
      const projectId = (opts['project-id'] as string) || process.env.GCP_PROJECT_ID
      if (!projectId) {
        console.error('❌ --project-id is required in non-interactive mode.')
        process.exit(1)
      }
      const result = await runSetup({
        gcpProjectId: projectId,
        bqDataset: (opts.dataset as string) || 'cc_analytics',
        userName: (opts.user as string) || process.env.CC_USER_NAME || process.env.USER || '',
        serviceAccountKeyPath: (opts.key as string) || '',
      })
      for (const step of result.steps) {
        const icon = step.status === 'ok' ? '✅' : step.status === 'created' ? '🆕' : '❌'
        console.log(`  ${icon} ${step.name}: ${step.message}`)
      }
      if (!result.success) process.exit(1)
    } else {
      const result = await runInteractiveSetup()
      if (!result.success) process.exit(1)
    }
  })

// ── Preflight check helper ──────────────────────────────────────────────────

async function ensureSetup(): Promise<void> {
  const check = await preflight()
  if (!check.ok) {
    console.error(`\n❌ ${check.message}`)
    console.error('   Run "cc-analytics setup" to configure.\n')
    process.exit(1)
  }
}

// ── Plugin Marketplace Commands ──────────────────────────────────────────────

const marketplace = program
  .command('plugin')
  .description('Plugin marketplace management')

marketplace
  .command('add <github-url>')
  .description('Install a plugin from a GitHub repository (e.g. owner/repo or full URL)')
  .option('--skip-setup', 'Skip post-install setup check')
  .action(async (url: string, opts: { skipSetup?: boolean }) => {
    try {
      const plugin = await installFromGitHub(url)
      console.log(`\n✅ Plugin "${plugin.name}" v${plugin.version} installed!`)
      console.log(`   Path: ${plugin.localPath}`)
      if (plugin.cronSchedule) {
        console.log(`   Cron: ${plugin.cronSchedule}`)
      }

      // Post-install: check if setup is needed
      if (!opts.skipSetup) {
        console.log('\n📋 Verifying environment...\n')
        const check = await preflight()
        if (!check.ok) {
          console.log(`⚠️  ${check.message}`)
          console.log('\nRunning interactive setup to configure BigQuery access...\n')
          const result = await runInteractiveSetup()
          if (!result.success) {
            console.log('\n⚠️  Setup incomplete. The plugin is installed but cannot sync data yet.')
            console.log('   Re-run "cc-analytics setup" when ready.\n')
            return
          }
        } else {
          console.log('  ✅ BigQuery access verified.')
        }
      }

      console.log('\nNext steps:')
      if (plugin.cronSchedule) {
        console.log('  • Start auto-sync:   cc-analytics cron start')
      }
      console.log('  • Run manually:      cc-analytics plugin run ' + plugin.name)
      console.log('  • Check sync status: cc-analytics sync status')
    } catch (err) {
      console.error(`❌ Failed to install plugin:`, err instanceof Error ? err.message : err)
      process.exit(1)
    }
  })

marketplace
  .command('remove <name>')
  .description('Uninstall a plugin')
  .action(async (name: string) => {
    try {
      await uninstallPlugin(name)
      console.log(`✅ Plugin "${name}" removed.`)
    } catch (err) {
      console.error(`❌`, err instanceof Error ? err.message : err)
      process.exit(1)
    }
  })

marketplace
  .command('update <name>')
  .description('Update a plugin from its GitHub source')
  .action(async (name: string) => {
    try {
      const plugin = await updatePlugin(name)
      console.log(`✅ Plugin "${plugin.name}" updated to v${plugin.version}.`)
    } catch (err) {
      console.error(`❌`, err instanceof Error ? err.message : err)
      process.exit(1)
    }
  })

marketplace
  .command('list')
  .description('List installed plugins')
  .action(() => {
    const plugins = listPlugins()
    if (plugins.length === 0) {
      console.log('No plugins installed. Run "cc-analytics plugin add <github-url>" to get started.')
      return
    }
    console.log('\nInstalled Plugins:\n')
    for (const p of plugins) {
      const status = p.enabled ? '🟢' : '🔴'
      const cron = p.cronSchedule ? ` (cron: ${p.cronSchedule})` : ''
      console.log(`  ${status} ${p.name} v${p.version}${cron}`)
      console.log(`     ${p.githubUrl}`)
    }
    console.log()
  })

marketplace
  .command('run <name>')
  .description('Manually run a plugin')
  .action(async (name: string) => {
    await ensureSetup()
    try {
      console.log(`Running plugin "${name}"...`)
      const result = await runPlugin(name)
      if (result.success) {
        console.log(`✅ ${result.message ?? 'Success'}`)
        if (result.recordsSynced) {
          console.log(`   Records synced: ${result.recordsSynced}`)
        }
      } else {
        console.error(`❌ ${result.message}`)
        if (result.errors?.length) {
          result.errors.forEach((e) => console.error(`   - ${e}`))
        }
      }
    } catch (err) {
      console.error(`❌ Unexpected error:`, err instanceof Error ? err.message : err)
      process.exit(1)
    }
  })

marketplace
  .command('enable <name>')
  .description('Enable a plugin')
  .action((name: string) => {
    const registry = loadRegistry()
    const plugin = registry.plugins.find((p) => p.name === name)
    if (!plugin) {
      console.error(`❌ Plugin "${name}" not found.`)
      process.exit(1)
    }
    plugin.enabled = true
    saveRegistry(registry)
    console.log(`✅ Plugin "${name}" enabled.`)
  })

marketplace
  .command('disable <name>')
  .description('Disable a plugin')
  .action((name: string) => {
    const registry = loadRegistry()
    const plugin = registry.plugins.find((p) => p.name === name)
    if (!plugin) {
      console.error(`❌ Plugin "${name}" not found.`)
      process.exit(1)
    }
    plugin.enabled = false
    saveRegistry(registry)
    console.log(`✅ Plugin "${name}" disabled.`)
  })

// ── Transcript Sync Commands ─────────────────────────────────────────────────

const sync = program
  .command('sync')
  .description('Sync Claude Code transcripts to BigQuery')

sync
  .command('run')
  .description('Run transcript sync now')
  .option('--project-id <id>', 'GCP project ID')
  .option('--dataset <name>', 'BigQuery dataset name', 'cc_analytics')
  .option('--user <name>', 'User name for the sessions')
  .option('--filter <pattern>', 'Only sync projects matching this pattern')
  .option('--dry-run', 'Preview what would be synced without writing')
  .option('--force', 'Re-sync all files, ignoring previous sync state')
  .action(async (opts: Record<string, string | boolean | undefined>) => {
    if (!opts['dry-run']) {
      await ensureSetup()
    }
    try {
      const result = await syncTranscripts({
        projectId: opts['project-id'] as string | undefined,
        dataset: opts.dataset as string | undefined,
        userName: opts.user as string | undefined,
        projectFilter: opts.filter as string | undefined,
        dryRun: opts['dry-run'] === true,
        force: opts.force === true,
      })

      console.log('\n📊 Sync Summary:')
      console.log(`   Total transcript files: ${result.totalFiles}`)
      console.log(`   New/changed files:      ${result.newFiles}`)
      console.log(`   Successfully parsed:    ${result.parsed}`)
      console.log(`   Synced to BigQuery:     ${result.synced}`)
      if (result.errors.length > 0) {
        console.log(`   Errors: ${result.errors.length}`)
        result.errors.slice(0, 5).forEach((e) => console.log(`     - ${e}`))
      }
    } catch (err) {
      console.error('❌ Sync failed:', err instanceof Error ? err.message : err)
      process.exit(1)
    }
  })

sync
  .command('status')
  .description('Show discovered transcripts and sync status')
  .action(() => {
    const dirs = discoverProjectDirs()
    console.log(`\n📂 Found ${dirs.length} Claude Code project directories`)

    const transcripts = discoverAllTranscripts()
    console.log(`📝 Found ${transcripts.length} transcript files\n`)

    if (transcripts.length > 0) {
      console.log('Recent transcripts:')
      for (const t of transcripts.slice(0, 10)) {
        console.log(`  ${t}`)
      }
      if (transcripts.length > 10) {
        console.log(`  ... and ${transcripts.length - 10} more`)
      }
    }

    // Show config status
    const config = loadConfig()
    console.log('\n📋 Config:')
    console.log(`   Project:  ${config.gcpProjectId || '(not set)'}`)
    console.log(`   Dataset:  ${config.bqDataset || '(not set)'}`)
    console.log(`   User:     ${config.userName || '(not set)'}`)
    console.log(`   SA Key:   ${config.serviceAccountKeyPath || '(using ADC)'}`)
  })

// ── Cron Management ──────────────────────────────────────────────────────────

const cron = program
  .command('cron')
  .description('Manage scheduled plugin execution')

cron
  .command('start')
  .description('Start all cron-scheduled plugins (runs in foreground)')
  .action(async () => {
    await ensureSetup()

    const plugins = listPlugins().filter((p) => p.enabled && p.cronSchedule)
    if (plugins.length === 0) {
      console.log('No plugins with cron schedules found.')
      console.log('Install a plugin with a cron schedule first.')
      return
    }

    console.log(`\n🕐 Starting cron scheduler for ${plugins.length} plugin(s)...\n`)
    startAllCronJobs()

    const status = getCronStatus()
    for (const s of status) {
      console.log(`  ${s.running ? '🟢' : '🔴'} ${s.name} — ${s.schedule}`)
    }

    console.log('\nPress Ctrl+C to stop.\n')

    process.on('SIGINT', () => {
      console.log('\nStopping cron jobs...')
      stopAllCronJobs()
      process.exit(0)
    })

    // Keep process alive
    setInterval(() => {}, 60_000)
  })

cron
  .command('status')
  .description('Show cron job status')
  .action(() => {
    const plugins = listPlugins().filter((p) => p.cronSchedule)
    if (plugins.length === 0) {
      console.log('No plugins with cron schedules.')
      return
    }
    console.log('\nCron Schedules:\n')
    for (const p of plugins) {
      const status = p.enabled ? '🟢 enabled' : '🔴 disabled'
      console.log(`  ${p.name}: ${p.cronSchedule} (${status})`)
    }
  })

// ── Parse ────────────────────────────────────────────────────────────────────

program.parse()
