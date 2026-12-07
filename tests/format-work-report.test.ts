import { describe, expect, it } from 'vitest';
import { formatWorkReport, type TaskWork } from '../src/measure-agent-work/index.ts';

/** The work of a task with `callCount` API calls of the cost 10 each: all of the cost is cache read. */
function makeTaskWork(options: {
  callCount: number;
  searchOnlyCount?: number;
  editCount?: number;
  testRunCount?: number;
  searchesBeforeEdit?: number;
  hookReports?: number;
  searchHookReports?: number;
  reportedNameSearches?: number;
  fullTestRunsAfterReport?: number;
  hasCard?: boolean;
  taskCard?: TaskWork['taskCard'];
}): TaskWork {
  const group = (callCount: number) => ({ callCount, cost: callCount * 10 });
  return {
    apiCalls: group(options.callCount),
    searchOnlyCalls: group(options.searchOnlyCount ?? 0),
    editCalls: group(options.editCount ?? 0),
    testRunCalls: group(options.testRunCount ?? 0),
    tokenCosts: { input: 0, cacheRead: options.callCount * 10, cacheWrite: 0, output: 0 },
    ...(options.searchesBeforeEdit === undefined ? {} : { searchOnlyCallsBeforeFirstEdit: options.searchesBeforeEdit }),
    hookReports: options.hookReports ?? 0,
    searchHookReports: options.searchHookReports ?? 0,
    reportedNameSearches: options.reportedNameSearches ?? 0,
    fullTestRunsAfterReport: options.fullTestRunsAfterReport ?? 0,
    hasCard: options.hasCard ?? false,
    ...(options.taskCard === undefined ? {} : { taskCard: options.taskCard }),
  };
}

