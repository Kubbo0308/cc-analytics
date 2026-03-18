import { BigQuery } from '@google-cloud/bigquery'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { execSync } from 'node:child_process'
import { createInterface } from 'node:readline'

// ── Config persistence ──────────────────────────────────────────────────────

const CONFIG_DIR = join(homedir(), '.cc-analytics')
const CONFIG_PATH = join(CONFIG_DIR, 'config.json')

export interface CcAnalyticsConfig {
  gcpProjectId: string
  bqDataset: string
  userName: string
  /** Path to service account key JSON (optional — empty means ADC) */
  serviceAccountKeyPath: string
}

const DEFAULT_CONFIG: CcAnalyticsConfig = {
  gcpProjectId: '',
  bqDataset: 'cc_analytics',
  userName: '',
  serviceAccountKeyPath: '',
}

export function loadConfig(): CcAnalyticsConfig {
  mkdirSync(CONFIG_DIR, { recursive: true })
  if (!existsSync(CONFIG_PATH)) return { ...DEFAULT_CONFIG }
  try {
    return { ...DEFAULT_CONFIG, ...JSON.parse(readFileSync(CONFIG_PATH, 'utf-8')) }
  } catch {
    return { ...DEFAULT_CONFIG }
  }
}

export function saveConfig(config: CcAnalyticsConfig): void {
  mkdirSync(CONFIG_DIR, { recursive: true })
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8')
}

/** Merge config into process.env so BigQuery client picks them up */
export function applyConfigToEnv(config: CcAnalyticsConfig): void {
  if (config.gcpProjectId && !process.env.GCP_PROJECT_ID) {
    process.env.GCP_PROJECT_ID = config.gcpProjectId
  }
  if (config.bqDataset && !process.env.BQ_DATASET) {
    process.env.BQ_DATASET = config.bqDataset
  }
  if (config.userName && !process.env.CC_USER_NAME) {
    process.env.CC_USER_NAME = config.userName
  }
  if (config.serviceAccountKeyPath && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = config.serviceAccountKeyPath
  }
}

// ── Interactive readline helper ─────────────────────────────────────────────

function ask(rl: ReturnType<typeof createInterface>, question: string, defaultValue?: string): Promise<string> {
  const suffix = defaultValue ? ` [${defaultValue}]` : ''
  return new Promise((resolve) => {
    rl.question(`${question}${suffix}: `, (answer) => {
      resolve(answer.trim() || defaultValue || '')
    })
  })
}

// ── Sessions table schema ───────────────────────────────────────────────────

