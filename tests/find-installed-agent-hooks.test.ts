import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  findInstalledAgentHooks,
  LOCAL_SETTINGS_FILE_PATH,
  makeAgentHookGroup,
  SHARED_SETTINGS_FILE_PATH,
} from '../src/install-agent-hooks/index.ts';

const TOOL_PATH = '/opt/antatlas/bin/antatlas-viz.ts';
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function makeRepo(files: Readonly<Record<string, string>>): string {
  const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-hooks-')));
  folders.push(repo);
  mkdirSync(join(repo, '.claude'));
  for (const [file, text] of Object.entries(files)) writeFileSync(join(repo, file), text);
  return repo;
}

/** A settings text with the groups of the hooks of antatlas of these kinds, and a hook of another tool. */
function makeSettings(kinds: readonly ('edit-hook' | 'search-hook' | 'session-hook')[]): string {
  const groups = kinds.map((kind) => ({ kind, group: makeAgentHookGroup(kind, TOOL_PATH) }));
  return JSON.stringify({
    hooks: {
      PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: './guard.sh' }] }],
      PostToolUse: [
        { matcher: 'Write', hooks: [{ type: 'command', command: 'npx biome format --write' }] },
        ...groups.filter(({ kind }) => kind !== 'session-hook').map(({ group }) => group),
      ],
      SessionStart: groups.filter(({ kind }) => kind === 'session-hook').map(({ group }) => group),
    },
  });
}

describe('findInstalledAgentHooks (S67b)', () => {
  it('finds the hooks in the shared settings, then in the local settings, with the matcher of each group', () => {
    const repo = makeRepo({
      [SHARED_SETTINGS_FILE_PATH]: makeSettings(['edit-hook']),
      [LOCAL_SETTINGS_FILE_PATH]: makeSettings(['search-hook', 'session-hook']),
    });
    expect(findInstalledAgentHooks(repo)).toEqual({
      hooks: [
        {
          kind: 'edit-hook',
          event: 'PostToolUse',
          settingsFile: SHARED_SETTINGS_FILE_PATH,
          matcher: 'Edit|MultiEdit|Write',
        },
        { kind: 'search-hook', event: 'PostToolUse', settingsFile: LOCAL_SETTINGS_FILE_PATH, matcher: 'Bash|Grep' },
        {
          kind: 'session-hook',
          event: 'SessionStart',
          settingsFile: LOCAL_SETTINGS_FILE_PATH,
          matcher: 'startup|clear|compact',
        },
      ],
      problems: [],
    });
  });

  it('gives the shared hooks alone, the local hooks alone, and no hook without the hooks of antatlas', () => {
    const shared = makeRepo({ [SHARED_SETTINGS_FILE_PATH]: makeSettings(['session-hook']) });
    expect(findInstalledAgentHooks(shared).hooks.map(({ kind, settingsFile }) => [kind, settingsFile])).toEqual([
      ['session-hook', SHARED_SETTINGS_FILE_PATH],
    ]);
    const local = makeRepo({ [LOCAL_SETTINGS_FILE_PATH]: makeSettings(['edit-hook', 'search-hook']) });
    expect(findInstalledAgentHooks(local).hooks.map(({ kind, settingsFile }) => [kind, settingsFile])).toEqual([
      ['edit-hook', LOCAL_SETTINGS_FILE_PATH],
      ['search-hook', LOCAL_SETTINGS_FILE_PATH],
    ]);
    expect(findInstalledAgentHooks(makeRepo({ [SHARED_SETTINGS_FILE_PATH]: makeSettings([]) }))).toEqual({
      hooks: [],
      problems: [],
    });
    expect(findInstalledAgentHooks(makeRepo({}))).toEqual({ hooks: [], problems: [] });
  });

  it('gives a problem for a settings file that is not a JSON object, and still reads the other file', () => {
    const repo = makeRepo({
      [SHARED_SETTINGS_FILE_PATH]: '{ "hooks": ',
      [LOCAL_SETTINGS_FILE_PATH]: makeSettings(['edit-hook']),
    });
    expect(findInstalledAgentHooks(repo)).toEqual({
      hooks: [expect.objectContaining({ kind: 'edit-hook', settingsFile: LOCAL_SETTINGS_FILE_PATH })],
      problems: [{ settingsFile: SHARED_SETTINGS_FILE_PATH, problem: '.claude/settings.json is not a JSON object' }],
    });
    const wrongShape = makeRepo({ [LOCAL_SETTINGS_FILE_PATH]: '{ "hooks": { "SessionStart": 3 } }' });
    expect(findInstalledAgentHooks(wrongShape).problems).toEqual([
      {
        settingsFile: LOCAL_SETTINGS_FILE_PATH,
        problem: '.claude/settings.local.json has a wrong shape of hooks.SessionStart',
      },
    ]);
  });

  it('keeps a group without a matcher without the matcher', () => {
    const group = makeAgentHookGroup('session-hook', TOOL_PATH);
    const repo = makeRepo({
      [LOCAL_SETTINGS_FILE_PATH]: JSON.stringify({ hooks: { SessionStart: [{ hooks: group.hooks }] } }),
    });
    expect(findInstalledAgentHooks(repo).hooks).toEqual([
      { kind: 'session-hook', event: 'SessionStart', settingsFile: LOCAL_SETTINGS_FILE_PATH },
    ]);
  });
});
