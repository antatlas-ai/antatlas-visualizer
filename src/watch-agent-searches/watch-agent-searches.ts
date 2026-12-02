import type { Agent, AgentSearchEvent } from '../code-map-contract/agent-search-event-schema.ts';
import type { AgentLogReader } from './agent-log-reader.ts';
import type { AgentLogFolder } from './find-agent-log-folders.ts';
import { followLogLines, type LogFollow } from './follow-log-lines.ts';
import { readClaudeCodeSearches } from './read-claude-code-searches.ts';
import { readCodexSearches } from './read-codex-searches.ts';
import { trackAgentSearches } from './track-agent-searches.ts';

// The observer of the searches of the agents (S31), and of their reads of the files (S39b). A search reads the files and does not change
// them: the observer of the code does not see it. The session logs of the agents tell each search.

/** The reader of the log of each agent. */
const LOG_READERS: Readonly<Record<Agent, AgentLogReader>> = {
  'claude-code': readClaudeCodeSearches,
  codex: readCodexSearches,
};

export interface AgentSearchWatchOptions {
  /** The log folders of the agents (`findAgentLogFolders`). */
  logFolders: readonly AgentLogFolder[];
  onAgentSearch: (event: AgentSearchEvent) => void;
  /** The time now, in milliseconds: a test gives a fake clock. Default: `Date.now`. */
  now?: () => number;
}

export interface AgentSearchWatch {
  /** Stops the observer: no event comes after it. */
  close: () => void;
}

/**
 * Watches the logs of the agents, and gives each search in the repo: its start, then its end with
 * the files with a match; and each read of a file of the repo. Only the searches and the reads after the start of the observer count.
 */
export function watchAgentSearches(repoPath: string, options: AgentSearchWatchOptions): AgentSearchWatch {
  const onSearchStep = trackAgentSearches(repoPath, options.onAgentSearch, options.now ?? Date.now);
  const readLogLine = (agent: Agent, line: string): void => {
    // A line that the reader does not expect must not stop the server.
    try {
      for (const step of LOG_READERS[agent](line)) onSearchStep(agent, step);
    } catch (error) {
      console.error(`antatlas-viz: cannot read a search of ${agent}: ${(error as Error).message}`);
    }
  };
  const follows: LogFollow[] = [];
  for (const { agent, folder } of options.logFolders) {
    // A log folder that the server cannot read (no permission) must not stop the server. The
    // searches of this agent then give no light.
    try {
      follows.push(followLogLines(folder, (line) => readLogLine(agent, line)));
    } catch (error) {
      console.error(`antatlas-viz: cannot watch the agent logs in ${folder}: ${(error as Error).message}`);
    }
  }
  return {
    close: () => {
      for (const follow of follows) follow.close();
    },
  };
}
