import { SessionSummary } from "../types/analytics";
import { getModelDisplayName } from "../config";

function escapeCSV(value: string): string {
  // Strip control characters that could corrupt CSV structure
  let sanitized = value.replace(/[\t\r\n]/g, " ");
  // Sanitize formula injection: prefix dangerous leading chars with a single quote
  if (/^[=+\-@|]/.test(sanitized)) {
    sanitized = `'${sanitized}`;
  }
  // Always double-quote to ensure sanitized prefix is preserved by all CSV readers
  return `"${sanitized.replace(/"/g, '""')}"`;
}

function formatDurationMin(ms: number): string {
  return (ms / 60_000).toFixed(1);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatISODate(isoString: string): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;
  return (
    `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}` +
    ` ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`
  );
}

export function sessionsToCSV(sessions: SessionSummary[]): string {
  const headers = [
    "Date (UTC)",
    "Start Time (UTC)",
    "End Time (UTC)",
    "Session ID",
    "Project",
    "Git Branch",
    "Models",
    "Model Cost Breakdown",
    "Input Tokens",
    "Output Tokens",
    "Cache Read Tokens",
    "Cache Creation Tokens",
    "Cost (USD)",
    "Duration (min)",
    "Active Duration (min)",
    "Turn Count",
    "Tool Summary",
    "Top 3 Tools",
    "Skills",
    "Subagent Count",
    "Subagent Types",
    "Avg Response Latency (s)",
    "Error Count",
  ];

  const rows: string[] = [headers.map(escapeCSV).join(",")];

  for (const session of sessions) {
    const startTime = formatISODate(session.startTime);
    const date = startTime ? startTime.slice(0, 10) : "";
    const endTime = formatISODate(session.endTime);

    // Model cost breakdown: "Sonnet:$0.012; Opus:$0.034"
    const modelCostBreakdown = Object.entries(session.models)
      .map(([model, usage]) => `${getModelDisplayName(model)}:$${usage.estimatedCost.toFixed(6)}`)
      .join("; ");

    const models = Object.keys(session.models).join("; ");

    // Tool summary: total unique tools used
    const toolEntries = Object.entries(session.tools).sort(
      ([, a], [, b]) => b - a
    );
    const toolSummary = `${toolEntries.length} tools, ${Object.values(session.tools).reduce((s, c) => s + c, 0)} calls`;
    const top3Tools = toolEntries
      .slice(0, 3)
      .map(([name, count]) => `${name}:${count}`)
      .join("; ");

    const skills = Object.entries(session.skills)
      .map(([name, count]) => `${name}:${count}`)
      .join("; ");

    const subagentTypes = session.subagents
      .map((s) => s.agentType)
      .join("; ");

    const row = [
      date,
      startTime,
      endTime,
      session.sessionId,
      session.projectName,
      session.gitBranch,
      models,
      modelCostBreakdown,
      String(session.totalInputTokens),
      String(session.totalOutputTokens),
      String(session.totalCacheReadTokens),
      String(session.totalCacheCreationTokens),
      session.estimatedCost.toFixed(6),
      formatDurationMin(session.durationMs),
      formatDurationMin(session.activeDurationMs),
      String(session.turnCount),
      toolSummary,
      top3Tools,
      skills,
      String(session.subagents.length),
      subagentTypes,
      session.avgResponseLatencyMs > 0
        ? (session.avgResponseLatencyMs / 1_000).toFixed(1)
        : "",
      String(session.errors.reduce((sum, e) => sum + e.count, 0)),
    ]
      .map(escapeCSV)
      .join(",");

    rows.push(row);
  }

  return rows.join("\r\n");
}
