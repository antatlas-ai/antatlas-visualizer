import { describe, expect, it } from 'vitest';
import { makeTaskCard } from '../src/make-task-card/index.ts';
import { readClaudeCodeSession } from '../src/measure-agent-work/read-claude-code-session.ts';
import {
  claudeCodeAnswer,
  claudeCodeCompactSummary,
  claudeCodeHookContext,
  claudeCodeMetaRecord,
  claudeCodePrompt,
  claudeCodeResult,
  claudeCodeSlashCommand,
  claudeCodeTaskCardRecord,
  claudeCodeTaskNotification,
  claudeCodeToolUse,
  claudeCodeUserText,
  EDIT_HOOK_REPORTS,
  REPO_CARD_RECORD,
  REPO_CARD_TEXT,
  SEARCH_HOOK_REPORT,
} from './support/agent-log-lines.ts';
import { findFeatureId, makeTaskCardReaders, makeTaskMap } from './support/task-card-map.ts';

const CWD = '/work/repo';

/** The time of the second `second` of the test session. */
function atSecond(second: number): string {
  return new Date(Date.UTC(2026, 11, 1, 10, 0, second)).toISOString();
}

/** The message ids of the API calls of each task. */
function listTaskCalls(lines: string[]): string[][] {
  return readClaudeCodeSession(lines).tasks.map((task) => task.apiCalls.map((apiCall) => apiCall.messageId));
}

