import type { CallGroupWork, PromptHookDecision, RepoCardWork, TaskWork } from './count-task-work.ts';

// The text of the meter (S61c): the numbers of the work of the agent in a period, as the baseline table of the agent
// context plan (§1). The costs are estimates: their unit is the price of one input token. The last lines tell the
// reports of the hook `edit-hook` and the misses after them (S61d), the reports of `search-hook` (S63b), and the repo
// cards of `session-hook` (S67c). The last block compares the tasks with a card (the card of a feature in their prompt,
// S62e, or the card of the task of `prompt-hook`, S68e) and the other tasks, then tells the task cards and the
// decisions of `prompt-hook` (S68e).

/** One session and the work of each of its tasks: the report counts the sessions, and the subagents in them. */
export interface SessionWork {
  id: string;
  /** The log of a subagent (S61d). */
  isSubagent?: true;
  tasks: TaskWork[];
  /** The repo cards of the session in the period (S67c). Absent: no card. */
  repoCards?: RepoCardWork[];
}

/** The rank of p90: the nearest rank, the value at the place `ceil(0.9 × n)` of the sorted list. */
const P90_SHARE = 0.9;

/**
 * The report of the work of the agent, plain text. A task counts only when it has an API call in the period, and a
 * session only when it has such a task. The shares of the cost are the parts of the estimated cost of all of the API
 * calls.
 */
export function formatWorkReport(
  sessionWorks: readonly SessionWork[],
  promptHookDecisions: readonly PromptHookDecision[] = [],
): string {
  const sessions = sessionWorks
    .map((session) => ({ ...session, tasks: session.tasks.filter((task) => task.apiCalls.callCount > 0) }))
    .filter((session) => session.tasks.length > 0);
  const subagentCount = sessions.filter((session) => session.isSubagent).length;
  const tasks = sessions.flatMap((session) => session.tasks);
  const total = sumGroups(tasks.map((task) => task.apiCalls));
  const searchOnly = sumGroups(tasks.map((task) => task.searchOnlyCalls));
  const edits = sumGroups(tasks.map((task) => task.editCalls));
  const testRuns = sumGroups(tasks.map((task) => task.testRunCalls));
  const sumTasks = (pick: (task: TaskWork) => number) => tasks.reduce((sum, task) => sum + pick(task), 0);
  const costShare = (cost: number) => formatShare(cost, total.cost);
  const searchesBeforeEdit = listSearchesBeforeEdit(tasks);
  const tasksWithReport = tasks.filter((task) => task.hookReports > 0).length;
  const tasksWithSearchReport = tasks.filter((task) => task.searchHookReports > 0).length;
  return [
    `Sessions: ${formatCount(sessions.length)} (subagents: ${formatCount(subagentCount)}) · tasks: ${formatCount(tasks.length)} · API calls: ${formatCount(total.callCount)}`,
    `The estimated cost: ${formatCount(Math.round(total.cost))} (the unit is the price of one input token)`,
    [
      'The cost by token:',
      `cache read ${costShare(sumTasks((task) => task.tokenCosts.cacheRead))}`,
      `· cache write ${costShare(sumTasks((task) => task.tokenCosts.cacheWrite))}`,
      `· output ${costShare(sumTasks((task) => task.tokenCosts.output))}`,
      `· input ${costShare(sumTasks((task) => task.tokenCosts.input))}`,
    ].join(' '),
    `Search-only calls: ${costShare(searchOnly.cost)} of the cost · ${formatShare(searchOnly.callCount, total.callCount)} of the calls (calls: ${formatCount(searchOnly.callCount)})`,
    `Edit calls: ${costShare(edits.cost)} of the cost (calls: ${formatCount(edits.callCount)})`,
    `Test-run calls: ${costShare(testRuns.cost)} of the cost (calls: ${formatCount(testRuns.callCount)})`,
    formatSearchesBeforeEdit(searchesBeforeEdit),
    `Hook reports: ${formatCount(sumTasks((task) => task.hookReports))} (tasks with a report: ${formatCount(tasksWithReport)})`,
    `Searches for a reported name: ${formatCount(sumTasks((task) => task.reportedNameSearches))}`,
    `Full test runs after a report with tests: ${formatCount(sumTasks((task) => task.fullTestRunsAfterReport))}`,
    `Search hook reports: ${formatCount(sumTasks((task) => task.searchHookReports))} (tasks with a report: ${formatCount(tasksWithSearchReport)})`,
    ...formatRepoCards(sessions),
    ...formatCardComparison(tasks),
    ...formatTaskCards(tasks),
    ...formatPromptHookDecisions(promptHookDecisions),
  ].join('\n');
}

