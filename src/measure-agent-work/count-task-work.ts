import { findSearchCommands } from '../agent-tool-calls/find-search-commands.ts';
import type { AgentTask, ApiCall, TokenUsage, ToolCall } from './agent-session.ts';

// The numbers of the work of one task (S61c): the API calls, the calls that only search or read the code, the edit
// calls and the test runs, with their estimated cost. The rules follow the baseline of the agent context plan (§1).

/** The time of the work that the meter counts, in milliseconds: at or after `since`, before `until`. */
export interface WorkPeriod {
  /** Absent: from the first API call. */
  since?: number | undefined;
  /** Absent: up to the last API call. */
  until?: number | undefined;
}

/** A group of the API calls of a task: their number and their estimated cost. */
export interface CallGroupWork {
  callCount: number;
  cost: number;
}

/** The estimated cost of each kind of token. The sum is the cost of all of the API calls. */
export interface TokenCosts {
  input: number;
  cacheRead: number;
  /** The cache writes for 5 minutes and for 1 hour. */
  cacheWrite: number;
  output: number;
}

/** The work of one task in a period. An API call can be in more than one group: an edit and a test run. */
export interface TaskWork {
  apiCalls: CallGroupWork;
  /** The API calls with at least one tool call, where each tool call searches or reads the code. */
  searchOnlyCalls: CallGroupWork;
  /** The API calls with a tool call that changes a file. */
  editCalls: CallGroupWork;
  /** The API calls with a `Bash` command that runs the tests or the gate. */
  testRunCalls: CallGroupWork;
  tokenCosts: TokenCosts;
  /** The search-only calls before the first edit call. Absent: the task has no edit call in the period. */
  searchOnlyCallsBeforeFirstEdit?: number;
}

/**
 * The price of each kind of token, as a ratio to the price of one input token. The cost is thus an estimate, and its
 * unit is the price of one input token, not dollars. The ratios are the same for each model.
 */
const PRICE_RATIOS: Readonly<Record<keyof TokenUsage, number>> = {
  input: 1,
  cacheRead: 0.1,
  cacheWrite5m: 1.25,
  cacheWrite1h: 2.0,
  output: 5.0,
};

/** The tools of Claude Code that only search or read the code. */
const SEARCH_TOOLS = new Set(['Read', 'Grep', 'Glob']);

/** The tools of Claude Code that change a file. */
const EDIT_TOOLS = new Set(['Edit', 'MultiEdit', 'Write', 'NotebookEdit']);

/**
 * A command that reads the history of git, also after `cd <folder> &&`: the baseline counts it as a read of the code.
 * The folder can be in quotes.
 */
const HISTORY_READ_COMMAND = /^\s*(?:cd\s+(?:"[^"]*"|'[^']*'|\S+)\s*&&\s*)?git\s+(?:diff|log|show|status|blame)\b/;

/** A command that runs the tests or the gate. */
const TEST_RUN_COMMAND = /\bnpm test\b|\bnpx vitest\b|\bvitest run\b|\bscripts\/gate\.sh\b/;

/** The work of a task: only its API calls with `at` in the period count, in the order of the log. */
export function countTaskWork(task: AgentTask, period: WorkPeriod): TaskWork {
  const work: TaskWork = {
    apiCalls: { callCount: 0, cost: 0 },
    searchOnlyCalls: { callCount: 0, cost: 0 },
    editCalls: { callCount: 0, cost: 0 },
    testRunCalls: { callCount: 0, cost: 0 },
    tokenCosts: { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 },
  };
  let searchOnlyCallCount = 0;
  for (const apiCall of task.apiCalls.filter((call) => isInPeriod(call.at, period))) {
    const tokenCosts = estimateTokenCosts(apiCall.usage);
    const cost = tokenCosts.input + tokenCosts.cacheRead + tokenCosts.cacheWrite + tokenCosts.output;
    addTokenCosts(work.tokenCosts, tokenCosts);
    addCall(work.apiCalls, cost);
    const isSearchOnly = isSearchOnlyCall(apiCall);
    if (isSearchOnly) {
      addCall(work.searchOnlyCalls, cost);
      searchOnlyCallCount += 1;
    }
    if (apiCall.toolCalls.some(isEditCall)) {
      addCall(work.editCalls, cost);
      work.searchOnlyCallsBeforeFirstEdit ??= searchOnlyCallCount;
    }
    if (apiCall.toolCalls.some(isTestRunCall)) addCall(work.testRunCalls, cost);
  }
  return work;
}

function isInPeriod(at: number, period: WorkPeriod): boolean {
  return (period.since === undefined || at >= period.since) && (period.until === undefined || at < period.until);
}

function estimateTokenCosts(usage: TokenUsage): TokenCosts {
  return {
    input: usage.input * PRICE_RATIOS.input,
    cacheRead: usage.cacheRead * PRICE_RATIOS.cacheRead,
    cacheWrite: usage.cacheWrite5m * PRICE_RATIOS.cacheWrite5m + usage.cacheWrite1h * PRICE_RATIOS.cacheWrite1h,
    output: usage.output * PRICE_RATIOS.output,
  };
}

function addTokenCosts(total: TokenCosts, costs: TokenCosts): void {
  total.input += costs.input;
  total.cacheRead += costs.cacheRead;
  total.cacheWrite += costs.cacheWrite;
  total.output += costs.output;
}

function addCall(group: CallGroupWork, cost: number): void {
  group.callCount += 1;
  group.cost += cost;
}

/** An API call with at least one tool call, where each tool call searches or reads the code. */
function isSearchOnlyCall(apiCall: ApiCall): boolean {
  return (
    apiCall.toolCalls.length > 0 && apiCall.toolCalls.every((toolCall) => isSearchOrRead(toolCall, apiCall.folder))
  );
}

/** `Read`, `Grep` and `Glob`; a `Bash` command with a search, a read of a file or a read of the history of git. */
function isSearchOrRead(toolCall: ToolCall, folder: string): boolean {
  if (SEARCH_TOOLS.has(toolCall.tool)) return true;
  const command = readBashCommand(toolCall);
  if (command === undefined) return false;
  return HISTORY_READ_COMMAND.test(command) || findSearchCommands(command, folder).length > 0;
}

function isEditCall(toolCall: ToolCall): boolean {
  return EDIT_TOOLS.has(toolCall.tool);
}

function isTestRunCall(toolCall: ToolCall): boolean {
  const command = readBashCommand(toolCall);
  return command !== undefined && TEST_RUN_COMMAND.test(command);
}

/** The command of a `Bash` tool call; `undefined` for another tool, or without a text command. */
function readBashCommand(toolCall: ToolCall): string | undefined {
  return toolCall.tool === 'Bash' && typeof toolCall.input.command === 'string' ? toolCall.input.command : undefined;
}