describe('readClaudeCodeSession', () => {
  it('gives a task for each prompt, with the API calls up to the next prompt', () => {
    const session = readClaudeCodeSession([
      claudeCodePrompt({ text: 'Fix the tooltip', at: atSecond(0) }),
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(1) }),
      claudeCodeAnswer({ messageId: 'message-2', at: atSecond(2) }),
      claudeCodePrompt({ text: 'Now the legend', at: atSecond(3) }),
      claudeCodeAnswer({ messageId: 'message-3', at: atSecond(4) }),
    ]);
    expect(session.id).toBe('session-1');
    expect(session.tasks.map((task) => [task.prompt, task.startedAt])).toEqual([
      ['Fix the tooltip', Date.parse(atSecond(0))],
      ['Now the legend', Date.parse(atSecond(3))],
    ]);
    expect(session.tasks.map((task) => task.apiCalls.map((apiCall) => apiCall.messageId))).toEqual([
      ['message-1', 'message-2'],
      ['message-3'],
    ]);
  });

  it('gives one API call for each message id, with the tool calls of all of its lines', () => {
    const usage = { input: 2, cacheRead: 31_808, cacheWrite1h: 37_861, output: 327 };
    const lines = [
      claudeCodePrompt({ text: 'Read the plan', at: atSecond(0) }),
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(1), cwd: CWD, usage }),
      claudeCodeAnswer({
        messageId: 'message-1',
        at: atSecond(2),
        cwd: CWD,
        usage,
        parts: [claudeCodeToolUse('call-1', 'Read', { file_path: `${CWD}/docs/PLAN.md` })],
      }),
      claudeCodeResult({ id: 'call-1', output: 'The plan.', cwd: CWD, at: atSecond(3) }),
      claudeCodeAnswer({
        messageId: 'message-1',
        at: atSecond(4),
        cwd: CWD,
        usage,
        parts: [claudeCodeToolUse('call-2', 'Bash', { command: 'rg findTarget src' })],
      }),
    ];
    expect(readClaudeCodeSession(lines).tasks[0]?.apiCalls).toEqual([
      {
        messageId: 'message-1',
        model: 'claude-test',
        at: Date.parse(atSecond(1)),
        folder: CWD,
        usage: { input: 2, cacheRead: 31_808, cacheWrite5m: 0, cacheWrite1h: 37_861, output: 327 },
        toolCalls: [
          { id: 'call-1', tool: 'Read', input: { file_path: `${CWD}/docs/PLAN.md` } },
          { id: 'call-2', tool: 'Bash', input: { command: 'rg findTarget src' } },
        ],
      },
    ]);
  });

  it('counts each cache write as a write for 5 minutes when the usage has no cache times', () => {
    const lines = [
      claudeCodePrompt({ text: 'Run the tests', at: atSecond(0) }),
      claudeCodeAnswer({
        messageId: 'message-1',
        at: atSecond(1),
        usage: { input: 5, cacheRead: 100, cacheWrite5m: 40, cacheWrite1h: 60, output: 7 },
        hasCacheTimes: false,
      }),
    ];
    expect(readClaudeCodeSession(lines).tasks[0]?.apiCalls[0]?.usage).toEqual({
      input: 5,
      cacheRead: 100,
      cacheWrite5m: 100,
      cacheWrite1h: 0,
      output: 7,
    });
  });

  it('gives no API call for a message of the model <synthetic>', () => {
    const lines = [
      claudeCodePrompt({ text: 'Run the tests', at: atSecond(0) }),
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(1) }),
      claudeCodeAnswer({ messageId: 'message-2', at: atSecond(2), model: '<synthetic>' }),
    ];
    expect(listTaskCalls(lines)).toEqual([['message-1']]);
  });

  it('takes a list of text parts and a slash command as prompts', () => {
    const session = readClaudeCodeSession([
      claudeCodeSlashCommand('solo', 'qa S61a', atSecond(0)),
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(1) }),
      claudeCodePrompt({ text: ['Look at this:', 'the error'], at: atSecond(2) }),
      claudeCodeAnswer({ messageId: 'message-2', at: atSecond(3) }),
    ]);
    expect(session.tasks.map((task) => task.prompt)).toEqual([
      '<command-message>solo</command-message>\n<command-name>/solo</command-name>\n<command-args>qa S61a</command-args>',
      'Look at this:\nthe error',
    ]);
  });

  it('keeps the API calls after a message of the harness in the task of the prompt before it', () => {
    const lines = [
      claudeCodePrompt({ text: 'Build the stage', at: atSecond(0) }),
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(1) }),
      claudeCodeResult({ id: 'call-1', output: 'ok', cwd: CWD, at: atSecond(2) }),
      claudeCodeResult({ id: 'call-2', output: 'ok', cwd: CWD, at: atSecond(3), isTextList: true }),
      claudeCodeMetaRecord('Base directory for this skill: /skills/solo', atSecond(4)),
      claudeCodeCompactSummary(atSecond(5)),
      claudeCodeTaskNotification(atSecond(6)),
      claudeCodeUserText({ text: '<local-command-stdout>Set model to Opus</local-command-stdout>', at: atSecond(7) }),
      claudeCodeUserText({
        text: '<local-command-caveat>The command below was run…</local-command-caveat>',
        at: atSecond(8),
      }),
      claudeCodeUserText({ text: '[Request interrupted by user for tool use]', at: atSecond(9) }),
      claudeCodeUserText({ text: ['[Request interrupted by user]'], at: atSecond(10) }),
      claudeCodeAnswer({ messageId: 'message-2', at: atSecond(11) }),
    ];
    const session = readClaudeCodeSession(lines);
    expect(session.tasks.map((task) => task.prompt)).toEqual(['Build the stage']);
    expect(listTaskCalls(lines)).toEqual([['message-1', 'message-2']]);
  });

  it('gives no task for a prompt without an API call, and puts an API call before the first prompt in no task', () => {
    const lines = [
      claudeCodeAnswer({ messageId: 'message-0', at: atSecond(0) }),
      claudeCodeSlashCommand('clear', '', atSecond(1)),
      claudeCodePrompt({ text: 'Fix the tooltip', at: atSecond(2) }),
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(3) }),
      claudeCodePrompt({ text: 'Thanks', at: atSecond(4) }),
    ];
    const session = readClaudeCodeSession(lines);
    expect(session.tasks.map((task) => task.prompt)).toEqual(['Fix the tooltip']);
    expect(listTaskCalls(lines)).toEqual([['message-1']]);
  });

  it('gives nothing for a line that it cannot parse, and still reads the next lines', () => {
    const answerWithoutUsage = JSON.stringify({
      type: 'assistant',
      timestamp: atSecond(2),
      cwd: CWD,
      sessionId: 'session-1',
      message: { id: 'message-x', model: 'claude-test', content: [] },
    });
    const lines = [
      '',
      '{"type":"user","message":',
      JSON.stringify({ type: 'system', subtype: 'turn_duration', timestamp: atSecond(0), sessionId: 'session-1' }),
      claudeCodePrompt({ text: 'Fix the tooltip', at: 'yesterday' }),
      claudeCodePrompt({ text: 'Fix the legend', at: atSecond(1) }),
      answerWithoutUsage,
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(3) }),
    ];
    const session = readClaudeCodeSession(lines);
    expect(session.tasks.map((task) => task.prompt)).toEqual(['Fix the legend']);
    expect(listTaskCalls(lines)).toEqual([['message-1']]);
  });

  it('gives each report of `edit-hook` to the API call of its tool call, and no other context of a hook', () => {
    const report = EDIT_HOOK_REPORTS.twoFunctions;
    const edit = (id: string) => claudeCodeToolUse(id, 'Edit', { file_path: `${CWD}/src/a.ts` });
    const hookSuccess = JSON.stringify({
      type: 'attachment',
      attachment: { type: 'hook_success', hookName: 'PostToolUse:Edit', toolUseID: 'call-1', content: '' },
      timestamp: atSecond(2),
      sessionId: 'session-1',
    });
    const lines = [
      claudeCodePrompt({ text: 'Fix the report', at: atSecond(0) }),
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(1), parts: [edit('call-1')] }),
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(1), parts: [edit('call-2')] }),
      claudeCodeResult({ id: 'call-1', output: 'ok', cwd: CWD, at: atSecond(2) }),
      hookSuccess,
      claudeCodeHookContext({ toolUseId: 'call-1', text: report, at: atSecond(2) }),
      claudeCodeResult({ id: 'call-2', output: 'ok', cwd: CWD, at: atSecond(3) }),
      claudeCodeHookContext({ toolUseId: 'call-2', text: report, at: atSecond(3) }),
      // Another text of a hook after a tool call, a report of another hook, and a report for an unknown tool call.
      claudeCodeHookContext({ toolUseId: 'call-2', text: 'Run the linter.', at: atSecond(3) }),
      claudeCodeHookContext({ toolUseId: 'call-2', text: report, at: atSecond(3), hookName: 'UserPromptSubmit' }),
      claudeCodeHookContext({ toolUseId: 'call-9', text: report, at: atSecond(3) }),
      claudeCodeAnswer({ messageId: 'message-2', at: atSecond(4) }),
    ];
    const [firstCall, secondCall] = readClaudeCodeSession(lines).tasks[0]?.apiCalls ?? [];
    expect(firstCall?.hookReports).toEqual([report, report]);
    expect(secondCall).not.toHaveProperty('hookReports');
  });

  it('gives each report of `search-hook` to the API call of its tool call, apart from the reports of `edit-hook` (S63b)', () => {
    const editReport = EDIT_HOOK_REPORTS.twoFunctions;
    const lines = [
      claudeCodePrompt({ text: 'Find the reader', at: atSecond(0) }),
      claudeCodeAnswer({
        messageId: 'message-1',
        at: atSecond(1),
        parts: [
          claudeCodeToolUse('call-1', 'Grep', { pattern: 'readImpactReport' }),
          claudeCodeToolUse('call-2', 'Edit', { file_path: `${CWD}/src/a.ts` }),
        ],
      }),
      claudeCodeResult({ id: 'call-1', output: 'ok', cwd: CWD, at: atSecond(2) }),
      claudeCodeHookContext({
        toolUseId: 'call-1',
        text: SEARCH_HOOK_REPORT,
        at: atSecond(2),
        hookName: 'PostToolUse:Grep',
      }),
      claudeCodeResult({ id: 'call-2', output: 'ok', cwd: CWD, at: atSecond(3) }),
      claudeCodeHookContext({ toolUseId: 'call-2', text: editReport, at: atSecond(3) }),
      // A report of a search for an unknown tool call, and a report of a search of another hook.
      claudeCodeHookContext({
        toolUseId: 'call-9',
        text: SEARCH_HOOK_REPORT,
        at: atSecond(3),
        hookName: 'PostToolUse:Bash',
      }),
      claudeCodeHookContext({ toolUseId: 'call-1', text: SEARCH_HOOK_REPORT, at: atSecond(3), hookName: 'Stop' }),
    ];
    const [apiCall] = readClaudeCodeSession(lines).tasks[0]?.apiCalls ?? [];
    expect(apiCall?.searchHookReports).toEqual([SEARCH_HOOK_REPORT]);
    expect(apiCall?.hookReports).toEqual([editReport]);
  });

  it('reads the real record of a repo card of `session-hook`, and only a repo card of the hook at the start (S67c)', () => {
    const session = readClaudeCodeSession([
      REPO_CARD_RECORD,
      claudeCodePrompt({ text: 'Fix the report', at: '2026-12-07T13:46:40.069Z' }),
      claudeCodeAnswer({ messageId: 'message-1', at: '2026-12-07T13:46:43.565Z' }),
      // A card after a compaction: the record `hook_success` has the name with the source.
      claudeCodeHookContext({
        toolUseId: 'SessionStart',
        text: 'AntAtlas card of the repo\nMap: 1234567 of main',
        at: '2026-12-07T14:00:00.000Z',
        hookName: 'SessionStart:compact',
      }),
      // Another text of the hook at the start, a card of another hook, and the mark without the next line.
      claudeCodeHookContext({
        toolUseId: 'SessionStart',
        text: 'Read the notes.',
        at: atSecond(1),
        hookName: 'SessionStart',
      }),
      claudeCodeHookContext({
        toolUseId: 'call-1',
        text: REPO_CARD_TEXT,
        at: atSecond(1),
        hookName: 'PostToolUse:Edit',
      }),
      claudeCodeHookContext({
        toolUseId: 'SessionStart',
        text: 'AntAtlas card of the repo',
        at: atSecond(1),
        hookName: 'SessionStart',
      }),
    ]);
    expect(session.repoCards).toEqual([
      { at: Date.parse('2026-12-07T13:46:38.615Z'), byteCount: 1474 },
      { at: Date.parse('2026-12-07T14:00:00.000Z'), byteCount: 46 },
    ]);
    expect(session.tasks.map((task) => task.prompt)).toEqual(['Fix the report']);
  });

  it('gives the card of `prompt-hook` to the task of its prompt, with the real output of makeTaskCard (S68e)', () => {
    const map = makeTaskMap();
    const cardText = makeTaskCard({
      map,
      selection: { featureIds: [findFeatureId(map, 'Build the map')], way: 'name' },
      readers: makeTaskCardReaders(),
    });
    const session = readClaudeCodeSession([
      claudeCodePrompt({ text: 'Fix the build of the map', at: '2026-12-07T18:25:14.798Z' }),
      // The voice prompt of another hook before the prompt: not a card of the task.
      claudeCodeHookContext({
        toolUseId: 'hook-1',
        text: '\n# Voice prompt\n',
        at: atSecond(1),
        hookName: 'UserPromptSubmit',
      }),
      claudeCodeTaskCardRecord(cardText, '2026-12-07T18:25:15.296Z'),
      claudeCodeAnswer({ messageId: 'message-1', at: '2026-12-07T18:25:18.000Z' }),
      claudeCodePrompt({ text: 'Now the page', at: '2026-12-07T18:30:00.000Z' }),
      // The mark without the next line, and the card of the task from another hook: no card.
      claudeCodeTaskCardRecord('AntAtlas card of the task', '2026-12-07T18:30:00.100Z'),
      claudeCodeHookContext({ toolUseId: 'call-1', text: cardText, at: atSecond(2) }),
      claudeCodeAnswer({ messageId: 'message-2', at: '2026-12-07T18:30:03.000Z' }),
    ]);
    expect(session.tasks.map((task) => task.taskCard)).toEqual([
      { byteCount: Buffer.byteLength(cardText, 'utf8') },
      undefined,
    ]);
  });

  it('gives no card of a task before the first prompt (S68e)', () => {
    const session = readClaudeCodeSession([
      claudeCodeTaskCardRecord('AntAtlas card of the task\nMap: abcdef0 of main', atSecond(0)),
      claudeCodePrompt({ text: 'Fix the tooltip', at: atSecond(1) }),
      claudeCodeAnswer({ messageId: 'message-1', at: atSecond(2) }),
    ]);
    expect(session.tasks[0]?.taskCard).toBeUndefined();
  });

  it('gives a session without a task for a log without a prompt', () => {
    expect(readClaudeCodeSession([claudeCodeAnswer({ messageId: 'message-1', at: atSecond(0) })])).toEqual({
      id: 'session-1',
      tasks: [],
    });
  });
});
