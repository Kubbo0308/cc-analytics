import * as fs from "fs";
import * as readline from "readline";

export async function* readJsonlLines(
  filePath: string
): AsyncGenerator<Record<string, unknown>> {
  const fileStream = fs.createReadStream(filePath, { encoding: "utf-8" });
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  try {
    for await (const line of rl) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      try {
        const parsed = JSON.parse(trimmed);
        if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
          yield parsed as Record<string, unknown>;
        }
      } catch {
        // Skip malformed lines silently
      }
    }
  } finally {
    rl.close();
    fileStream.destroy();
  }
}