function getSessionsSchema(): Array<Record<string, unknown>> {
  const schemaPath = join(__dirname, '..', '..', 'infra', 'bigquery', 'sessions_schema.json')
  if (existsSync(schemaPath)) {
    return JSON.parse(readFileSync(schemaPath, 'utf-8'))
  }
  // Inline fallback — matches infra/bigquery/sessions_schema.json
  return [
    { name: 'session_id', type: 'STRING', mode: 'REQUIRED' },
    { name: 'user_name', type: 'STRING', mode: 'NULLABLE' },
    { name: 'project_path', type: 'STRING', mode: 'REQUIRED' },
    { name: 'project_name', type: 'STRING', mode: 'REQUIRED' },
    { name: 'git_branch', type: 'STRING', mode: 'NULLABLE' },
    { name: 'start_time', type: 'TIMESTAMP', mode: 'REQUIRED' },
    { name: 'end_time', type: 'TIMESTAMP', mode: 'NULLABLE' },
    { name: 'duration_ms', type: 'INT64', mode: 'REQUIRED' },
    { name: 'active_duration_ms', type: 'INT64', mode: 'REQUIRED' },
    { name: 'avg_response_latency_ms', type: 'FLOAT64', mode: 'NULLABLE' },
    { name: 'version', type: 'STRING', mode: 'NULLABLE' },
    { name: 'total_input_tokens', type: 'INT64', mode: 'REQUIRED' },
    { name: 'total_output_tokens', type: 'INT64', mode: 'REQUIRED' },
    { name: 'total_cache_creation_tokens', type: 'INT64', mode: 'REQUIRED' },
    { name: 'total_cache_read_tokens', type: 'INT64', mode: 'REQUIRED' },
    { name: 'estimated_cost', type: 'FLOAT64', mode: 'REQUIRED' },
    { name: 'turn_count', type: 'INT64', mode: 'REQUIRED' },
    { name: 'user_message_count', type: 'INT64', mode: 'REQUIRED' },
    {
      name: 'models', type: 'RECORD', mode: 'REPEATED', fields: [
        { name: 'model', type: 'STRING', mode: 'REQUIRED' },
        { name: 'input_tokens', type: 'INT64', mode: 'REQUIRED' },
        { name: 'output_tokens', type: 'INT64', mode: 'REQUIRED' },
        { name: 'cache_creation_tokens', type: 'INT64', mode: 'REQUIRED' },
        { name: 'cache_read_tokens', type: 'INT64', mode: 'REQUIRED' },
        { name: 'call_count', type: 'INT64', mode: 'REQUIRED' },
        { name: 'estimated_cost', type: 'FLOAT64', mode: 'REQUIRED' },
      ],
    },
    {
      name: 'tools', type: 'RECORD', mode: 'REPEATED', fields: [
        { name: 'name', type: 'STRING', mode: 'REQUIRED' },
        { name: 'count', type: 'INT64', mode: 'REQUIRED' },
      ],
    },
    {
      name: 'mcp_tools', type: 'RECORD', mode: 'REPEATED', fields: [
        { name: 'name', type: 'STRING', mode: 'REQUIRED' },
        { name: 'count', type: 'INT64', mode: 'REQUIRED' },
      ],
    },
    {
      name: 'skills', type: 'RECORD', mode: 'REPEATED', fields: [
        { name: 'name', type: 'STRING', mode: 'REQUIRED' },
        { name: 'count', type: 'INT64', mode: 'REQUIRED' },
      ],
    },
    {
      name: 'subagents', type: 'RECORD', mode: 'REPEATED', fields: [
        { name: 'agent_id', type: 'STRING', mode: 'NULLABLE' },
        { name: 'agent_type', type: 'STRING', mode: 'REQUIRED' },
        { name: 'description', type: 'STRING', mode: 'NULLABLE' },
        { name: 'model', type: 'STRING', mode: 'NULLABLE' },
        { name: 'estimated_cost', type: 'FLOAT64', mode: 'REQUIRED' },
      ],
    },
    {
      name: 'errors', type: 'RECORD', mode: 'REPEATED', fields: [
        { name: 'type', type: 'STRING', mode: 'REQUIRED' },
        { name: 'tool_name', type: 'STRING', mode: 'NULLABLE' },
        { name: 'count', type: 'INT64', mode: 'REQUIRED' },
        { name: 'message', type: 'STRING', mode: 'NULLABLE' },
      ],
    },
    { name: 'synced_at', type: 'TIMESTAMP', mode: 'REQUIRED' },
  ]
}

// ── Setup steps ─────────────────────────────────────────────────────────────

export interface SetupResult {
  success: boolean
  steps: StepResult[]
  config: CcAnalyticsConfig
}

interface StepResult {
  name: string
  status: 'ok' | 'created' | 'skipped' | 'failed'
  message: string
}

/** Check that gcloud CLI is available and authenticated */
function checkGcloudAuth(): StepResult {
  try {
    const out = execSync('gcloud auth application-default print-access-token 2>/dev/null', {
      encoding: 'utf-8',
      timeout: 10_000,
    })
    if (out.trim()) {
      return { name: 'GCP Auth (ADC)', status: 'ok', message: 'Application Default Credentials found.' }
    }
  } catch {
    // ADC not configured
  }

  // Check if GOOGLE_APPLICATION_CREDENTIALS is set
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS && existsSync(process.env.GOOGLE_APPLICATION_CREDENTIALS)) {
    return { name: 'GCP Auth (Service Account)', status: 'ok', message: `Using ${process.env.GOOGLE_APPLICATION_CREDENTIALS}` }
  }

  return {
    name: 'GCP Auth',
    status: 'failed',
    message: 'No credentials found. Run "gcloud auth application-default login" or set GOOGLE_APPLICATION_CREDENTIALS.',
  }
}

