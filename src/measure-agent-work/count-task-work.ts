import { findSearchCommands } from '../agent-tool-calls/find-search-commands.ts';
import type { AgentSession, AgentTask, ApiCall, TokenUsage, ToolCall } from './agent-session.ts';
import { hasFeatureCard } from './has-feature-card.ts';
import { readImpactReport } from './read-impact-report.ts';

// The numbers of the work of one task (S61c): the API calls, the calls that only search or read the code, the edit
// calls and the test runs, with their estimated cost. The rules follow the baseline of the agent context plan (§1).
// The reports of the hook `edit-hook`, and the misses after them (S61d): a search for a name that a report gave, and a
// full test run after a report that named the tests.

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
  /** The number of the reports of the hook `edit-hook` (S60a) in the period. */
  hookReports: number;
  /** The number of the reports of the hook `search-hook` (S63a) in the period (S63b). */
  searchHookReports: number;
  /**
   * The tool calls after a report that search for a name of the report: a reported function or one of its callers.
   * A `Grep`, or a search of a `Bash` command (not a read), whose pattern has the name as a word.
   */
  reportedNameSearches: number;
  /** The full test runs after a report that named the test files: `npm test` or `vitest run` without a path. */
  fullTestRunsAfterReport: number;
  /**
   * The prompt of the task holds the card of a feature (S62e), or the hook `prompt-hook` gave the card of the task
   * (S68e). The next prompts of the session do not count.
   */
  hasCard: boolean;
  /** The card of the task from the hook `prompt-hook` (S68e). Absent: no card of the task. */
  taskCard?: TaskCardWork;
}

/** The card of a task (S68e): its size and its estimated cost. */
export interface TaskCardWork {
  byteCount: number;
  /**
   * The estimated cost: the tokens of the card (bytes / 4) × (the price of one cache write for 5 minutes + the price
   * of one cache read for each later API call of the task in the period), as for a repo card (S67c).
   */
  cost: number;
}

/** One decision of the hook `prompt-hook` (S68e): a line of `<git dir>/antatlas/task-cards.jsonl`, as plain values. */
export interface PromptHookDecision {
  /** The time of the decision, in milliseconds. */
  at: number;
  /** The time of the language model. Absent: the model did not run. */
  modelMilliseconds?: number;
  /** Why the prompt got no card. Absent: the prompt got the card of its task. */
  reason?: string;
}

/** One repo card of a session in a period (S67c): its size and its estimated cost. */
export interface RepoCardWork {
  byteCount: number;
  /** The API calls of the session in the period after the card, up to the next card of the session. */
  laterApiCallCount: number;
  /**
   * The estimated cost: the tokens of the card (bytes / 4) × (the price of one cache write for 5 minutes + the price
   * of one cache read for each later API call).
   */
  cost: number;
}

/** The estimate of the tokens of a text: one token for each 4 bytes. */
const BYTES_PER_TOKEN = 4;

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

/**
 * The run of all of the tests at the start of a part of a shell command: `npm test`, `npx vitest run`, `vitest run`.
 * The group is the text of the arguments. The gate (`scripts/gate.sh`) is not one: the pre-commit hook runs it.
 */
const TEST_COMMAND = /^(?:npm\s+test|(?:npx\s+)?vitest\s+run)(?=\s|$)(.*)$/s;

/** The separators of the parts of a shell command: `&&`, `||`, `;`, `|` and a line break. */
const SHELL_PART_SEPARATOR = /&&|\|\||[;|\n]/;

/** A redirection and its file: `2>&1`, `>/dev/null`, `> out.txt`. */
const REDIRECTION = /\d*[<>]+&?\s*\S*/g;

/** A character of a name of the code: a name in a pattern is a word when no such character is next to it. */
const NAME_CHARACTER = /[\w$]/;

/**
 * The work of a task: only its API calls with `at` in the period count, in the order of the log. A miss after a
 * report is a tool call of a later API call of the task, in the period.
 */
export function countTaskWork(task: AgentTask, period: WorkPeriod): TaskWork {
  const work: TaskWork = {
    apiCalls: { callCount: 0, cost: 0 },
    searchOnlyCalls: { callCount: 0, cost: 0 },
    editCalls: { callCount: 0, cost: 0 },
    testRunCalls: { callCount: 0, cost: 0 },
    tokenCosts: { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 },
    hookReports: 0,
    searchHookReports: 0,
    reportedNameSearches: 0,
    fullTestRunsAfterReport: 0,
    hasCard: hasFeatureCard(task.prompt) || task.taskCard !== undefined,
  };
  let searchOnlyCallCount = 0;
  const reportedNames = new Set<string>();
  let hasReportedTests = false;
  const apiCallsInPeriod = task.apiCalls.filter((call) => isInPeriod(call.at, period));
  if (task.taskCard !== undefined) {
    // Each API call of the task comes after the card: the hook gives it before the first call.
    const { byteCount } = task.taskCard;
    work.taskCard = { byteCount, cost: estimateCardCost(byteCount, apiCallsInPeriod.length) };
  }
  for (const apiCall of apiCallsInPeriod) {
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
    work.searchHookReports += apiCall.searchHookReports?.length ?? 0;
    // The misses use only the reports of the earlier API calls.
    for (const toolCall of apiCall.toolCalls) {
      if (isReportedNameSearch(toolCall, apiCall.folder, reportedNames)) work.reportedNameSearches += 1;
      if (hasReportedTests && isFullTestRun(toolCall)) work.fullTestRunsAfterReport += 1;
    }
    // The agent sent the tool calls of this API call before it got their reports.
    for (const report of apiCall.hookReports ?? []) {
      const { functionNames, callerNames, hasTests } = readImpactReport(report);
      work.hookReports += 1;
      for (const name of [...functionNames, ...callerNames]) reportedNames.add(name);
      hasReportedTests ||= hasTests;
    }
  }
  return work;
}

