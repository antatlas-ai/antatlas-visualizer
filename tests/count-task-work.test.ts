import { describe, expect, it } from 'vitest';
import { type AgentTask, countTaskWork } from '../src/measure-agent-work/index.ts';
import { readClaudeCodeSession } from '../src/measure-agent-work/read-claude-code-session.ts';
import {
  type ClaudeCodeUsage,
  claudeCodeAnswer,
  claudeCodePrompt,
  claudeCodeToolUse,
} from './support/agent-log-lines.ts';

/** The time of the second `second` of the test session. */
function atSecond(second: number): string {
  return new Date(Date.UTC(2026, 11, 1, 10, 0, second)).toISOString();
}

/** One tool call of an answer: the tool and its input. */
type TestToolCall = [tool: string, input: Record<string, unknown>];

/** One answer of the task: its tool calls, and its usage (default: 100 input tokens, cost 100). */
interface TestAnswer {
  toolCalls?: TestToolCall[];
  usage?: Partial<ClaudeCodeUsage>;
}

/** A task with one prompt and an answer at each second from the second 1, read from the lines of a log. */
function makeTask(answers: TestAnswer[]): AgentTask {
  const lines = [
    claudeCodePrompt({ text: 'Fix the tooltip', at: atSecond(0) }),
    ...answers.map((answer, index) =>
      claudeCodeAnswer({
        messageId: `message-${index + 1}`,
        at: atSecond(index + 1),
        usage: answer.usage ?? { input: 100 },
        parts: (answer.toolCalls ?? []).map(([tool, input], callIndex) =>
          claudeCodeToolUse(`call-${index + 1}-${callIndex + 1}`, tool, input),
        ),
      }),
    ),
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
});