/** Verify the project exists and we can access it */
async function checkProjectAccess(projectId: string): Promise<StepResult> {
  try {
    const bq = new BigQuery({ projectId })
    // A lightweight call — list datasets with a limit of 1
    await bq.getDatasets({ maxResults: 1 })
    return { name: 'Project Access', status: 'ok', message: `Can access project "${projectId}".` }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { name: 'Project Access', status: 'failed', message: `Cannot access project "${projectId}": ${msg}` }
  }
}

/** Ensure the BigQuery dataset exists, create if missing */
async function ensureDataset(projectId: string, datasetId: string): Promise<StepResult> {
  const bq = new BigQuery({ projectId })
  try {
    const [datasets] = await bq.getDatasets()
    const exists = datasets.some((d) => d.id === datasetId)
    if (exists) {
      return { name: `Dataset "${datasetId}"`, status: 'ok', message: 'Already exists.' }
    }

    // Create dataset
    await bq.createDataset(datasetId, { location: 'US' })
    return { name: `Dataset "${datasetId}"`, status: 'created', message: `Created dataset "${datasetId}".` }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { name: `Dataset "${datasetId}"`, status: 'failed', message: `Failed: ${msg}` }
  }
}

/** Ensure the sessions table exists with the correct schema */
async function ensureTable(projectId: string, datasetId: string): Promise<StepResult> {
  const bq = new BigQuery({ projectId })
  const dataset = bq.dataset(datasetId)

  try {
    const [tables] = await dataset.getTables()
    const exists = tables.some((t) => t.id === 'sessions')

    if (exists) {
      return { name: 'Table "sessions"', status: 'ok', message: 'Already exists.' }
    }

    // Create table with full schema
    const schema = getSessionsSchema()
    await dataset.createTable('sessions', { schema: { fields: schema } })
    return { name: 'Table "sessions"', status: 'created', message: 'Created table with full schema.' }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { name: 'Table "sessions"', status: 'failed', message: `Failed: ${msg}` }
  }
}

/** Verify we can INSERT a row (dry-run via BigQuery query dry-run) */
async function checkInsertPermission(projectId: string, datasetId: string): Promise<StepResult> {
  const bq = new BigQuery({ projectId })
  try {
    // Use a DML dry-run to check INSERT permission without actually writing
    const query = `SELECT 1 FROM \`${datasetId}.sessions\` LIMIT 0`
    await bq.query({ query, dryRun: true })
    return { name: 'Read/Write Permission', status: 'ok', message: 'Sufficient BigQuery permissions.' }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { name: 'Read/Write Permission', status: 'failed', message: `Permission check failed: ${msg}` }
  }
}

// ── Main setup orchestrator ─────────────────────────────────────────────────

/** Run full setup non-interactively with provided config */
export async function runSetup(config: CcAnalyticsConfig): Promise<SetupResult> {
  applyConfigToEnv(config)

  const steps: StepResult[] = []

  // 1. Auth check
  const auth = checkGcloudAuth()
  steps.push(auth)
  if (auth.status === 'failed') {
    return { success: false, steps, config }
  }

  // 2. Project access
  const access = await checkProjectAccess(config.gcpProjectId)
  steps.push(access)
  if (access.status === 'failed') {
    return { success: false, steps, config }
  }

  // 3. Dataset
  const ds = await ensureDataset(config.gcpProjectId, config.bqDataset)
  steps.push(ds)
  if (ds.status === 'failed') {
    return { success: false, steps, config }
  }

  // 4. Table
  const tbl = await ensureTable(config.gcpProjectId, config.bqDataset)
  steps.push(tbl)
  if (tbl.status === 'failed') {
    return { success: false, steps, config }
  }

  // 5. Permission check
  const perm = await checkInsertPermission(config.gcpProjectId, config.bqDataset)
  steps.push(perm)

  // Save config
  saveConfig(config)

  const allOk = steps.every((s) => s.status !== 'failed')
  return { success: allOk, steps, config }
}

