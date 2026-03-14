import * as fs from "fs";
import * as path from "path";
import { getClaudeProjectsDir } from "../config";

export interface SessionManifest {
  projectDir: string;
  projectPath: string;
  projectName: string;
  sessionId: string;
  jsonlPath: string;
  subagentPaths: string[];
  subagentMetaPaths: string[];
  fileSize: number;
  lastModified: Date;
}

function deriveProjectPath(dirName: string): string {
  // Claude Code encodes paths by replacing '/' with '-' and prefixing with '-'
  // We can't perfectly reverse this for hyphenated paths,
  // so just strip the leading dash and return as-is for display
  return dirName.startsWith("-") ? dirName.substring(1) : dirName;
}

function deriveProjectName(dirName: string): string {
  // The directory name is the full path with / replaced by -
  // e.g., "-Users-takesupasankyu-development-koeura"
  // Strip leading dash and show last 2-3 segments for a reasonable display name
  const raw = dirName.startsWith("-") ? dirName.substring(1) : dirName;
  const segments = raw.split("-");
  if (segments.length >= 2) {
    const last = segments[segments.length - 1];
    const secondLast = segments[segments.length - 2];
    // If second-to-last is a common parent directory, just use the last segment
    const commonParents = new Set([
      "development", "dev", "Projects", "Desktop", "Documents",
      "work", "src", "repos",
    ]);
    if (commonParents.has(secondLast)) {
      return last;
    }
    return `${secondLast}/${last}`;
  }
  return segments[segments.length - 1] ?? raw;
}

// Fix 3: combine access+readdir into readdir with try/catch
async function discoverSubagentFiles(
  sessionDir: string,
  sessionId: string
): Promise<{ subagentPaths: string[]; subagentMetaPaths: string[] }> {
  const subagentPaths: string[] = [];
  const subagentMetaPaths: string[] = [];

  const subagentsDir = path.join(sessionDir, sessionId, "subagents");

  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(subagentsDir, { withFileTypes: true });
  } catch {
    return { subagentPaths, subagentMetaPaths };
  }

  for (const entry of entries) {
    if (!entry.isFile()) continue;

    const fullPath = path.join(subagentsDir, entry.name);

    if (entry.name.startsWith("agent-") && entry.name.endsWith(".jsonl")) {
      subagentPaths.push(fullPath);
    } else if (entry.name.endsWith(".meta.json")) {
      subagentMetaPaths.push(fullPath);
    }
  }

  return { subagentPaths, subagentMetaPaths };
}

export async function scanSessions(
  projectsDir?: string
): Promise<SessionManifest[]> {
  const baseDir = projectsDir ?? getClaudeProjectsDir();
  const manifests: SessionManifest[] = [];

  let projectDirEntries: fs.Dirent[];
  try {
    projectDirEntries = await fs.promises.readdir(baseDir, {
      withFileTypes: true,
    });
  } catch {
    return manifests;
  }

  const projectTasks = projectDirEntries
    .filter((e) => e.isDirectory())
    .map(async (dirEntry) => {
      const projectDirPath = path.join(baseDir, dirEntry.name);

      let sessionEntries: fs.Dirent[];
      try {
        sessionEntries = await fs.promises.readdir(projectDirPath, {
          withFileTypes: true,
        });
      } catch {
        return [];
      }

      const sessionTasks = sessionEntries
        .filter((e) => e.isFile() && e.name.endsWith(".jsonl"))
        .map(async (sessionEntry): Promise<SessionManifest | null> => {
          const sessionId = sessionEntry.name.replace(/\.jsonl$/, "");
          const jsonlPath = path.join(projectDirPath, sessionEntry.name);
          try {
            const [stat, { subagentPaths, subagentMetaPaths }] = await Promise.all([
              fs.promises.stat(jsonlPath),
              discoverSubagentFiles(projectDirPath, sessionId),
            ]);
            return {
              projectDir: dirEntry.name,
              projectPath: deriveProjectPath(dirEntry.name),
              projectName: deriveProjectName(dirEntry.name),
              sessionId,
              jsonlPath,
              subagentPaths,
              subagentMetaPaths,
              fileSize: stat.size,
              lastModified: stat.mtime,
            };
          } catch {
            // File may have been deleted between readdir and stat (TOCTOU)
            return null;
          }
        });
      const results = await Promise.all(sessionTasks);
      return results.filter((r): r is SessionManifest => r !== null);
    });

  const allResults = await Promise.all(projectTasks);
  for (const results of allResults) {
    manifests.push(...results);
  }

  return manifests;
}