describe('formatWorkReport', () => {
  it('gives «—» and no NaN for a period without calls', () => {
    const report = formatWorkReport([]);
    expect(report).not.toContain('NaN');
    expect(report).toContain('—');
  });

  it('tells the counts and the shares of the cost and of the calls, only for the tasks with an API call', () => {
    const report = formatWorkReport([
      {
        id: 'session-a',
        tasks: [
          makeTaskWork({
            callCount: 600,
            searchOnlyCount: 300,
            editCount: 60,
            testRunCount: 30,
            searchesBeforeEdit: 3,
            hookReports: 4,
            reportedNameSearches: 2,
            fullTestRunsAfterReport: 1,
            searchHookReports: 3,
          }),
          makeTaskWork({ callCount: 0, hookReports: 9, searchHookReports: 9 }),
        ],
      },
      {
        id: 'session-a',
        isSubagent: true,
        tasks: [makeTaskWork({ callCount: 400, searchOnlyCount: 153, searchesBeforeEdit: 5, hookReports: 1 })],
      },
      { id: 'session-c', isSubagent: true, tasks: [makeTaskWork({ callCount: 0 })] },
    ]);
    expect(report).toBe(
      [
        'Sessions: 2 (subagents: 1) · tasks: 2 · API calls: 1,000',
        'The estimated cost: 10,000 (the unit is the price of one input token)',
        'The cost by token: cache read 100.0% · cache write 0.0% · output 0.0% · input 0.0%',
        'Search-only calls: 45.3% of the cost · 45.3% of the calls (calls: 453)',
        'Edit calls: 6.0% of the cost (calls: 60)',
        'Test-run calls: 3.0% of the cost (calls: 30)',
        'Search-only calls before the first edit of a task: median 4 · p90 5 (tasks with an edit: 2)',
        'Hook reports: 5 (tasks with a report: 2)',
        'Searches for a reported name: 2',
        'Full test runs after a report with tests: 1',
        'Search hook reports: 3 (tasks with a report: 1)',
        'Repo cards: 0',
        'Tasks with a card: 0',
        'Task cards: 0',
        'The selection by the model: 0',
        'Prompts without a task card: 0',
      ].join('\n'),
    );
  });

  describe('the repo cards (S67c)', () => {
    /** The lines of the block of the repo cards. */
    const repoCardBlockOf = (sessions: Parameters<typeof formatWorkReport>[0]) => {
      const lines = formatWorkReport(sessions).split('\n');
      const start = lines.findIndex((line) => line.startsWith('Repo cards:'));
      const end = lines.findIndex((line) => line.startsWith('Tasks with a card'));
      return lines.slice(start, end);
    };

    it('tells the number, the median and the largest size, and the cost as a part of the sessions with a card', () => {
      expect(
        repoCardBlockOf([
          {
            id: 'session-a',
            tasks: [makeTaskWork({ callCount: 100 })],
            repoCards: [
              { byteCount: 1474, laterApiCallCount: 3, cost: 571.175 },
              { byteCount: 400, laterApiCallCount: 1, cost: 135 },
            ],
          },
          { id: 'session-b', tasks: [makeTaskWork({ callCount: 100 })], repoCards: [] },
          {
            id: 'session-c',
            tasks: [makeTaskWork({ callCount: 100 })],
            repoCards: [{ byteCount: 1108, laterApiCallCount: 0, cost: 346.25 }],
          },
          // A session without an API call in the period does not count, also with a card.
          {
            id: 'session-d',
            tasks: [makeTaskWork({ callCount: 0 })],
            repoCards: [{ byteCount: 9000, laterApiCallCount: 0, cost: 1 }],
          },
        ]),
      ).toEqual([
        'Repo cards: 3 (sessions with a card: 2)',
        'The size of a repo card: median 1,108 bytes · largest 1,474 bytes',
        'The estimated cost of the repo cards: 1,052 (52.6% of the cost of these sessions)',
      ]);
    });

    it('has one line without a card', () => {
      expect(repoCardBlockOf([{ id: 'session-a', tasks: [makeTaskWork({ callCount: 1 })] }])).toEqual([
        'Repo cards: 0',
      ]);
    });
  });

  it('gives the median and the nearest-rank p90 of the search-only calls before the first edit', () => {
    const reportOf = (counts: (number | undefined)[]) =>
      formatWorkReport([
        { id: 'session-a', tasks: counts.map((count) => makeTaskWork({ callCount: 1, searchesBeforeEdit: count })) },
      ])
        .split('\n')
        .find((line) => line.startsWith('Search-only calls before the first edit'));
    // 1 to 10, in another order, and a task without an edit: p90 is the 9th value of 10.
    expect(reportOf([10, 3, 1, 9, 2, 8, 4, undefined, 7, 5, 6])).toBe(
      'Search-only calls before the first edit of a task: median 5.5 · p90 9 (tasks with an edit: 10)',
    );
    // 11 values: p90 is the 10th value.
    expect(reportOf([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toBe(
      'Search-only calls before the first edit of a task: median 5 · p90 9 (tasks with an edit: 11)',
    );
    expect(reportOf([undefined, undefined])).toBe(
      'Search-only calls before the first edit of a task: no task with an edit',
    );
  });

  describe('the tasks with a card (S62e)', () => {
    /** The lines of the comparison: from the line that starts with `Tasks with a card` to the task cards. */
    const cardBlockOf = (tasks: TaskWork[]) => {
      const lines = formatWorkReport([{ id: 'session-a', tasks }]).split('\n');
      return lines.slice(
        lines.findIndex((line) => line.startsWith('Tasks with a card')),
        lines.findIndex((line) => line.startsWith('Task cards:')),
      );
    };

    it('shows the two groups side by side: the count, the searches before the edit, the API calls and the cost', () => {
      expect(
        cardBlockOf([
          makeTaskWork({ callCount: 4, searchesBeforeEdit: 1, hasCard: true }),
          makeTaskWork({ callCount: 6, searchesBeforeEdit: 2, hasCard: true }),
          makeTaskWork({ callCount: 0, hasCard: true }),
          makeTaskWork({ callCount: 10, searchesBeforeEdit: 5 }),
          makeTaskWork({ callCount: 20, searchesBeforeEdit: 9 }),
          makeTaskWork({ callCount: 30 }),
        ]),
      ).toEqual([
        'Tasks with a card / without a card: 2 / 3',
        'Search-only calls before the first edit: median 1.5 / 7 · p90 2 / 9 (tasks with an edit: 2 / 2)',
        'API calls of a task: median 5 / 20',
        'The estimated cost of a task: median 50 / 200',
      ]);
    });

    it('shows - for a group without a task or without an edit', () => {
      expect(cardBlockOf([makeTaskWork({ callCount: 3, hasCard: true })])).toEqual([
        'Tasks with a card / without a card: 1 / 0',
        'Search-only calls before the first edit: median - / - · p90 - / - (tasks with an edit: 0 / 0)',
        'API calls of a task: median 3 / -',
        'The estimated cost of a task: median 30 / -',
      ]);
    });

    it('has one line without a task with a card in the period', () => {
      expect(
        cardBlockOf([makeTaskWork({ callCount: 0, hasCard: true }), makeTaskWork({ callCount: 2, editCount: 1 })]),
      ).toEqual(['Tasks with a card: 0']);
    });
  });

  describe('the task cards of `prompt-hook` (S68e)', () => {
    /** The lines from the line that starts with `Task cards:` to the end. */
    const taskCardBlockOf = (tasks: TaskWork[], decisions: Parameters<typeof formatWorkReport>[1] = []) => {
      const lines = formatWorkReport([{ id: 'session-a', tasks }], decisions).split('\n');
      return lines.slice(lines.findIndex((line) => line.startsWith('Task cards:')));
    };

    it('tells the number, the median and the largest size, the cost, the model and the reasons without a card', () => {
      const at = Date.parse('2026-12-07T17:30:00Z');
      expect(
        taskCardBlockOf(
          [
            makeTaskWork({ callCount: 4, hasCard: true, taskCard: { byteCount: 7351, cost: 23.89 } }),
            makeTaskWork({ callCount: 6, hasCard: true, taskCard: { byteCount: 296, cost: 9.6 } }),
            makeTaskWork({ callCount: 1, hasCard: true, taskCard: { byteCount: 2708, cost: 8.8 } }),
            // A task without an API call in the period does not count, also with a card.
            makeTaskWork({ callCount: 0, hasCard: true, taskCard: { byteCount: 9000, cost: 1 } }),
            makeTaskWork({ callCount: 10 }),
          ],
          [
            { at, modelMilliseconds: 4201 },
            { at, modelMilliseconds: 3878 },
            { at, modelMilliseconds: 2875, reason: 'the model selected no feature of the map' },
            { at },
            { at, reason: 'the text has fewer than 3 words' },
            { at, reason: 'a message of an agent, not of the user' },
            { at, reason: 'the text has fewer than 3 words' },
          ],
        ),
      ).toEqual([
        'Task cards: 3 (median 2,708 bytes · largest 7,351 bytes)',
        'The estimated cost of the task cards: 42 (38.4% of the cost of these tasks)',
        'The selection by the model: 3 · median 3.9 s',
        'Prompts without a task card: 4 (the text has fewer than 3 words: 2 · a message of an agent, not of the user: 1 · the model selected no feature of the map: 1)',
      ]);
    });

    it('has one line for each part without a card and without a decision', () => {
      expect(taskCardBlockOf([makeTaskWork({ callCount: 2 })])).toEqual([
        'Task cards: 0',
        'The selection by the model: 0',
        'Prompts without a task card: 0',
      ]);
    });
  });
});
