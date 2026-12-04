import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The session logs of Claude Code for a repo: `<logFolder>/<project folder>/*.jsonl`. Claude Code names the project
 * folder by the path of the repo: each character that is not a letter or a digit becomes "-". Only the files at the
 * top of the folder: the logs of the subagents (`<session>/subagents/*.jsonl`) are not tasks of the user. A repo
 * without a project folder has no session.
 */
export function listClaudeCodeSessionFiles(logFolder: string, repoPath: string): string[] {
  const projectFolder = join(logFolder, repoPath.replace(/[^a-zA-Z0-9]/g, '-'));
  if (!statSync(projectFolder, { throwIfNoEntry: false })?.isDirectory()) return [];
  return readdirSync(projectFolder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.jsonl'))
    .map((entry) => join(projectFolder, entry.name))
    .sort();
}
