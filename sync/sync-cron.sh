#!/bin/bash
# Sync local Claude Code sessions to BigQuery
# Designed to be run via cron/launchd
# Set GCP_PROJECT_ID and BQ_DATASET in your environment or sync/.env

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${HOME}/.local/log"
mkdir -p "$LOG_DIR"

cd "$SCRIPT_DIR"
npx tsx src/cli.ts sync >> "${LOG_DIR}/cc-analytics-sync.log" 2>&1
