import { readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

/** A session log of Claude Code: the log of a session of the user, or the log of one of its subagents (S61d). */
export interface ClaudeCodeSessionFile {
  path: string;
  isSubagent: boolean;
}

/** The start of the name of the log of a subagent: `agent-<agent id>.jsonl`. */
const SUBAGENT_LOG_START = 'agent-';

/**
 * The session logs of Claude Code for a repo: `<logFolder>/<project folder>/*.jsonl`, by name. Claude Code names the
 * project folder by the path of the repo: each character that is not a letter or a digit becomes "-". After the log
 * of a session come the logs of its subagents, `<session id>/subagents/agent-*.jsonl`, by name (S61d): in the `/solo`
 * loop, the subagents make the edits. A repo without a project folder has no session.
 */
export function listClaudeCodeSessionFiles(logFolder: string, repoPath: string): ClaudeCodeSessionFile[] {
  const projectFolder = join(logFolder, repoPath.replace(/[^a-zA-Z0-9]/g, '-'));
  return listLogFiles(projectFolder, '').flatMap((sessionFile) => [
    { path: sessionFile, isSubagent: false },
    ...listLogFiles(join(projectFolder, basename(sessionFile, '.jsonl'), 'subagents'), SUBAGENT_LOG_START).map(
      (subagentFile) => ({ path: subagentFile, isSubagent: true }),
    ),
  ]);
}

/** The `.jsonl` files at the top of a folder whose names start with `nameStart`, by name. No folder: no file. */
function listLogFiles(folder: string, nameStart: string): string[] {
  if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.startsWith(nameStart) && entry.name.endsWith('.jsonl'))
    .map((entry) => join(folder, entry.name))
    .sort();
}
