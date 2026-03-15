import * as crypto from "crypto";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { BigQuery } from "@google-cloud/bigquery";
import { scanSessions } from "../../src/lib/parser/session-scanner";
import { parseSession } from "../../src/lib/parser/transcript-parser";
import { transformSession, BigQuerySessionRow } from "./transform";

export interface SyncOptions {
  fullResync: boolean;
  dryRun: boolean;
}

export interface SyncResult {
  total: number;
  synced: number;
  skipped: number;
  errors: number;
}

function createBigQueryClient(): BigQuery {
  const projectId = process.env.GCP_PROJECT_ID;
  if (!projectId) {
    throw new Error(
      "GCP_PROJECT_ID environment variable is required. " +
        "Copy sync/.env.example to sync/.env and set your project ID."
    );
  }
  return new BigQuery({ projectId });
}

function getDatasetName(): string {
  return process.env.BQ_DATASET ?? "cc_analytics";
}

/**
 * Query BigQuery for existing session IDs and their synced_at timestamps.
 * Returns a Map of session_id -> synced_at Date.
 */
async function fetchExistingSessions(
  bq: BigQuery,
  dataset: string
): Promise<Map<string, Date>> {
  const query = `
    SELECT session_id, synced_at
    FROM \`${dataset}.sessions\`
  `;

  const [rows] = await bq.query({ query });
  const result = new Map<string, Date>();

  for (const row of rows as Array<{ session_id: string; synced_at: { value: string } | string }>) {
    const sessionId = row.session_id;
    const rawSyncedAt = row.synced_at;
    // BigQuery TIMESTAMP comes back as an object with .value or as a string
    const syncedAtStr =
      typeof rawSyncedAt === "object" && rawSyncedAt !== null
        ? rawSyncedAt.value
        : rawSyncedAt;
    const syncedAt = new Date(syncedAtStr);
    if (!isNaN(syncedAt.getTime())) {
      result.set(sessionId, syncedAt);
    }
  }

  return result;
}

/**
 * Write rows as NDJSON to a temp file, upload via BigQuery load job,
 * then clean up the temp file.
 */
async function loadRowsToBigQuery(
  bq: BigQuery,
  dataset: string,
  rows: BigQuerySessionRow[]
): Promise<void> {
  const tempFile = path.join(os.tmpdir(), `cc-analytics-sync-${crypto.randomUUID()}.ndjson`);

  try {
    const ndjson = rows.map((row) => JSON.stringify(row)).join("\n") + "\n";
    await fs.promises.writeFile(tempFile, ndjson, "utf-8");

    const table = bq.dataset(dataset).table("sessions");
    const [job] = await table.load(tempFile, {
      sourceFormat: "NEWLINE_DELIMITED_JSON",
      writeDisposition: "WRITE_APPEND",
      autodetect: false,
    });

    const errors = job.status?.errors;
    if (errors && errors.length > 0) {
      throw new Error(
        `BigQuery load job failed: ${errors.map((e) => e.message).join(", ")}`
      );
    }
  } finally {
    await fs.promises.unlink(tempFile).catch(() => {
      // Best-effort cleanup — ignore if file already gone
    });
  }
}

export async function runSync(options: SyncOptions): Promise<SyncResult> {
  const result: SyncResult = { total: 0, skipped: 0, synced: 0, errors: 0 };
  const userName = process.env.CC_USER_NAME || os.userInfo().username;

  console.log("Scanning local sessions...");
  const manifests = await scanSessions();
  result.total = manifests.length;
  console.log(`Found ${manifests.length} local sessions.`);

  if (manifests.length === 0) {
    return result;
  }

  const bq = options.dryRun ? null : createBigQueryClient();
  const dataset = getDatasetName();
  let existingSessions = new Map<string, Date>();

  if (!options.fullResync && !options.dryRun) {
    console.log("Querying BigQuery for existing sessions...");
    existingSessions = await fetchExistingSessions(bq!, dataset);
    console.log(`Found ${existingSessions.size} already-synced sessions in BigQuery.`);
  } else if (options.fullResync) {
    console.log("Full resync requested — all sessions will be re-uploaded.");
  }

  // Determine which sessions need syncing
  const toSync = manifests.filter((manifest) => {
    if (options.fullResync) return true;
    const syncedAt = existingSessions.get(manifest.sessionId);
    if (!syncedAt) return true;
    // Re-sync if the file has been modified after the last sync
    return manifest.lastModified > syncedAt;
  });

  console.log(`Sessions to sync: ${toSync.length} (skipping ${manifests.length - toSync.length}).`);
  result.skipped = manifests.length - toSync.length;

  if (toSync.length === 0) {
    console.log("Nothing to sync.");
    return result;
  }

  if (options.dryRun) {
    console.log("\nDry run — sessions that would be synced:");
    for (const manifest of toSync) {
      console.log(
        `  ${manifest.sessionId}  ${manifest.projectName}  (${manifest.lastModified.toISOString()})`
      );
    }
    result.synced = toSync.length;
    return result;
  }

  // Parse sessions, transform, and batch-upload
  console.log("Parsing sessions...");
  const syncedAt = new Date().toISOString();
  const rows: BigQuerySessionRow[] = [];

  for (const manifest of toSync) {
    try {
      const session = await parseSession(manifest);
      if (!session) {
        console.warn(`  Skipping ${manifest.sessionId}: parse returned null`);
        result.errors += 1;
        continue;
      }
      rows.push(transformSession(session, syncedAt, userName));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`  Error parsing ${manifest.sessionId}: ${message}`);
      result.errors += 1;
    }
  }

  if (rows.length === 0) {
    console.log("No rows to upload after parsing.");
    return result;
  }

  console.log(`Uploading ${rows.length} rows to BigQuery...`);
  await loadRowsToBigQuery(bq!, dataset, rows);
  result.synced = rows.length;
  console.log(`Uploaded ${rows.length} rows successfully.`);

  return result;
}
