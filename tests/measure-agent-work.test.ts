import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readClaudeCodeSessions } from '../src/measure-agent-work/index.ts';
import {
  claudeCodeAnswer,
  claudeCodePrompt,
  claudeCodeSlashCommand,
  claudeCodeUserText,
} from './support/agent-log-lines.ts';

const REPO = '/work/repo';

describe('readClaudeCodeSessions', () => {
  let logFolder: string;
  let projectFolder: string;

  beforeEach(() => {
    logFolder = mkdtempSync(join(tmpdir(), 'antatlas-claude-logs-'));
    projectFolder = join(logFolder, '-work-repo');
    mkdirSync(join(projectFolder, 'session-a', 'subagents'), { recursive: true });
  });

  afterEach(() => {
    rmSync(logFolder, { recursive: true, force: true });
  });

  function writeLog(path: string, lines: string[]): void {
    writeFileSync(join(projectFolder, path), `${lines.join('\n')}\n`);
  }

  it('gives the sessions with a task in the order of their first task; the log of a subagent is a session', () => {
    writeLog('session-a.jsonl', [
      claudeCodePrompt({ text: 'The later session', at: '2026-12-02T09:00:00.000Z', sessionId: 'session-a' }),
      claudeCodeAnswer({ messageId: 'message-a', at: '2026-12-02T09:00:01.000Z', sessionId: 'session-a' }),
    ]);
    const subagent = { sessionId: 'session-a', agentId: 'a1' };
    writeLog('session-a/subagents/agent-a1.jsonl', [
      claudeCodePrompt({ text: 'The prompt of a subagent', at: '2026-12-02T09:00:02.000Z', ...subagent }),
      claudeCodeAnswer({ messageId: 'message-s', at: '2026-12-02T09:00:03.000Z', ...subagent }),
    ]);
    writeLog('session-b.jsonl', [
      claudeCodePrompt({ text: 'The earlier session', at: '2026-12-01T09:00:00.000Z', sessionId: 'session-b' }),
      claudeCodeAnswer({ messageId: 'message-b', at: '2026-12-01T09:00:01.000Z', sessionId: 'session-b' }),
    ]);
    // Records, and no task: a `/clear` without an API call, and an API call before the first prompt.
    writeLog('session-c.jsonl', [
      claudeCodeAnswer({ messageId: 'message-c', at: '2026-11-30T09:00:00.000Z', sessionId: 'session-c' }),
      claudeCodeUserText({
        text: 'The skill text',
        at: '2026-11-30T09:00:01.000Z',
        isMeta: true,
        sessionId: 'session-c',
      }),
      claudeCodeSlashCommand('clear', '', '2026-11-30T09:00:02.000Z', 'session-c'),
    ]);
    const sessions = readClaudeCodeSessions(logFolder, REPO);
    expect(
      sessions.map((session) => [session.id, session.isSubagent ?? false, session.tasks.map((task) => task.prompt)]),
    ).toEqual([
      ['session-b', false, ['The earlier session']],
      ['session-a', false, ['The later session']],
      ['session-a', true, ['The prompt of a subagent']],
    ]);
  });

  it('gives no session for a repo without logs', () => {
    expect(readClaudeCodeSessions(logFolder, '/work/other-repo')).toEqual([]);
  });
});