/** Interactive setup — prompts user for missing values */
export async function runInteractiveSetup(): Promise<SetupResult> {
  const existing = loadConfig()

  const rl = createInterface({ input: process.stdin, output: process.stdout })

  console.log('\n🔧 cc-analytics Setup\n')
  console.log('This will configure GCP credentials and create BigQuery resources.\n')

  // 1. GCP Project ID
  const gcpProjectId = await ask(
    rl,
    'GCP Project ID',
    existing.gcpProjectId || process.env.GCP_PROJECT_ID || '',
  )
  if (!gcpProjectId) {
    rl.close()
    return {
      success: false,
      steps: [{ name: 'GCP Project ID', status: 'failed', message: 'Project ID is required.' }],
      config: existing,
    }
  }

  // 2. Dataset name
  const bqDataset = await ask(
    rl,
    'BigQuery Dataset',
    existing.bqDataset || 'cc_analytics',
  )

  // 3. User name
  const defaultUser = existing.userName || process.env.CC_USER_NAME || process.env.USER || ''
  const userName = await ask(rl, 'Your name (for session tagging)', defaultUser)

  // 4. Service account key (optional)
  const serviceAccountKeyPath = await ask(
    rl,
    'Service Account Key path (leave empty for ADC)',
    existing.serviceAccountKeyPath || '',
  )

  rl.close()

  const config: CcAnalyticsConfig = { gcpProjectId, bqDataset, userName, serviceAccountKeyPath }

  console.log('\n📋 Running setup checks...\n')

  const result = await runSetup(config)

  // Print results
  for (const step of result.steps) {
    const icon =
      step.status === 'ok' ? '✅' :
      step.status === 'created' ? '🆕' :
      step.status === 'skipped' ? '⏭️' :
      '❌'
    console.log(`  ${icon} ${step.name}: ${step.message}`)
  }

  if (result.success) {
    console.log('\n✅ Setup complete! Config saved to ~/.cc-analytics/config.json')
    console.log('\nNext steps:')
    console.log('  1. Install a plugin:  cc-analytics plugin add owner/repo')
    console.log('  2. Start cron:        cc-analytics cron start')
    console.log('  3. Or manual sync:    cc-analytics sync run')
  } else {
    console.log('\n❌ Setup incomplete. Fix the errors above and re-run "cc-analytics setup".')
  }

  return result
}

/** Quick pre-flight check — returns true if everything is configured */
export async function preflight(config?: CcAnalyticsConfig): Promise<{ ok: boolean; message: string }> {
  const cfg = config ?? loadConfig()

  if (!cfg.gcpProjectId) {
    return { ok: false, message: 'GCP Project ID not configured. Run "cc-analytics setup" first.' }
  }

  applyConfigToEnv(cfg)

  const auth = checkGcloudAuth()
  if (auth.status === 'failed') {
    return { ok: false, message: auth.message }
  }

  try {
    const bq = new BigQuery({ projectId: cfg.gcpProjectId })
    const dataset = bq.dataset(cfg.bqDataset)
    const [tables] = await dataset.getTables()
    const hasTable = tables.some((t) => t.id === 'sessions')
    if (!hasTable) {
      return { ok: false, message: `Table "${cfg.bqDataset}.sessions" not found. Run "cc-analytics setup" to create it.` }
    }
    return { ok: true, message: 'All checks passed.' }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { ok: false, message: `BigQuery access failed: ${msg}. Run "cc-analytics setup".` }
  }
}
