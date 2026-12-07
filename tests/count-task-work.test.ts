import { describe, expect, it } from 'vitest';
import {
  type AgentTask,
  countRepoCardWork,
  countTaskWork,
  selectPromptHookDecisions,
} from '../src/measure-agent-work/index.ts';
import { readClaudeCodeSession } from '../src/measure-agent-work/read-claude-code-session.ts';
import {
  type ClaudeCodeUsage,
  claudeCodeAnswer,
  claudeCodeHookContext,
  claudeCodePrompt,
  claudeCodeTaskCardRecord,
  claudeCodeToolUse,
  EDIT_HOOK_REPORTS,
  REPO_CARD_RECORD,
  REPO_CARD_TEXT,
  SEARCH_HOOK_REPORT,
} from './support/agent-log-lines.ts';

/** The time of the second `second` of the test session. */
function atSecond(second: number): string {
  return new Date(Date.UTC(2026, 11, 1, 10, 0, second)).toISOString();
}

/** One tool call of an answer: the tool and its input. */
type TestToolCall = [tool: string, input: Record<string, unknown>];

/**
 * One answer of the task: its tool calls, its usage (default: 100 input tokens, cost 100), and the reports of
 * `edit-hook` after its first tool call (S61d).
 */
interface TestAnswer {
  toolCalls?: TestToolCall[];
  usage?: Partial<ClaudeCodeUsage>;
  hookReports?: string[];
}

/** A task with one prompt and an answer at each second from the second 1, read from the lines of a log. */
function makeTask(answers: TestAnswer[]): AgentTask {
  const lines = [
    claudeCodePrompt({ text: 'Fix the tooltip', at: atSecond(0) }),
    ...answers.flatMap((answer, index) => [
      claudeCodeAnswer({
        messageId: `message-${index + 1}`,
        at: atSecond(index + 1),
        usage: answer.usage ?? { input: 100 },
        parts: (answer.toolCalls ?? []).map(([tool, input], callIndex) =>
          claudeCodeToolUse(`call-${index + 1}-${callIndex + 1}`, tool, input),
        ),
      }),
      ...(answer.hookReports ?? []).map((text) =>
        claudeCodeHookContext({ toolUseId: `call-${index + 1}-1`, text, at: atSecond(index + 1) }),
      ),
    ]),
  ];
  const [task] = readClaudeCodeSession(lines).tasks;
  if (!task) throw new Error('no task');
  return task;
}

const SEARCH: TestToolCall = ['Grep', { pattern: 'tooltip' }];
const EDIT: TestToolCall = ['Edit', { file_path: '/work/repo/src/a.ts', old_string: 'a', new_string: 'b' }];

