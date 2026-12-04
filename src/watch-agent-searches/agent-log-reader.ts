import type { SearchCommand } from '../agent-tool-calls/find-search-commands.ts';

// The contract of a reader of the session log of an agent. Each agent writes its log in a format of
// its own, and a new version of the agent can change it: one reader for each agent.

/** A step of a search or a read (S39b) in the log: the start (the agent calls the search) or the end (the result). */
export type LogSearchStep =
  | {
      phase: 'start';
      /** The id of the call in the log. The end of the search has the same id. */
      id: string;
      /** The time of the record, in milliseconds since 1970-01-01 UTC. */
      at: number;
      /** The searches and the reads of the call: a call of a shell command can run more than one. */
      commands: readonly SearchCommand[];
    }
  | {
      phase: 'end';
      id: string;
      at: number;
      /** The output of the call. The reader of the searches uses only the paths in it. */
      output: string;
    };

/**
 * Reads one line of a log. Gives no step for a line that is not a search or a read, or that the reader cannot
 * read. An end can come for a call that is not a search: its id has no start.
 */
export type AgentLogReader = (line: string) => LogSearchStep[];
