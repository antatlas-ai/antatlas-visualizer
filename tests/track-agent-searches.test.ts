import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { AgentSearchEvent } from '../src/code-map-contract/agent-search-event-schema.ts';
import { findSearchCommands } from '../src/watch-agent-searches/find-search-commands.ts';
import { trackAgentSearches } from '../src/watch-agent-searches/track-agent-searches.ts';

/** A folder with two repos that have the same files: `repo` is the analysed one. */
const FOLDER = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-tracked-')));
const REPO = join(FOLDER, 'repo');
const OTHER_REPO = join(FOLDER, 'other');
for (const repo of [REPO, OTHER_REPO]) {
  for (const file of ['src/log.ts', 'src/store.ts']) {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), 'findFeature\n');
  }
}

afterAll(() => rmSync(FOLDER, { recursive: true, force: true }));

/** The events of one call that runs a shell command in `folder`, and gives `output`. */
function trackCommand(command: string, folder = REPO, output = ''): AgentSearchEvent[] {
  const events: AgentSearchEvent[] = [];
  const track = trackAgentSearches(
    REPO,
    (event) => events.push(event),
    () => 1_000,
  );
  track('claude-code', { phase: 'start', id: 'call', at: 1_000, commands: findSearchCommands(command, folder) });
  track('claude-code', { phase: 'end', id: 'call', at: 1_200, output });
  return events;
}

describe('trackAgentSearches: the reads (S39b)', () => {
  it('gives the start and the end of a read, with its files', () => {
    expect(trackCommand('cat src/log.ts src/store.ts')).toEqual([
      {
        id: 'claude-code:call',
        agent: 'claude-code',
        phase: 'start',
        kind: 'read',
        startedAt: 1_000,
        summary: 'src/log.ts, src/store.ts',
        files: ['src/log.ts', 'src/store.ts'],
        folders: [],
      },
      {
        id: 'claude-code:call',
        agent: 'claude-code',
        phase: 'end',
        kind: 'read',
        startedAt: 1_000,
        endedAt: 1_200,
        summary: 'src/log.ts, src/store.ts',
        files: ['src/log.ts', 'src/store.ts'],
        folders: [],
      },
    ]);
  });

  it('does not take a path in the text of a read file as a file of the read', () => {
    const [, end] = trackCommand('cat src/log.ts', REPO, 'src/store.ts\nsrc/store.ts:1:text');
    expect(end?.files).toEqual(['src/log.ts']);
  });

  it('gives no event for a read outside the repo, and for a file or a folder that is not a file of it', () => {
    expect(trackCommand('cat src/log.ts', OTHER_REPO)).toEqual([]);
    expect(trackCommand('cat src/absent.ts src')).toEqual([]);
    expect(trackCommand('cat "$file"')).toEqual([]);
  });

  it('gives a search when the call has a search in the repo too: the read files light with it', () => {
    const [start, end] = trackCommand('rg find src && cat src/store.ts', REPO, 'src/log.ts:1:findFeature');
    expect(start).toMatchObject({ summary: 'rg find', files: ['src/store.ts'] });
    expect(start).not.toHaveProperty('kind');
    expect(end?.files.toSorted()).toEqual(['src/log.ts', 'src/store.ts']);
    expect(end).not.toHaveProperty('kind');
  });

  it('does not take the text of a read file as a result of the search in the same call', () => {
    writeFileSync(join(REPO, 'src/list.ts'), '// the files\n  src/store.ts\nsrc/log.ts: the log\n');
    const output = 'src/log.ts:1:findFeature\n// the files\n  src/store.ts\nsrc/log.ts: the log';
    const [, end] = trackCommand('rg find src; cat src/list.ts', REPO, output);
    expect(end?.files.toSorted()).toEqual(['src/list.ts', 'src/log.ts']);
  });

  it('gives only the read of a call that searches in another repo', () => {
    const [start] = trackCommand(`rg find ${OTHER_REPO}/src; cat src/log.ts`);
    expect(start).toMatchObject({ kind: 'read', summary: 'src/log.ts', files: ['src/log.ts'] });
  });
});