describe('countTaskWork', () => {
  it('estimates the cost of each kind of token with the price ratios', () => {
    const work = countTaskWork(
      makeTask([
        { usage: { input: 10, cacheRead: 1000, cacheWrite5m: 100, cacheWrite1h: 50, output: 20 } },
        { usage: { input: 1 } },
      ]),
      {},
    );
    expect(work.tokenCosts).toEqual({ input: 11, cacheRead: 100, cacheWrite: 225, output: 100 });
    expect(work.apiCalls).toEqual({ callCount: 2, cost: 436 });
  });

  it('counts a search-only call only when each tool call of the answer searches or reads the code', () => {
    const bash = (command: unknown): TestToolCall => ['Bash', { command }];
    const searchOnlyAnswers: TestAnswer[] = [
      { toolCalls: [['Read', { file_path: '/work/repo/src/a.ts' }]] },
      { toolCalls: [SEARCH, ['Glob', { pattern: '**/*.ts' }]] },
      { toolCalls: [bash('rg -n tooltip src')] },
      { toolCalls: [bash("sed -n '1,20p' src/a.ts")] },
      { toolCalls: [bash('git log --oneline -5')] },
      { toolCalls: [bash('cd "/work/my repo" && git diff HEAD~1 -- src/a.ts')] },
      { toolCalls: [bash('git show HEAD:src/a.ts'), bash('git status --short'), bash('git blame src/a.ts')] },
    ];
    const otherAnswers: TestAnswer[] = [
      {},
      { toolCalls: [bash('npm install')] },
      { toolCalls: [bash('git commit -m "a git log"')] },
      { toolCalls: [SEARCH, EDIT] },
      { toolCalls: [SEARCH, bash('npm run build')] },
      { toolCalls: [bash(['rg', 'tooltip'])] },
      { toolCalls: [['Agent', { prompt: 'Find the tooltip' }]] },
    ];
    const work = countTaskWork(makeTask([...searchOnlyAnswers, ...otherAnswers]), {});
    expect(work.searchOnlyCalls).toEqual({ callCount: searchOnlyAnswers.length, cost: 100 * searchOnlyAnswers.length });
    expect(work.apiCalls.callCount).toBe(searchOnlyAnswers.length + otherAnswers.length);
  });

  it('counts the edit calls and the test-run calls; one API call can be in the two groups', () => {
    const work = countTaskWork(
      makeTask([
        { toolCalls: [EDIT] },
        { toolCalls: [['MultiEdit', { file_path: 'a.ts', edits: [] }]] },
        { toolCalls: [['Write', { file_path: 'a.ts', content: '' }]] },
        { toolCalls: [['NotebookEdit', { notebook_path: 'a.ipynb' }]] },
        { toolCalls: [['Bash', { command: 'npm test' }]] },
        { toolCalls: [['Bash', { command: 'npx vitest run tests/a.test.ts' }]] },
        { toolCalls: [EDIT, ['Bash', { command: 'cd /work/repo && scripts/gate.sh' }]] },
        { toolCalls: [['Bash', { command: 'npm install' }]] },
      ]),
      {},
    );
    expect(work.editCalls).toEqual({ callCount: 5, cost: 500 });
    expect(work.testRunCalls).toEqual({ callCount: 3, cost: 300 });
  });

  it('counts the search-only calls before the first edit; a task without an edit has no count', () => {
    const withEdit = makeTask([
      { toolCalls: [SEARCH] },
      {},
      { toolCalls: [SEARCH] },
      { toolCalls: [EDIT] },
      { toolCalls: [SEARCH] },
      { toolCalls: [EDIT] },
    ]);
    expect(countTaskWork(withEdit, {}).searchOnlyCallsBeforeFirstEdit).toBe(2);
    const editFirst = makeTask([{ toolCalls: [EDIT] }, { toolCalls: [SEARCH] }]);
    expect(countTaskWork(editFirst, {}).searchOnlyCallsBeforeFirstEdit).toBe(0);
    const withoutEdit = countTaskWork(makeTask([{ toolCalls: [SEARCH] }, {}]), {});
    expect(withoutEdit).not.toHaveProperty('searchOnlyCallsBeforeFirstEdit');
  });

  it('counts only the API calls at or after `since` and before `until`', () => {
    // The answers are at the seconds 1 to 5: a search, a search, an edit, a search, an edit.
    const task = makeTask([
      { toolCalls: [SEARCH] },
      { toolCalls: [SEARCH] },
      { toolCalls: [EDIT] },
      { toolCalls: [SEARCH] },
      { toolCalls: [EDIT] },
    ]);
    const fromSecond2 = countTaskWork(task, { since: Date.parse(atSecond(2)) });
    expect(fromSecond2.apiCalls.callCount).toBe(4);
    expect(fromSecond2.searchOnlyCallsBeforeFirstEdit).toBe(1);
    const beforeSecond3 = countTaskWork(task, { until: Date.parse(atSecond(3)) });
    expect(beforeSecond3.apiCalls.callCount).toBe(2);
    expect(beforeSecond3).not.toHaveProperty('searchOnlyCallsBeforeFirstEdit');
    const onlySecond4 = countTaskWork(task, { since: Date.parse(atSecond(4)), until: Date.parse(atSecond(5)) });
    expect(onlySecond4.apiCalls.callCount).toBe(1);
    expect(onlySecond4.searchOnlyCalls.callCount).toBe(1);
    expect(countTaskWork(task, { since: Date.parse(atSecond(6)) }).apiCalls).toEqual({ callCount: 0, cost: 0 });
  });

  describe('the reports of `edit-hook` and the misses after them (S61d)', () => {
    // The names of `twoFunctions`: `formatWorkReport`, `tokenCost`, and the caller `runWorkMeter`; with a test file.
    const REPORT_WITH_TESTS = EDIT_HOOK_REPORTS.twoFunctions;
    // The name of `topLevelCaller`: `runWorkMeter`; no test file.
    const REPORT_WITHOUT_TESTS = EDIT_HOOK_REPORTS.topLevelCaller;
    const grep = (pattern: string): TestToolCall => ['Grep', { pattern }];
    const bash = (command: string): TestToolCall => ['Bash', { command }];

    it('counts the reports, and the searches for a reported name only in the later API calls', () => {
      const work = countTaskWork(
        makeTask([
          { toolCalls: [grep('tokenCost')] },
          // The search of the API call with the edit comes before the report: it is not a miss.
          { toolCalls: [EDIT, grep('formatWorkReport')], hookReports: [REPORT_WITH_TESTS] },
          { toolCalls: [grep('tokenCost'), grep('runWorkMeter\\(')] },
          { toolCalls: [EDIT], hookReports: [REPORT_WITHOUT_TESTS, REPORT_WITHOUT_TESTS] },
        ]),
        {},
      );
      expect(work.hookReports).toBe(3);
      expect(work.reportedNameSearches).toBe(2);
    });

    it('counts a `Grep` or a search of a `Bash` command whose pattern has a reported name as a word', () => {
      const misses: TestToolCall[] = [
        grep('function formatWorkReport'),
        grep('\\.tokenCost\\b'),
        bash('rg -n "runWorkMeter|readMapFile" src bin'),
        bash('cd /work/repo && grep -rn tokenCost src | head -5'),
        bash('git grep -n formatWorkReport'),
      ];
      const others: TestToolCall[] = [
        grep('formatWorkReports'),
        grep('myTokenCost'),
        ['Glob', { pattern: '**/formatWorkReport*' }],
        ['Read', { file_path: '/work/repo/src/tokenCost.ts' }],
        bash("sed -n '/formatWorkReport/,+5p' src/a.ts"),
        bash('cat src/tokenCost.ts'),
        bash('rg --files src'),
        ['Agent', { prompt: 'Find formatWorkReport' }],
      ];
      const work = countTaskWork(
        makeTask([{ toolCalls: [EDIT], hookReports: [REPORT_WITH_TESTS] }, { toolCalls: [...misses, ...others] }]),
        {},
      );
      expect(work.reportedNameSearches).toBe(misses.length);
    });

    it('counts a full test run after a report with tests; not a run of a part of the tests and not the gate', () => {
      const fullRuns: TestToolCall[] = [
        bash('npm test'),
        bash('npx vitest run'),
        bash('vitest run --reporter=dot 2>&1 | tail -20'),
        bash('cd /work/repo && npm test -- --run > /tmp/test.log'),
      ];
      const otherRuns: TestToolCall[] = [
        bash('npx vitest run tests/count-task-work.test.ts'),
        bash('npm test -- tests/a.test.ts'),
        bash('scripts/gate.sh'),
        bash('npm run lint'),
        bash('echo "npm test"'),
      ];
      const afterReport = countTaskWork(
        makeTask([
          { toolCalls: [bash('npm test')] },
          { toolCalls: [EDIT, bash('npm test')], hookReports: [REPORT_WITH_TESTS] },
          { toolCalls: [...fullRuns, ...otherRuns] },
        ]),
        {},
      );
      expect(afterReport.fullTestRunsAfterReport).toBe(fullRuns.length);
      const afterReportWithoutTests = countTaskWork(
        makeTask([{ toolCalls: [EDIT], hookReports: [REPORT_WITHOUT_TESTS] }, { toolCalls: fullRuns }]),
        {},
      );
      expect(afterReportWithoutTests.fullTestRunsAfterReport).toBe(0);
    });

    it('counts only the reports and the misses in the period', () => {
      // A report at the second 1, the misses at the seconds 2 and 3.
      const task = makeTask([
        { toolCalls: [EDIT], hookReports: [REPORT_WITH_TESTS] },
        { toolCalls: [grep('tokenCost'), bash('npm test')] },
        { toolCalls: [grep('runWorkMeter')] },
      ]);
      expect(countTaskWork(task, { until: Date.parse(atSecond(3)) })).toMatchObject({
        hookReports: 1,
        reportedNameSearches: 1,
        fullTestRunsAfterReport: 1,
      });
      expect(countTaskWork(task, { since: Date.parse(atSecond(2)) })).toMatchObject({
        hookReports: 0,
        reportedNameSearches: 0,
        fullTestRunsAfterReport: 0,
      });
    });
  });

  it('counts the reports of `search-hook` in the period apart from the reports of `edit-hook` (S63b)', () => {
    const task = makeTask([
      { toolCalls: [SEARCH], hookReports: [SEARCH_HOOK_REPORT] },
      { toolCalls: [SEARCH, EDIT], hookReports: [SEARCH_HOOK_REPORT, EDIT_HOOK_REPORTS.topLevelCaller] },
    ]);
    expect(countTaskWork(task, {})).toMatchObject({ searchHookReports: 2, hookReports: 1 });
    expect(countTaskWork(task, { until: Date.parse(atSecond(2)) })).toMatchObject({
      searchHookReports: 1,
      hookReports: 0,
    });
  });

  describe('countRepoCardWork (S67c)', () => {
    const cardAt = (second: number, text = 'AntAtlas card of the repo\nMap: 1234567 of main') =>
      claudeCodeHookContext({ toolUseId: 'SessionStart', text, at: atSecond(second), hookName: 'SessionStart' });
    const answerAt = (second: number) =>
      claudeCodeAnswer({ messageId: `message-${second}`, at: atSecond(second), usage: { input: 100 }, parts: [] });

    it('counts the API calls after each card up to the next card, in the period, and the estimated cost', () => {
      const session = readClaudeCodeSession([
        cardAt(0, REPO_CARD_TEXT),
        claudeCodePrompt({ text: 'Fix the report', at: atSecond(1) }),
        answerAt(2),
        answerAt(3),
        answerAt(4),
        // A compaction: a new card, and the next API calls read it.
        cardAt(5, `AntAtlas card of the repo\n${'x'.repeat(374)}`),
        claudeCodePrompt({ text: 'Go on', at: atSecond(6) }),
        answerAt(7),
      ]);
      // 1,474 bytes → 368.5 tokens × (1.25 + 0.1 × 3); 400 bytes → 100 tokens × (1.25 + 0.1 × 1).
      const all = countRepoCardWork(session, {});
      expect(all.map(({ byteCount, laterApiCallCount }) => [byteCount, laterApiCallCount])).toEqual([
        [1474, 3],
        [400, 1],
      ]);
      expect(all[0]?.cost).toBeCloseTo(368.5 * 1.55);
      expect(all[1]?.cost).toBeCloseTo(100 * 1.35);
      // Only the API calls in the period count; a card before the period does not count.
      const partOfPeriod = countRepoCardWork(session, { until: Date.parse(atSecond(3)) });
      expect(partOfPeriod.map(({ byteCount, laterApiCallCount }) => [byteCount, laterApiCallCount])).toEqual([
        [1474, 1],
      ]);
      expect(partOfPeriod[0]?.cost).toBeCloseTo(368.5 * 1.35);
      expect(countRepoCardWork(session, { since: Date.parse(atSecond(1)) }).map((card) => card.byteCount)).toEqual([
        400,
      ]);
    });

    it('reads the real record of a repo card: 1,474 bytes and no later API call', () => {
      const [card] = countRepoCardWork(readClaudeCodeSession([REPO_CARD_RECORD]), {});
      expect(card).toEqual({ byteCount: 1474, laterApiCallCount: 0, cost: 368.5 * 1.25 });
    });

    it('gives an empty list for a session without a card', () => {
      const session = readClaudeCodeSession([claudeCodePrompt({ text: 'Fix', at: atSecond(0) }), answerAt(1)]);
      expect(countRepoCardWork(session, {})).toEqual([]);
    });
  });

  it('gives hasCard only to the task whose prompt holds the card of a feature (S62e)', () => {
    const card = ['AntAtlas card of the feature «Agent work meter»', 'Path: Agent work meter', 'Description: x'];
    const { tasks } = readClaudeCodeSession([
      claudeCodePrompt({ text: ['Fix the report.', '', ...card].join('\n'), at: atSecond(0) }),
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(1), usage: { input: 100 }, parts: [] }),
      claudeCodePrompt({ text: 'Now add a test.', at: atSecond(2) }),
      claudeCodeAnswer({ messageId: 'message-2', at: atSecond(3), usage: { input: 100 }, parts: [] }),
      claudeCodePrompt({ text: 'Tell me about «AntAtlas card of the feature «…»».', at: atSecond(4) }),
      claudeCodeAnswer({ messageId: 'message-3', at: atSecond(5), usage: { input: 100 }, parts: [] }),
    ]);
    expect(tasks.map((task) => countTaskWork(task, {}).hasCard)).toEqual([true, false, false]);
  });

  it('gives the card of `prompt-hook` with its estimated cost, and hasCard, to the task of its prompt (S68e)', () => {
    const cardText = `AntAtlas card of the task\n${'x'.repeat(374)}`;
    const answer = (second: number) =>
      claudeCodeAnswer({ messageId: `message-${second}`, at: atSecond(second), usage: { input: 100 }, parts: [] });
    const { tasks } = readClaudeCodeSession([
      claudeCodePrompt({ text: 'Fix the report of the meter', at: atSecond(0) }),
      claudeCodeTaskCardRecord(cardText, atSecond(1)),
      answer(2),
      answer(3),
      answer(4),
      claudeCodePrompt({ text: 'Now add a test.', at: atSecond(5) }),
      answer(6),
    ]);
    const [withCard, withoutCard] = tasks.map((task) => countTaskWork(task, {}));
    // 400 bytes → 100 tokens × (1.25 + 0.1 × 3).
    expect(withCard?.taskCard?.byteCount).toBe(400);
    expect(withCard?.taskCard?.cost).toBeCloseTo(100 * 1.55);
    expect(withCard?.hasCard).toBe(true);
    expect(withoutCard?.taskCard).toBeUndefined();
    expect(withoutCard?.hasCard).toBe(false);
    // Only the API calls in the period count.
    const [partOfPeriod] = tasks.map((task) => countTaskWork(task, { since: Date.parse(atSecond(4)) }));
    expect(partOfPeriod?.taskCard?.cost).toBeCloseTo(100 * 1.35);
  });

  it('selects the decisions of `prompt-hook` in the period (S68e)', () => {
    const decisions = [0, 1, 2].map((second) => ({ at: Date.parse(atSecond(second)), reason: `reason ${second}` }));
    expect(
      selectPromptHookDecisions(decisions, { since: Date.parse(atSecond(1)), until: Date.parse(atSecond(2)) }),
    ).toEqual([decisions[1]]);
  });
});