/**
 * The task cards of the hook `prompt-hook` (S68e): their number, the median and the largest size, and their estimated
 * cost as a part of the cost of the tasks with a task card. Without a task card, the block has one line.
 */
function formatTaskCards(tasks: readonly TaskWork[]): string[] {
  const tasksWithCard = tasks.flatMap((task) => (task.taskCard === undefined ? [] : [task]));
  if (tasksWithCard.length === 0) return ['Task cards: 0'];
  const cards = tasksWithCard.flatMap((task) => (task.taskCard === undefined ? [] : [task.taskCard]));
  const sizes = sortNumbers(cards.map((card) => card.byteCount));
  const cardCost = cards.reduce((sum, card) => sum + card.cost, 0);
  const taskCost = sumGroups(tasksWithCard.map((task) => task.apiCalls)).cost;
  return [
    `Task cards: ${formatCount(cards.length)} (median ${formatCount(findMedian(sizes))} bytes · largest ${formatCount(sizes.at(-1) ?? 0)} bytes)`,
    `The estimated cost of the task cards: ${formatCount(Math.round(cardCost))} (${formatShare(cardCost, taskCost)} of the cost of these tasks)`,
  ];
}

/**
 * The decisions of the hook `prompt-hook` in the period (S68e): the runs of the model and their median time, and the
 * prompts without a task card by reason, the most frequent reason first.
 */
function formatPromptHookDecisions(decisions: readonly PromptHookDecision[]): string[] {
  const modelTimes = sortNumbers(
    decisions.flatMap((decision) => (decision.modelMilliseconds === undefined ? [] : [decision.modelMilliseconds])),
  );
  const modelLine =
    modelTimes.length === 0
      ? 'The selection by the model: 0'
      : `The selection by the model: ${formatCount(modelTimes.length)} · median ${formatSeconds(findMedian(modelTimes))} s`;
  const reasonCounts = new Map<string, number>();
  for (const { reason } of decisions) {
    if (reason !== undefined) reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
  }
  const withoutCardCount = [...reasonCounts.values()].reduce((sum, count) => sum + count, 0);
  const reasons = [...reasonCounts]
    .sort(([firstReason, firstCount], [secondReason, secondCount]) =>
      secondCount === firstCount ? firstReason.localeCompare(secondReason) : secondCount - firstCount,
    )
    .map(([reason, count]) => `${reason}: ${formatCount(count)}`)
    .join(' · ');
  return [
    modelLine,
    withoutCardCount === 0
      ? 'Prompts without a task card: 0'
      : `Prompts without a task card: ${formatCount(withoutCardCount)} (${reasons})`,
  ];
}

/** Milliseconds as seconds with one decimal: `3.9`. */
function formatSeconds(milliseconds: number): string {
  return (milliseconds / 1000).toFixed(1);
}

/**
 * The block of the repo cards (S67c): their number, the median and the largest size, and their estimated cost as a
 * part of the cost of the sessions with a card. Without a card, the block has one line.
 */
function formatRepoCards(sessions: readonly SessionWork[]): string[] {
  const sessionsWithCard = sessions.filter((session) => (session.repoCards?.length ?? 0) > 0);
  const cards = sessionsWithCard.flatMap((session) => session.repoCards ?? []);
  if (cards.length === 0) return ['Repo cards: 0'];
  const sizes = sortNumbers(cards.map((card) => card.byteCount));
  const cardCost = cards.reduce((sum, card) => sum + card.cost, 0);
  const sessionCost = sumGroups(sessionsWithCard.flatMap((session) => session.tasks.map((task) => task.apiCalls))).cost;
  return [
    `Repo cards: ${formatCount(cards.length)} (sessions with a card: ${formatCount(sessionsWithCard.length)})`,
    `The size of a repo card: median ${formatCount(findMedian(sizes))} bytes · largest ${formatCount(sizes.at(-1) ?? 0)} bytes`,
    `The estimated cost of the repo cards: ${formatCount(Math.round(cardCost))} (${formatShare(cardCost, sessionCost)} of the cost of these sessions)`,
  ];
}

