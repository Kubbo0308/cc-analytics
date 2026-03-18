# cc-analytics-plugin-transcript-sync

A data collection plugin for [cc-analytics](https://github.com/your-org/cc-analytics) that automatically parses Claude Code JSONL transcripts and syncs session data to BigQuery.

## Installation

```bash
cc-analytics plugin add your-org/cc-analytics-plugin-transcript-sync
```

## Configuration

Set the following environment variables:

| Variable | Required | Description |
|----------|----------|-------------|
| `GCP_PROJECT_ID` | Yes | Google Cloud project ID |
| `BQ_DATASET` | No | BigQuery dataset name (default: `cc_analytics`) |
| `CC_USER_NAME` | No | User name to tag sessions with (default: OS username) |

## How It Works

1. **Discovery** — Scans `~/.claude/projects/` for JSONL transcript files
2. **Parsing** — Extracts session metadata, tool usage, model costs, errors
3. **Deduplication** — Tracks file modification times to only sync new/changed data
4. **Upload** — Inserts parsed sessions into BigQuery in batches

### What Gets Extracted

- Session ID, project, timestamps, duration
- Token usage per model (input, output, cache)
- Cost estimation using current Anthropic pricing
- Tool usage counts (built-in tools, MCP tools, skills)
- Subagent invocations (type, description, model)
- Error patterns

## Cron Schedule

Default: every 30 minutes (`*/30 * * * *`)

Start the cron scheduler:
```bash
cc-analytics cron start
```

Or run manually:
```bash
cc-analytics plugin run transcript-sync
```

## Creating Your Own Plugin

See the [plugin development guide](https://github.com/your-org/cc-analytics/tree/main/plugins) for details on creating custom plugins.

### Plugin Manifest (`plugin.json`)

```json
{
  "name": "my-plugin",
  "version": "1.0.0",
  "description": "What the plugin does",
  "author": "your-name",
  "main": "src/index.js",
  "type": "data-collector",
  "cron": "0 */6 * * *"
}
```

### Plugin Entry Point

Export a default object with a `run(context)` method:

```js
export default {
  async run(context) {
    const { config, dataDir, logFn } = context
    // Your logic here
    return { success: true, recordsSynced: 42, message: 'Done!' }
  }
}
```
