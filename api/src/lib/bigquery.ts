import { BigQuery } from '@google-cloud/bigquery'

// ── Singleton BigQuery client ──────────────────────────────────────────────

let client: BigQuery | null = null

export function getBigQueryClient(): BigQuery {
  if (client === null) {
    const projectId = process.env.GCP_PROJECT_ID
    if (!projectId) {
      throw new Error('GCP_PROJECT_ID environment variable is required')
    }
    client = new BigQuery({ projectId })
  }
  return client
}

function getDataset(): string {
  return process.env.BQ_DATASET ?? 'cc_analytics'
}

export const DATASET = getDataset()
export const TABLE = `${DATASET}.sessions`

// ── Typed query helper ─────────────────────────────────────────────────────

export async function runQuery<T>(
  query: string,
  params: Record<string, unknown>,
): Promise<T[]> {
  const bq = getBigQueryClient()
  const [rows] = await bq.query({ query, params })
  return rows as T[]
}
