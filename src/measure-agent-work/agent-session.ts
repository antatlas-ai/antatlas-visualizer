// The contract of a reader of the session log of a coding agent (S61b). A reader gives the session as tasks: one
// prompt of the user, and the API calls up to the next prompt. The meter counts the work of each task (S61c), and
// the reports of the hooks `edit-hook` (S61d) and `search-hook` (S63b), the repo cards of the hook `session-hook`
// (S67c), and the task cards of the hook `prompt-hook` (S68e).

/** One session of an agent: its tasks, in the order of the log. */
export interface AgentSession {
  id: string;
  /**
   * The log of a subagent (S61d): its first prompt is the prompt of the agent that started it. Absent: the log of a
   * session of the user.
   */
  isSubagent?: true;
  tasks: AgentTask[];
  /**
   * The repo cards that the hook `session-hook` (S67a) gave to the session, in the order of the log (S67c). A session
   * gets a new card after a compaction of the context. Absent: no card.
   */
  repoCards?: RepoCard[];
}

/** One repo card in the context of a session (S67c). */
export interface RepoCard {
  /** The time of the record of the card, in milliseconds. */
  at: number;
  /** The size of the text of the card in bytes, in UTF-8. */
  byteCount: number;
}

/** One prompt of the user, and the API calls that the agent made for it, up to the next prompt. */
export interface AgentTask {
  /** The text of the user. A slash command is a prompt too. */
  prompt: string;
  /** The time of the prompt, in milliseconds. */
  startedAt: number;
  apiCalls: ApiCall[];
  /**
   * The card of the task that the hook `prompt-hook` (S68c) gave before the prompt (S68e). Absent: no card of the task.
   */
  taskCard?: TaskCard;
}

/** The card of a task in the context of its prompt (S68e). */
export interface TaskCard {
  /** The size of the text of the card in bytes, in UTF-8. */
  byteCount: number;
}

/** One answer of the model: one request to the API. */
export interface ApiCall {
  messageId: string;
  model: string;
  /** The time of the first record of the answer, in milliseconds. */
  at: number;
  /** The folder of the agent when it wrote the record. */
  folder: string;
  usage: TokenUsage;
  /** The tool calls of the answer, in the order of the log. */
  toolCalls: ToolCall[];
  /**
   * The reports of the hook `edit-hook` (S60a) after the tool calls of the answer, in the order of the log (S61d).
   * Absent: no report.
   */
  hookReports?: string[];
  /**
   * The reports of the hook `search-hook` (S63a) after the tool calls of the answer, in the order of the log (S63b).
   * Absent: no report.
   */
  searchHookReports?: string[];
}

/** The token counts of one API call. The two cache writes have different prices (S61c). */
export interface TokenUsage {
  input: number;
  cacheRead: number;
  /** The tokens that the API wrote into the cache for 5 minutes. */
  cacheWrite5m: number;
  /** The tokens that the API wrote into the cache for 1 hour. */
  cacheWrite1h: number;
  output: number;
}

/** One tool call of an answer. */
export interface ToolCall {
  id: string;
  tool: string;
  input: Record<string, unknown>;
}
