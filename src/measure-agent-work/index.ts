import { readFileSync } from 'node:fs';
import type { AgentSession } from './agent-session.ts';
import { listClaudeCodeSessionFiles } from './list-claude-code-session-files.ts';
import { readClaudeCodeSession } from './read-claude-code-session.ts';

// The public entrance of the feature that measures the work of a coding agent in a repo (S61b). Other code imports
// it only through this file (`tests/architecture.test.ts` checks it). The entry point gives the log folder: the
// command `meter` (S61c) uses `findAgentLogFolders` of `watch-agent-searches`.

export type { AgentSession, AgentTask, ApiCall, RepoCard, TaskCard, TokenUsage, ToolCall } from './agent-session.ts';
export {
  type CallGroupWork,
  countRepoCardWork,
  countTaskWork,
  type PromptHookDecision,
  type RepoCardWork,
  selectPromptHookDecisions,
  type TaskCardWork,
  type TaskWork,
  type TokenCosts,
  type WorkPeriod,
} from './count-task-work.ts';
export { formatWorkReport, type SessionWork } from './format-work-report.ts';

/**
 * The sessions of Claude Code in a repo, in the order of their first task. A session without a task is not in the
 * list: its log has no prompt with an API call. The log of each subagent is one more session (S61d).
 */
export function readClaudeCodeSessions(logFolder: string, repoPath: string): AgentSession[] {
  return listClaudeCodeSessionFiles(logFolder, repoPath)
    .map((file): AgentSession => {
      const session = readClaudeCodeSession(readFileSync(file.path, 'utf8').split('\n'));
      return file.isSubagent ? { ...session, isSubagent: true } : session;
    })
    .filter((session) => session.tasks.length > 0)
    .sort((first, second) => findFirstTaskTime(first) - findFirstTaskTime(second));
}

function findFirstTaskTime(session: AgentSession): number {
  return session.tasks[0]?.startedAt ?? 0;
}