/**
 * The repo cards of a session in the period (S67c), in the order of the log. A card counts when its time is in the
 * period. The API calls after a card, in the period and before the next card, read it from the cache: after a
 * compaction, the session gets a new card, and the old one is not in the context.
 */
export function countRepoCardWork(session: AgentSession, period: WorkPeriod): RepoCardWork[] {
  const cards = session.repoCards ?? [];
  const callTimes = session.tasks
    .flatMap((task) => task.apiCalls.map((apiCall) => apiCall.at))
    .filter((at) => isInPeriod(at, period));
  return cards.flatMap((card, index) => {
    if (!isInPeriod(card.at, period)) return [];
    const nextCardAt = cards[index + 1]?.at ?? Number.POSITIVE_INFINITY;
    const laterApiCallCount = callTimes.filter((at) => at > card.at && at < nextCardAt).length;
    return [
      { byteCount: card.byteCount, laterApiCallCount, cost: estimateCardCost(card.byteCount, laterApiCallCount) },
    ];
  });
}

/** The decisions of the hook `prompt-hook` in the period (S68e), in the order of the list. */
export function selectPromptHookDecisions(
  decisions: readonly PromptHookDecision[],
  period: WorkPeriod,
): PromptHookDecision[] {
  return decisions.filter((decision) => isInPeriod(decision.at, period));
}

/**
 * The estimated cost of a card in the context (S67c, S68e): the tokens of the card (bytes / 4) × (the price of one
 * cache write for 5 minutes + the price of one cache read for each later API call).
 */
function estimateCardCost(byteCount: number, laterApiCallCount: number): number {
  const tokens = byteCount / BYTES_PER_TOKEN;
  return tokens * (PRICE_RATIOS.cacheWrite5m + PRICE_RATIOS.cacheRead * laterApiCallCount);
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

/** A `Grep`, or a search of a `Bash` command, whose pattern has a reported name as a word. */
function isReportedNameSearch(toolCall: ToolCall, folder: string, reportedNames: ReadonlySet<string>): boolean {
  if (reportedNames.size === 0) return false;
  return readSearchPatterns(toolCall, folder).some((pattern) =>
    [...reportedNames].some((name) => hasWord(pattern, name)),
  );
}

/** The pattern of a `Grep`, and the patterns of the searches of a `Bash` command; a read has no pattern to count. */
function readSearchPatterns(toolCall: ToolCall, folder: string): string[] {
  if (toolCall.tool === 'Grep') return typeof toolCall.input.pattern === 'string' ? [toolCall.input.pattern] : [];
  const command = readBashCommand(toolCall);
  if (command === undefined) return [];
  return findSearchCommands(command, folder).flatMap((search) =>
    search.isRead || search.pattern === undefined ? [] : [search.pattern],
  );
}

/** True when `name` is in `text` as a word: no letter, digit, `_` or `$` just before it or just after it. */
function hasWord(text: string, name: string): boolean {
  for (let index = text.indexOf(name); index !== -1; index = text.indexOf(name, index + 1)) {
    if (!isNameCharacter(text[index - 1]) && !isNameCharacter(text[index + name.length])) return true;
  }
  return false;
}

function isNameCharacter(character: string | undefined): boolean {
  return character !== undefined && NAME_CHARACTER.test(character);
}

/**
 * A `Bash` command with a run of all of the tests: a part of the command is `npm test`, `npx vitest run` or
 * `vitest run`, and each of its arguments is an option or a redirection. A path or a filter of the files makes it a
 * run of a part of the tests.
 */
function isFullTestRun(toolCall: ToolCall): boolean {
  const command = readBashCommand(toolCall);
  if (command === undefined) return false;
  return command.split(SHELL_PART_SEPARATOR).some((part) => {
    const argumentText = TEST_COMMAND.exec(part.trim())?.[1];
    if (argumentText === undefined) return false;
    const words = argumentText.replace(REDIRECTION, ' ').split(/\s+/);
    return words.every((word) => word === '' || word.startsWith('-'));
  });
}

/** The command of a `Bash` tool call; `undefined` for another tool, or without a text command. */
function readBashCommand(toolCall: ToolCall): string | undefined {
  return toolCall.tool === 'Bash' && typeof toolCall.input.command === 'string' ? toolCall.input.command : undefined;
}
