import * as path from "path";
import * as fs from "fs";
import { runSync, SyncOptions } from "./sync";

function loadDotEnv(): void {
  const envPath = path.join(__dirname, "..", ".env");
  let raw: string;
  try {
    raw = fs.readFileSync(envPath, "utf-8");
  } catch {
    // No .env file is fine — rely on shell environment
    return;
  }

  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();

    // Only set if not already defined in the environment
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function printUsage(): void {
  console.log(
    [
      "Usage: npx tsx src/cli.ts [command] [options]",
      "",
      "Commands:",
      "  sync            Sync new/updated sessions to BigQuery (default)",
      "",
      "Options:",
      "  --full          Force full resync of all sessions",
      "  --dry-run       Show what would be synced without writing to BigQuery",
      "  --help, -h      Show this help message",
      "",
      "Environment variables (set in sync/.env or shell):",
      "  GCP_PROJECT_ID  Google Cloud project ID (required)",
      "  BQ_DATASET      BigQuery dataset name (default: cc_analytics)",
      "",
      "Authentication:",
      "  Run `gcloud auth application-default login` before syncing.",
    ].join("\n")
  );
}

function parseArgs(argv: string[]): { command: string; options: SyncOptions } | null {
  // argv = process.argv, so slice(2) to skip node + script path
  const args = argv.slice(2);

  if (args.includes("--help") || args.includes("-h")) {
    printUsage();
    return null;
  }

  // Extract flags
  const fullResync = args.includes("--full");
  const dryRun = args.includes("--dry-run");

  // Remaining positional arg (after removing flags) is the command
  const positional = args.filter((a) => !a.startsWith("--"));
  const command = positional[0] ?? "sync";

  if (command !== "sync") {
    console.error(`Unknown command: "${command}". Run with --help for usage.`);
    process.exit(1);
  }

  return { command, options: { fullResync, dryRun } };
}

async function main(): Promise<void> {
  loadDotEnv();

  const parsed = parseArgs(process.argv);
  if (!parsed) {
    // --help was shown
    process.exit(0);
  }

  const { options } = parsed;

  if (options.dryRun) {
    console.log("[dry-run] No data will be written to BigQuery.");
  }

  try {
    const result = await runSync(options);

    console.log("\nSync complete:");
    console.log(`  Total sessions scanned : ${result.total}`);
    console.log(`  Synced                 : ${result.synced}`);
    console.log(`  Skipped (up-to-date)   : ${result.skipped}`);
    console.log(`  Errors                 : ${result.errors}`);

    if (result.errors > 0) {
      process.exit(1);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`\nFatal error: ${message}`);
    process.exit(1);
  }
}

main();
