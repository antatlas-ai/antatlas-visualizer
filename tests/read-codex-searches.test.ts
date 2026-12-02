import { describe, expect, it } from 'vitest';
import { readCodexSearches } from '../src/watch-agent-searches/read-codex-searches.ts';
import { codexCommand } from './support/agent-log-lines.ts';

const CWD = '/work/repo';

describe('readCodexSearches', () => {
  it('gives the start and the end of a search command, with the times of its record', () => {
    const line = codexCommand({
      id: 'exec-1',
      command: "rg -n 'findFeature' src",
      cwd: CWD,
      output: 'src/log.ts:1:findFeature',
      startedAt: 1_796_100_000_000,
      endedAt: 1_796_100_000_420,
    });
    expect(readCodexSearches(line)).toEqual([
      {
        phase: 'start',
        id: 'exec-1',
        at: 1_796_100_000_000,
        commands: [{ program: 'rg', pattern: 'findFeature', paths: ['src'], folder: CWD }],
      },
      { phase: 'end', id: 'exec-1', at: 1_796_100_000_420, output: 'src/log.ts:1:findFeature' },
    ]);
  });

  it('keeps a word with a space or a quote as one word in a command without a shell', () => {
    const line = codexCommand({
      id: 'exec-3',
      command: ['rg', '-n', "it's found", 'my src'],
      cwd: CWD,
      output: '',
      startedAt: 1,
      endedAt: 2,
    });
    expect(readCodexSearches(line)[0]).toMatchObject({
      commands: [{ program: 'rg', pattern: "it's found", paths: ['my src'], folder: CWD }],
    });
  });

  it('gives the start and the end of a read (S39b)', () => {
    const command = "sed -n '1,20p' a.ts";
    const line = codexCommand({ id: 'exec-2', command, cwd: CWD, output: 'text', startedAt: 1, endedAt: 2 });
    expect(readCodexSearches(line)).toMatchObject([
      { phase: 'start', at: 1, commands: [{ program: 'sed', paths: ['a.ts'], folder: CWD, isRead: true }] },
      { phase: 'end', at: 2 },
    ]);
  });

  it('gives no step for a command that is not a search or a read, or for another record', () => {
    const line = codexCommand({ id: 'exec-4', command: 'npm test', cwd: CWD, output: '', startedAt: 1, endedAt: 2 });
    expect(readCodexSearches(line)).toEqual([]);
    expect(readCodexSearches(JSON.stringify({ type: 'event_msg', payload: { type: 'token_count' } }))).toEqual([]);
  });
});
