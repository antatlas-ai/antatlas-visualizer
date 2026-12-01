import { join } from 'node:path';
import type { Agent } from '../code-map-contract/agent-search-event-schema.ts';

/** The folder of the session logs of an agent. */
export interface AgentLogFolder {
  agent: Agent;
  folder: string;
}

/**
 * The folders of the session logs: `$CLAUDE_CONFIG_DIR/projects` (default `~/.claude/projects`) and
 * `$CODEX_HOME/sessions` (default `~/.codex/sessions`). A folder can be absent: the agent is not on
 * this machine.
 */
export function findAgentLogFolders(
  environment: Readonly<Record<string, string | undefined>>,
  homeFolder: string,
): AgentLogFolder[] {
  const claudeCodeFolder = environment.CLAUDE_CONFIG_DIR || join(homeFolder, '.claude');
  const codexFolder = environment.CODEX_HOME || join(homeFolder, '.codex');
  return [
    { agent: 'claude-code', folder: join(claudeCodeFolder, 'projects') },
    { agent: 'codex', folder: join(codexFolder, 'sessions') },
  ];
}
