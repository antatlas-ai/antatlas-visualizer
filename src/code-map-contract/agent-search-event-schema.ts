import { z } from 'zod';

// The searches of a coding agent in the repo (S31), and its reads of the files (S39b). The server reads them from the session logs of
// the agents and sends them to the page, live: `GET /api/agent-searches/events`. The output of a
// command does not go to the page: only the paths of the files of the repo.

/** The name of the server-sent event of a search. */
export const AGENT_SEARCH_EVENT = 'agent-search';

/** The longest `summary` of a search. */
export const SEARCH_SUMMARY_LENGTH = 80;

/** The agents whose session logs the server reads. */
export const AgentSchema = z.enum(['claude-code', 'codex']);
export type Agent = z.infer<typeof AgentSchema>;

export const AgentSearchEventSchema = z.object({
  /** The start and the end of one search have the same id. */
  id: z.string().min(1),
  agent: AgentSchema,
  /**
   * `start`: the agent started the search. `end`: the search stopped. A log that writes one record
   * at the end of a command (Codex) gives the two events at the same time.
   */
  phase: z.enum(['start', 'end']),
  /** The start of the search, in milliseconds since 1970-01-01 UTC, from the log of the agent. */
  startedAt: z.number(),
  /** The end of the search, from the log. Only in an `end` event. */
  endedAt: z.number().optional(),
  /** `read`: the agent reads the files of `files`. Absent: `search`. */
  kind: z.enum(['search', 'read']).optional(),
  /** The tool and the pattern of the search, for example `rg findFeature`. Of a read: its files. */
  summary: z.string().max(SEARCH_SUMMARY_LENGTH),
  /**
   * Files from the repo root, with `/` as the separator. Start: the files that the command names.
   * End: the files with a match, and the files that the command names. Of a read: the read files.
   */
  files: z.array(z.string()),
  /** Folders from the repo root that the command names (not the repo root). Only in a `start` event. */
  folders: z.array(z.string()),
});
export type AgentSearchEvent = z.infer<typeof AgentSearchEventSchema>;
