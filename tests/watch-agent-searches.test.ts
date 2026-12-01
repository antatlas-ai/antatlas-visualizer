import { appendFileSync, chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AgentSearchEvent } from '../src/code-map-contract/agent-search-event-schema.ts';
import type { AgentSearchWatch } from '../src/watch-agent-searches/index.ts';
import { findAgentLogFolders, watchAgentSearches } from '../src/watch-agent-searches/index.ts';
import { claudeCodeCall, claudeCodeResult, codexCommand } from './support/agent-log-lines.ts';

// The tests use real files and the real observer of the system in temporary folders: a repo, a
// repo with the same files, and the log folders of the two agents.

/** The time for the system to start the observer before a test writes a log. */
const START_TIME = 300;
/** Longer than the delay of the system. */
const EVENT_TIME = 2000;
const folders: string[] = [];
const watches: AgentSearchWatch[] = [];

afterEach(() => {
  for (const watch of watches.splice(0)) watch.close();
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

const sleep = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
const isoTime = (time: number) => new Date(time).toISOString();

/** Two repos with the same files, and the log folders of Claude Code and Codex, in a temporary folder. */
function makeFolders() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-agents-')));
  folders.push(root);
  const repo = join(root, 'repo');
  const otherRepo = join(root, 'other');
  for (const folder of [repo, otherRepo]) {
    for (const file of ['src/log.ts', 'src/store/save.ts']) {
      mkdirSync(dirname(join(folder, file)), { recursive: true });
      writeFileSync(join(folder, file), 'findFeature\n');
    }
  }
  const [claudeCode, codex] = findAgentLogFolders({}, root);
  if (!claudeCode || !codex) throw new Error('no log folders');
  const claudeCodeLog = join(claudeCode.folder, 'project-a', 'session-1.jsonl');
  const codexLog = join(codex.folder, '2026', '12', '01', 'rollout-1.jsonl');
  for (const log of [claudeCodeLog, codexLog]) {
    mkdirSync(dirname(log), { recursive: true });
    writeFileSync(log, '');
  }
  return { root, repo, otherRepo, logFolders: [claudeCode, codex], claudeCodeLog, codexLog };
}

async function startWatch(folders: ReturnType<typeof makeFolders>): Promise<AgentSearchEvent[]> {
  const events: AgentSearchEvent[] = [];
  watches.push(
    watchAgentSearches(folders.repo, { logFolders: folders.logFolders, onAgentSearch: (event) => events.push(event) }),
  );
  await sleep(START_TIME);
  return events;
}

/** A Bash call of Claude Code and its result, at `startedAt` and `endedAt`. */
function claudeCodeSearch(options: {
  id: string;
  command: string;
  cwd: string;
  output: string;
  startedAt: number;
  endedAt: number;
}) {
  return {
    call: `${claudeCodeCall({ id: options.id, tool: 'Bash', input: { command: options.command }, cwd: options.cwd, at: isoTime(options.startedAt) })}\n`,
    result: `${claudeCodeResult({ id: options.id, output: options.output, cwd: options.cwd, at: isoTime(options.endedAt) })}\n`,
  };
}

describe('watchAgentSearches', () => {
  it('skips the old lines, then gives the start and the end of a search of Claude Code with the times of its log', async () => {
    const folders = makeFolders();
    const now = Date.now();
    const old = claudeCodeSearch({
      id: 'old',
      command: 'rg findFeature src',
      cwd: folders.repo,
      output: 'src/log.ts:1:findFeature',
      startedAt: now - 1000,
      endedAt: now - 900,
    });
    appendFileSync(folders.claudeCodeLog, old.call + old.result);
    const events = await startWatch(folders);

    const search = claudeCodeSearch({
      id: 'call-1',
      command: 'grep -rn findFeature src/store',
      cwd: folders.repo,
      output: 'src/store/save.ts:1:findFeature',
      startedAt: now,
      endedAt: now + 840,
    });
    appendFileSync(folders.claudeCodeLog, search.call);
    await vi.waitFor(() => expect(events).toHaveLength(1), EVENT_TIME);
    expect(events[0]).toEqual({
      id: 'claude-code:call-1',
      agent: 'claude-code',
      phase: 'start',
      startedAt: now,
      summary: 'grep findFeature',
      files: [],
      folders: ['src/store'],
    });

    appendFileSync(folders.claudeCodeLog, search.result);
    await vi.waitFor(() => expect(events).toHaveLength(2), EVENT_TIME);
    expect(events[1]).toEqual({
      id: 'claude-code:call-1',
      agent: 'claude-code',
      phase: 'end',
      startedAt: now,
      endedAt: now + 840,
      summary: 'grep findFeature',
      files: ['src/store/save.ts'],
      folders: [],
    });
  });

  it('reads a new log from its first byte, and a partial line after the rest of it', async () => {
    const folders = makeFolders();
    const events = await startWatch(folders);
    const now = Date.now();
    const search = claudeCodeSearch({
      id: 'call-2',
      command: 'rg -n findFeature src/log.ts',
      cwd: folders.repo,
      output: '1:findFeature',
      startedAt: now,
      endedAt: now + 100,
    });
    const agentLog = join(dirname(folders.claudeCodeLog), 'session-1', 'subagents', 'agent-1.jsonl');
    mkdirSync(dirname(agentLog), { recursive: true });
    const half = Math.floor(search.call.length / 2);
    writeFileSync(agentLog, search.call.slice(0, half));
    await sleep(500);
    expect(events).toEqual([]);

    appendFileSync(agentLog, search.call.slice(half) + search.result);
    await vi.waitFor(() => expect(events.map((event) => event.phase)).toEqual(['start', 'end']), EVENT_TIME);
    expect(events[0]?.files).toEqual(['src/log.ts']);
    // The output of a search in one file has no path: the named file is the file of the search.
    expect(events[1]?.files).toEqual(['src/log.ts']);
  });

  it('gives the start and the end of a search of Codex at once, with the times of its record', async () => {
    const folders = makeFolders();
    const events = await startWatch(folders);
    const now = Date.now();
    appendFileSync(
      folders.codexLog,
      `${codexCommand({ id: 'exec-1', command: "rg -n 'findFeature'", cwd: folders.repo, output: 'src/log.ts:1:findFeature\nsrc/store/save.ts:1:findFeature', startedAt: now, endedAt: now + 420 })}\n`,
    );
    await vi.waitFor(() => expect(events).toHaveLength(2), EVENT_TIME);
    expect(events).toEqual([
      {
        id: 'codex:exec-1',
        agent: 'codex',
        phase: 'start',
        startedAt: now,
        summary: 'rg findFeature',
        files: [],
        folders: [],
      },
      {
        id: 'codex:exec-1',
        agent: 'codex',
        phase: 'end',
        startedAt: now,
        endedAt: now + 420,
        summary: 'rg findFeature',
        files: ['src/log.ts', 'src/store/save.ts'],
        folders: [],
      },
    ]);
  });

  it('gives no event for a search in another repo with the same paths, or for an old start', async () => {
    const folders = makeFolders();
    const events = await startWatch(folders);
    const now = Date.now();
    const otherRepoSearch = claudeCodeSearch({
      id: 'other',
      command: 'rg -n findFeature src',
      cwd: folders.otherRepo,
      output: 'src/log.ts:1:findFeature',
      startedAt: now,
      endedAt: now + 50,
    });
    const oldSearch = claudeCodeSearch({
      id: 'old',
      command: 'rg -n findFeature src',
      cwd: folders.repo,
      output: 'src/log.ts:1:findFeature',
      startedAt: now - 180_000,
      endedAt: now - 179_000,
    });
    const lastSearch = claudeCodeSearch({
      id: 'last',
      command: 'rg -n findFeature src',
      cwd: folders.repo,
      output: 'src/log.ts:1:findFeature',
      startedAt: now,
      endedAt: now + 50,
    });
    appendFileSync(
      folders.claudeCodeLog,
      otherRepoSearch.call + otherRepoSearch.result + oldSearch.call + oldSearch.result,
    );
    appendFileSync(folders.claudeCodeLog, lastSearch.call + lastSearch.result);
    await vi.waitFor(() => expect(events).toHaveLength(2), EVENT_TIME);
    expect(events.map((event) => event.id)).toEqual(['claude-code:last', 'claude-code:last']);
  });

  it('gives no event after close', async () => {
    const folders = makeFolders();
    const events = await startWatch(folders);
    watches[0]?.close();
    const now = Date.now();
    const search = claudeCodeSearch({
      id: 'closed',
      command: 'rg x',
      cwd: folders.repo,
      output: '',
      startedAt: now,
      endedAt: now,
    });
    appendFileSync(folders.claudeCodeLog, search.call + search.result);
    await sleep(800);
    expect(events).toEqual([]);
  });

  it('starts without the log folders of an agent that is not on the machine', () => {
    const folders = makeFolders();
    rmSync(join(folders.root, '.codex'), { recursive: true });
    const watch = watchAgentSearches(folders.repo, { logFolders: folders.logFolders, onAgentSearch: () => {} });
    watch.close();
  });

  it('starts when a log folder cannot be read, and gives the searches of the other agent', async () => {
    const folders = makeFolders();
    const lockedFolder = dirname(dirname(dirname(folders.codexLog)));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    chmodSync(lockedFolder, 0o000);
    let events: AgentSearchEvent[];
    try {
      events = await startWatch(folders);
      expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('cannot watch the agent logs'));
    } finally {
      // The cleanup after the test must remove the folder.
      chmodSync(lockedFolder, 0o755);
      consoleError.mockRestore();
    }

    const now = Date.now();
    const search = claudeCodeSearch({
      id: 'call-2',
      command: 'rg findFeature src',
      cwd: folders.repo,
      output: 'src/log.ts:1:findFeature',
      startedAt: now,
      endedAt: now + 100,
    });
    appendFileSync(folders.claudeCodeLog, search.call + search.result);
    await vi.waitFor(() => expect(events.map((event) => event.phase)).toEqual(['start', 'end']), EVENT_TIME);
  });
});

describe('findAgentLogFolders', () => {
  it('uses CLAUDE_CONFIG_DIR and CODEX_HOME, else the home folder', () => {
    expect(findAgentLogFolders({}, '/home/user')).toEqual([
      { agent: 'claude-code', folder: '/home/user/.claude/projects' },
      { agent: 'codex', folder: '/home/user/.codex/sessions' },
    ]);
    expect(findAgentLogFolders({ CLAUDE_CONFIG_DIR: '/c', CODEX_HOME: '/x' }, '/home/user')).toEqual([
      { agent: 'claude-code', folder: '/c/projects' },
      { agent: 'codex', folder: '/x/sessions' },
    ]);
  });
});
