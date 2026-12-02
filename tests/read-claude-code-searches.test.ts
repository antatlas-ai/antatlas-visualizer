import { describe, expect, it } from 'vitest';
import { readClaudeCodeSearches } from '../src/watch-agent-searches/read-claude-code-searches.ts';
import { claudeCodeCall, claudeCodeResult } from './support/agent-log-lines.ts';

const CWD = '/work/repo';
const START = '2026-12-01T10:00:00.000Z';
const END = '2026-12-01T10:00:00.840Z';

describe('readClaudeCodeSearches', () => {
  it('gives the start of a Bash call that runs a search, with the time of its record', () => {
    const line = claudeCodeCall({
      id: 'call-1',
      tool: 'Bash',
      input: { command: 'rg -n findFeature src' },
      cwd: CWD,
      at: START,
    });
    expect(readClaudeCodeSearches(line)).toEqual([
      {
        phase: 'start',
        id: 'call-1',
        at: Date.parse(START),
        commands: [{ program: 'rg', pattern: 'findFeature', paths: ['src'], folder: CWD }],
      },
    ]);
  });

  it('gives the start of the Grep and Glob tools, with their path', () => {
    const grep = claudeCodeCall({
      id: 'call-2',
      tool: 'Grep',
      input: { pattern: 'findFeature', path: `${CWD}/src`, output_mode: 'content' },
      cwd: CWD,
      at: START,
    });
    expect(readClaudeCodeSearches(grep)[0]).toMatchObject({
      commands: [{ program: 'Grep', pattern: 'findFeature', paths: [`${CWD}/src`], folder: CWD }],
    });
    const glob = claudeCodeCall({ id: 'call-3', tool: 'Glob', input: { pattern: '**/*.ts' }, cwd: CWD, at: START });
    expect(readClaudeCodeSearches(glob)[0]).toMatchObject({
      commands: [{ program: 'Glob', pattern: '**/*.ts', paths: [] }],
    });
  });

  it('gives the start of a read: the Read tool, and a command that reads a file (S39b)', () => {
    const input = { file_path: `${CWD}/a.ts`, offset: 10, limit: 5 };
    const read = claudeCodeCall({ id: 'call-4', tool: 'Read', input, cwd: CWD, at: START });
    expect(readClaudeCodeSearches(read)).toEqual([
      {
        phase: 'start',
        id: 'call-4',
        at: Date.parse(START),
        commands: [{ program: 'Read', paths: [`${CWD}/a.ts`], folder: CWD, isRead: true }],
      },
    ]);
    const bash = claudeCodeCall({ id: 'call-5', tool: 'Bash', input: { command: 'cat a.ts' }, cwd: CWD, at: START });
    expect(readClaudeCodeSearches(bash)).toMatchObject([{ commands: [{ program: 'cat', isRead: true }] }]);
  });

  it('gives no start for a call that is not a search or a read', () => {
    const edit = claudeCodeCall({ id: 'call-6', tool: 'Edit', input: { file_path: 'a.ts' }, cwd: CWD, at: START });
    const bash = claudeCodeCall({ id: 'call-7', tool: 'Bash', input: { command: 'npm test' }, cwd: CWD, at: START });
    expect(readClaudeCodeSearches(edit)).toEqual([]);
    expect(readClaudeCodeSearches(bash)).toEqual([]);
  });

  it('gives the end of a call with the text of its result, as a string or as a list of parts', () => {
    for (const isTextList of [false, true]) {
      const line = claudeCodeResult({
        id: 'call-1',
        output: 'src/log.ts:1:findFeature',
        cwd: CWD,
        at: END,
        isTextList,
      });
      expect(readClaudeCodeSearches(line)).toEqual([
        { phase: 'end', id: 'call-1', at: Date.parse(END), output: 'src/log.ts:1:findFeature' },
      ]);
    }
  });

  it('gives no step for the other records', () => {
    expect(readClaudeCodeSearches(JSON.stringify({ type: 'summary', summary: 'tool_use of the session' }))).toEqual([]);
    expect(readClaudeCodeSearches('{"type":"assistant","message":{"content":"text"}}')).toEqual([]);
  });
});
