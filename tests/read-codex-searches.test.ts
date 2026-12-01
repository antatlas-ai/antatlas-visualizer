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

  it('gives no step for a command that is not a search, or for another record', () => {
    const read = codexCommand({
      id: 'exec-2',
      command: "sed -n '1,20p' a.ts",
      cwd: CWD,
      output: '',
      startedAt: 1,
      endedAt: 2,
    });
    expect(readCodexSearches(read)).toEqual([]);
    expect(readCodexSearches(JSON.stringify({ type: 'event_msg', payload: { type: 'token_count' } }))).toEqual([]);
  });
});