/**
 * The last block (S62e): the tasks with the card of a feature in their prompt and the other tasks, side by side as
 * `<with a card> / <without a card>`. Without a task with a card, the block has one line. A group without a value
 * shows `-`.
 */
function formatCardComparison(tasks: readonly TaskWork[]): string[] {
  const withCard = tasks.filter((task) => task.hasCard);
  const withoutCard = tasks.filter((task) => !task.hasCard);
  if (withCard.length === 0) return ['Tasks with a card: 0'];
  const groups = [withCard, withoutCard];
  const sideBySide = (pick: (group: readonly TaskWork[]) => string) => groups.map(pick).join(' / ');
  const searchesBeforeEdit = groups.map(listSearchesBeforeEdit);
  const pickSearches = (pick: (sortedCounts: readonly number[]) => string) => searchesBeforeEdit.map(pick).join(' / ');
  return [
    `Tasks with a card / without a card: ${sideBySide((group) => formatCount(group.length))}`,
    [
      'Search-only calls before the first edit:',
      `median ${pickSearches((counts) => formatMedian(counts))}`,
      `· p90 ${pickSearches((counts) => (counts.length === 0 ? '-' : formatCount(findNearestRank(counts, P90_SHARE))))}`,
      `(tasks with an edit: ${pickSearches((counts) => formatCount(counts.length))})`,
    ].join(' '),
    `API calls of a task: median ${sideBySide((group) => formatMedian(sortNumbers(group.map((task) => task.apiCalls.callCount))))}`,
    `The estimated cost of a task: median ${sideBySide((group) => formatMedian(sortNumbers(group.map((task) => Math.round(task.apiCalls.cost)))))}`,
  ];
}

/** The search-only calls before the first edit of each task with an edit, sorted. */
function listSearchesBeforeEdit(tasks: readonly TaskWork[]): number[] {
  return sortNumbers(
    tasks.flatMap((task) =>
      task.searchOnlyCallsBeforeFirstEdit === undefined ? [] : [task.searchOnlyCallsBeforeFirstEdit],
    ),
  );
}

function sortNumbers(values: readonly number[]): number[] {
  return [...values].sort((first, second) => first - second);
}

/** The median of a sorted list, or `-` for an empty list. */
function formatMedian(sortedValues: readonly number[]): string {
  return sortedValues.length === 0 ? '-' : formatCount(findMedian(sortedValues));
}

function sumGroups(groups: readonly CallGroupWork[]): CallGroupWork {
  return groups.reduce((sum, group) => ({ callCount: sum.callCount + group.callCount, cost: sum.cost + group.cost }), {
    callCount: 0,
    cost: 0,
  });
}

/** The search-only calls before the first edit: the median and p90 of the tasks with an edit. */
function formatSearchesBeforeEdit(sortedCounts: readonly number[]): string {
  const title = 'Search-only calls before the first edit of a task:';
  if (sortedCounts.length === 0) return `${title} no task with an edit`;
  return `${title} median ${formatCount(findMedian(sortedCounts))} · p90 ${formatCount(findNearestRank(sortedCounts, P90_SHARE))} (tasks with an edit: ${formatCount(sortedCounts.length)})`;
}

/** The median of a sorted list that is not empty: the mean of the two middle values for an even number of values. */
function findMedian(sortedValues: readonly number[]): number {
  const middle = Math.floor(sortedValues.length / 2);
  const upper = sortedValues[middle] ?? 0;
  return sortedValues.length % 2 === 1 ? upper : ((sortedValues[middle - 1] ?? 0) + upper) / 2;
}

/** The value at the nearest rank `ceil(share × n)` of a sorted list that is not empty. */
function findNearestRank(sortedValues: readonly number[], share: number): number {
  return sortedValues[Math.max(Math.ceil(share * sortedValues.length), 1) - 1] ?? 0;
}

/** A part of a total as a percent with one decimal: `45.3%`. A total of 0 (a period without calls) gives `—`. */
function formatShare(part: number, total: number): string {
  if (total === 0) return '—';
  return `${((part / total) * 100).toFixed(1)}%`;
}

/** A count with the thousands separators: `5,452`; a fraction keeps one decimal: `4.5`. */
function formatCount(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 1 });
}
