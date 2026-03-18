import { CronJob } from 'cron'
import { listPlugins } from './registry.js'
import { runPlugin } from './runner.js'

const activeJobs = new Map<string, CronJob>()

/** Start cron jobs for all enabled plugins that have a cron schedule */
export function startAllCronJobs(): void {
  const plugins = listPlugins()

  for (const plugin of plugins) {
    if (!plugin.enabled || !plugin.cronSchedule) continue
    startCronJob(plugin.name, plugin.cronSchedule)
  }
}

/** Start a cron job for a specific plugin */
export function startCronJob(pluginName: string, schedule: string): void {
  // Stop existing job if any
  stopCronJob(pluginName)

  console.log(`[cron] Scheduling "${pluginName}" with: ${schedule}`)

  const job = CronJob.from({
    cronTime: schedule,
    onTick: async () => {
      console.log(`[cron] Running "${pluginName}" at ${new Date().toISOString()}`)
      try {
        const result = await runPlugin(pluginName)
        if (result.success) {
          console.log(`[cron] "${pluginName}" completed: ${result.message ?? 'OK'} (${result.recordsSynced ?? 0} records)`)
        } else {
          console.error(`[cron] "${pluginName}" failed: ${result.message}`)
        }
      } catch (err) {
        console.error(`[cron] "${pluginName}" threw:`, err)
      }
    },
    start: true,
    timeZone: 'Asia/Tokyo',
  })

  activeJobs.set(pluginName, job)
}

/** Stop a specific plugin's cron job */
export function stopCronJob(pluginName: string): void {
  const existing = activeJobs.get(pluginName)
  if (existing) {
    existing.stop()
    activeJobs.delete(pluginName)
    console.log(`[cron] Stopped "${pluginName}"`)
  }
}

/** Stop all cron jobs */
export function stopAllCronJobs(): void {
  for (const [name, job] of activeJobs) {
    job.stop()
    console.log(`[cron] Stopped "${name}"`)
  }
  activeJobs.clear()
}

/** Get status of all active cron jobs */
export function getCronStatus(): Array<{ name: string; running: boolean; schedule: string }> {
  const plugins = listPlugins()
  return plugins
    .filter((p) => p.cronSchedule)
    .map((p) => ({
      name: p.name,
      running: activeJobs.has(p.name) && (activeJobs.get(p.name)?.running ?? false),
      schedule: p.cronSchedule!,
    }))
}
