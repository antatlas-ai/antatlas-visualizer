import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  addAgentHooks,
  formatHookChanges,
  installAgentHooks,
  LOCAL_SETTINGS_FILE_PATH,
  makeAgentHookGroup,
  removeAgentHooks,
  uninstallAgentHooks,
} from '../src/install-agent-hooks/index.ts';

const TOOL_PATH = '/opt/antatlas tools/bin/antatlas-viz.ts';
const NAME = LOCAL_SETTINGS_FILE_PATH;
const SHARED_NAME = '.claude/settings.json';

function add(settingsText: string | undefined, sharedSettingsText?: string, toolPath = TOOL_PATH) {
  return addAgentHooks({
    settingsText,
    settingsName: NAME,
    sharedSettingsText,
    sharedSettingsName: SHARED_NAME,
    toolPath,
  });
}

/** The settings of a repo with a permission and a hook of another tool, as Claude Code writes them. */
const OTHER_SETTINGS = {
  permissions: { allow: ['Bash(npm test)'] },
  hooks: {
    PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: './guard.sh' }] }],
    PostToolUse: [{ matcher: 'Write', hooks: [{ type: 'command', command: 'npx biome format --write' }] }],
  },
  model: 'opus',
};

describe('makeAgentHookGroup (S66)', () => {
  it('gives the command with the tool path in single quotes and the repo of Claude Code', () => {
    expect(makeAgentHookGroup('edit-hook', TOOL_PATH)).toEqual({
      matcher: 'Edit|MultiEdit|Write',
      hooks: [
        {
          type: 'command',
          command: `node '/opt/antatlas tools/bin/antatlas-viz.ts' edit-hook --repo "$CLAUDE_PROJECT_DIR"`,
          timeout: 10,
        },
      ],
    });
    expect(makeAgentHookGroup('search-hook', "/a/it's/antatlas-viz.ts").hooks[0]?.command).toBe(
      `node '/a/it'\\''s/antatlas-viz.ts' search-hook --repo "$CLAUDE_PROJECT_DIR"`,
    );
  });

  it('gives the hook of the card of the repo for the start of a session, not for resume (S67a)', () => {
    expect(makeAgentHookGroup('session-hook', TOOL_PATH)).toEqual({
      matcher: 'startup|clear|compact',
      hooks: [
        {
          type: 'command',
          command: `node '/opt/antatlas tools/bin/antatlas-viz.ts' session-hook --repo "$CLAUDE_PROJECT_DIR"`,
          timeout: 10,
        },
      ],
    });
  });

  it('gives the hook of the card of the task before each prompt, with no matcher and 30 s (S68c)', () => {
    expect(makeAgentHookGroup('prompt-hook', TOOL_PATH)).toEqual({
      hooks: [
        {
          type: 'command',
          command: `node '/opt/antatlas tools/bin/antatlas-viz.ts' prompt-hook --repo "$CLAUDE_PROJECT_DIR"`,
          timeout: 30,
        },
      ],
    });
  });

  it('gives the hook of the card of the task of a subagent, before the tool Agent with 30 s (S68f)', () => {
    expect(makeAgentHookGroup('agent-hook', TOOL_PATH)).toEqual({
      matcher: 'Agent',
      hooks: [
        {
          type: 'command',
          command: `node '/opt/antatlas tools/bin/antatlas-viz.ts' agent-hook --repo "$CLAUDE_PROJECT_DIR"`,
          timeout: 30,
        },
      ],
    });
  });
});

describe('addAgentHooks and removeAgentHooks (S66)', () => {
  it('makes a new file with the five hooks, and the removal gives no file', () => {
    const { text, changes } = add(undefined);
    expect(JSON.parse(text ?? '')).toEqual({
      hooks: {
        PostToolUse: [makeAgentHookGroup('edit-hook', TOOL_PATH), makeAgentHookGroup('search-hook', TOOL_PATH)],
        SessionStart: [makeAgentHookGroup('session-hook', TOOL_PATH)],
        UserPromptSubmit: [makeAgentHookGroup('prompt-hook', TOOL_PATH)],
        PreToolUse: [makeAgentHookGroup('agent-hook', TOOL_PATH)],
      },
    });
    expect(text?.startsWith('{\n  "hooks": {\n')).toBe(true);
    expect(text?.endsWith('}\n')).toBe(true);
    expect(changes.map(({ action, kind, event }) => `${action} ${kind} ${event}`)).toEqual([
      'added edit-hook PostToolUse',
      'added search-hook PostToolUse',
      'added session-hook SessionStart',
      'added prompt-hook UserPromptSubmit',
      'added agent-hook PreToolUse',
    ]);
    const removal = removeAgentHooks(text ?? '', NAME);
    expect(removal.text).toBeUndefined();
    expect(removal.changes.map(({ action, kind }) => `${action} ${kind}`)).toEqual([
      'removed edit-hook',
      'removed search-hook',
      'removed session-hook',
      'removed prompt-hook',
      'removed agent-hook',
    ]);
  });

  it('keeps the other hooks of PreToolUse, and removes only the hook of antatlas (S68f)', () => {
    const otherPreToolUse = [{ matcher: 'Bash', hooks: [{ type: 'command', command: './wait-guard.sh' }] }];
    const original = `${JSON.stringify({ hooks: { PreToolUse: otherPreToolUse } }, null, 2)}\n`;
    const { text } = add(original);
    expect(JSON.parse(text ?? '').hooks.PreToolUse).toEqual([
      ...otherPreToolUse,
      makeAgentHookGroup('agent-hook', TOOL_PATH),
    ]);
    expect(removeAgentHooks(text ?? '', NAME).text).toBe(original);
  });

  it('keeps the other hooks of UserPromptSubmit, and removes only the hook of antatlas (S68c)', () => {
    const otherPromptHooks = [{ hooks: [{ type: 'command', command: './voice-prompt.sh' }] }];
    const original = `${JSON.stringify({ hooks: { UserPromptSubmit: otherPromptHooks } }, null, 2)}\n`;
    const { text } = add(original);
    expect(JSON.parse(text ?? '').hooks.UserPromptSubmit).toEqual([
      ...otherPromptHooks,
      makeAgentHookGroup('prompt-hook', TOOL_PATH),
    ]);
    expect(removeAgentHooks(text ?? '', NAME).text).toBe(original);
  });

  it('keeps the other hooks of SessionStart, and removes only the hook of antatlas (S67a)', () => {
    const otherSessionStart = [{ hooks: [{ type: 'command', command: './welcome.sh' }] }];
    const original = `${JSON.stringify({ hooks: { SessionStart: otherSessionStart } }, null, 2)}\n`;
    const { text } = add(original);
    expect(JSON.parse(text ?? '').hooks.SessionStart).toEqual([
      ...otherSessionStart,
      makeAgentHookGroup('session-hook', TOOL_PATH),
    ]);
    expect(removeAgentHooks(text ?? '', NAME).text).toBe(original);
  });

  it.each([
    ['2 spaces', 2],
    ['4 spaces', 4],
    ['a tab', '\t'],
  ] as const)('keeps the other settings and gives back the file byte for byte with %s', (_name, indentation) => {
    const original = `${JSON.stringify(OTHER_SETTINGS, null, indentation)}\n`;
    const { text } = add(original);
    const settings = JSON.parse(text ?? '');
    expect(Object.keys(settings)).toEqual(['permissions', 'hooks', 'model']);
    expect(Object.keys(settings.hooks)).toEqual(['PreToolUse', 'PostToolUse', 'SessionStart', 'UserPromptSubmit']);
    expect(settings.hooks.PostToolUse).toEqual([
      OTHER_SETTINGS.hooks.PostToolUse[0],
      makeAgentHookGroup('edit-hook', TOOL_PATH),
      makeAgentHookGroup('search-hook', TOOL_PATH),
    ]);
    expect(settings.hooks.PreToolUse).toEqual([
      OTHER_SETTINGS.hooks.PreToolUse[0],
      makeAgentHookGroup('agent-hook', TOOL_PATH),
    ]);
    expect(text).toBe(`${JSON.stringify(settings, null, indentation)}\n`);
    expect(removeAgentHooks(text ?? '', NAME).text).toBe(original);
  });

  it('keeps a file without a line end at its end, and a file with the line ends of Windows', () => {
    const withoutLineEnd = JSON.stringify({ model: 'opus' }, null, 2);
    const added = add(withoutLineEnd).text ?? '';
    expect(added.endsWith('}')).toBe(true);
    expect(removeAgentHooks(added, NAME).text).toBe(withoutLineEnd);
    const windows = `${JSON.stringify({ model: 'opus' }, null, 2).replaceAll('\n', '\r\n')}\r\n`;
    const addedWindows = add(windows).text ?? '';
    expect(addedWindows.replaceAll('\r\n', '').includes('\n')).toBe(false);
    expect(removeAgentHooks(addedWindows, NAME).text).toBe(windows);
  });

  it('changes nothing in a second run, and puts the new path of the tool at the place of the old hook', () => {
    const first = add(undefined).text ?? '';
    expect(add(first)).toEqual({ text: first, changes: [] });
    const moved = add(first, undefined, '/new/bin/antatlas-viz.ts');
    expect(moved.changes.map(({ action, kind }) => `${action} ${kind}`)).toEqual([
      'replaced edit-hook',
      'replaced search-hook',
      'replaced session-hook',
      'replaced prompt-hook',
      'replaced agent-hook',
    ]);
    expect(JSON.parse(moved.text ?? '').hooks.PostToolUse).toEqual([
      makeAgentHookGroup('edit-hook', '/new/bin/antatlas-viz.ts'),
      makeAgentHookGroup('search-hook', '/new/bin/antatlas-viz.ts'),
    ]);
  });

  it('replaces a hook of antatlas in a group with another hook, and keeps the other hook', () => {
    const original = JSON.stringify({
      hooks: {
        PostToolUse: [
          {
            matcher: 'Edit|Write',
            hooks: [
              { type: 'command', command: 'node /old/bin/antatlas-viz.ts edit-hook --repo .' },
              { type: 'command', command: './format.sh' },
            ],
          },
        ],
      },
    });
    const { text } = add(original);
    expect(JSON.parse(text ?? '').hooks.PostToolUse).toEqual([
      makeAgentHookGroup('edit-hook', TOOL_PATH),
      { matcher: 'Edit|Write', hooks: [{ type: 'command', command: './format.sh' }] },
      makeAgentHookGroup('search-hook', TOOL_PATH),
    ]);
    expect(JSON.parse(text ?? '').hooks.SessionStart).toEqual([makeAgentHookGroup('session-hook', TOOL_PATH)]);
    expect(JSON.parse(removeAgentHooks(text ?? '', NAME).text ?? '')).toEqual({
      hooks: { PostToolUse: [{ matcher: 'Edit|Write', hooks: [{ type: 'command', command: './format.sh' }] }] },
    });
  });

  it('does not add a hook that the shared settings already have, as in this repo', () => {
    const shared = readFileSync(new URL('../.claude/settings.json', import.meta.url), 'utf8');
    const { text, changes } = add(undefined, shared);
    expect(text).toBeUndefined();
    expect(changes).toEqual([
      { action: 'in-shared-settings', kind: 'edit-hook' },
      { action: 'in-shared-settings', kind: 'search-hook' },
      { action: 'in-shared-settings', kind: 'session-hook' },
      { action: 'in-shared-settings', kind: 'prompt-hook' },
      { action: 'in-shared-settings', kind: 'agent-hook' },
    ]);
    const onlyEdit = JSON.stringify({
      hooks: { PostToolUse: [makeAgentHookGroup('edit-hook', '/x/antatlas-viz.ts')] },
    });
    expect(JSON.parse(add(undefined, onlyEdit).text ?? '').hooks).toEqual({
      PostToolUse: [makeAgentHookGroup('search-hook', TOOL_PATH)],
      SessionStart: [makeAgentHookGroup('session-hook', TOOL_PATH)],
      UserPromptSubmit: [makeAgentHookGroup('prompt-hook', TOOL_PATH)],
      PreToolUse: [makeAgentHookGroup('agent-hook', TOOL_PATH)],
    });
  });

  it('gives no change for a file without a hook of antatlas', () => {
    const original = JSON.stringify(OTHER_SETTINGS, null, 2);
    expect(removeAgentHooks(original, NAME)).toEqual({ text: original, changes: [] });
    expect(removeAgentHooks('{}', NAME)).toEqual({ text: '{}', changes: [] });
  });

  it.each([
    ['not JSON', '{ "hooks": '],
    ['a list', '[]'],
    ['a string', '"x"'],
    ['null', 'null'],
    ['an empty file', ''],
  ])('refuses a file that is %s', (_name, text) => {
    expect(() => add(text)).toThrow(`${NAME} is not a JSON object`);
    expect(() => removeAgentHooks(text, NAME)).toThrow(`${NAME} is not a JSON object`);
  });

  it('refuses a wrong shape of the hooks, also in the shared settings', () => {
    expect(() => add('{ "hooks": { "PostToolUse": {} } }')).toThrow(`${NAME} has a wrong shape of hooks.PostToolUse`);
    expect(() => add('{ "hooks": { "PostToolUse": [{ "hooks": ["x"] }] } }')).toThrow('wrong shape');
    expect(() => add('{ "hooks": { "SessionStart": "x" } }')).toThrow(
      `${NAME} has a wrong shape of hooks.SessionStart`,
    );
    expect(() => removeAgentHooks('{ "hooks": { "SessionStart": [1] } }', NAME)).toThrow('hooks.SessionStart');
    expect(() => add('{ "hooks": { "PreToolUse": {} } }')).toThrow(`${NAME} has a wrong shape of hooks.PreToolUse`);
    expect(() => add(undefined, '{ "hooks": [] }')).toThrow(`${SHARED_NAME} has a wrong shape of hooks`);
  });
});

describe('installAgentHooks and uninstallAgentHooks (S66)', () => {
  const folders: string[] = [];
  afterEach(() => {
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
  });

  function makeRepo(): string {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-hooks-')));
    folders.push(repo);
    return repo;
  }

  it('writes the file, writes nothing in a second run, and removes the file and the empty folder', () => {
    const repo = makeRepo();
    expect(installAgentHooks(repo, TOOL_PATH).isChanged).toBe(true);
    const text = readFileSync(join(repo, LOCAL_SETTINGS_FILE_PATH), 'utf8');
    expect(installAgentHooks(repo, TOOL_PATH)).toEqual({ changes: [], isChanged: false });
    expect(readFileSync(join(repo, LOCAL_SETTINGS_FILE_PATH), 'utf8')).toBe(text);
    expect(uninstallAgentHooks(repo).isChanged).toBe(true);
    expect(existsSync(join(repo, '.claude'))).toBe(false);
    expect(uninstallAgentHooks(repo)).toEqual({ changes: [], isChanged: false });
  });

  it('keeps the folder .claude/ with other files, and writes nothing for a file that is not JSON', () => {
    const repo = makeRepo();
    mkdirSync(join(repo, '.claude'));
    writeFileSync(join(repo, '.claude/settings.json'), '{}\n');
    installAgentHooks(repo, TOOL_PATH);
    uninstallAgentHooks(repo);
    expect(existsSync(join(repo, LOCAL_SETTINGS_FILE_PATH))).toBe(false);
    expect(readFileSync(join(repo, '.claude/settings.json'), 'utf8')).toBe('{}\n');
    writeFileSync(join(repo, LOCAL_SETTINGS_FILE_PATH), '{ broken');
    expect(() => installAgentHooks(repo, TOOL_PATH)).toThrow('is not a JSON object');
    expect(() => uninstallAgentHooks(repo)).toThrow('is not a JSON object');
    expect(readFileSync(join(repo, LOCAL_SETTINGS_FILE_PATH), 'utf8')).toBe('{ broken');
  });

  it('stops for a file that it cannot read, and keeps the permissions of a private file (qa of S66)', () => {
    const repo = makeRepo();
    const file = join(repo, LOCAL_SETTINGS_FILE_PATH);
    mkdirSync(join(repo, '.claude'));
    writeFileSync(file, '{ "env": { "KEY": "secret" } }\n');
    chmodSync(file, 0o600);
    installAgentHooks(repo, TOOL_PATH);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(readFileSync(file, 'utf8')).toContain('"KEY": "secret"');
    chmodSync(file, 0o000);
    try {
      // A process of root can read each file: the check of the error is only for another user.
      if (process.getuid?.() !== 0) {
        expect(() => installAgentHooks(repo, TOOL_PATH)).toThrow('cannot read');
        expect(() => uninstallAgentHooks(repo)).toThrow('cannot read');
      }
    } finally {
      chmodSync(file, 0o600);
    }
    expect(readFileSync(file, 'utf8')).toContain('"KEY": "secret"');
  });
});

describe('formatHookChanges (S66)', () => {
  it('changes each control character of the values into a space (qa of S66)', () => {
    const text = formatHookChanges('/repo\u001b[2J/.claude/settings.local.json', '.claude/settings.json', {
      changes: [{ action: 'removed', kind: 'edit-hook', matcher: 'Edit\u001b]0;x\u0007', command: 'node x‮' }],
      isChanged: true,
    });
    for (const character of ['\u001b', '\u0007', '‮']) expect(text).not.toContain(character);
    expect(text).toContain('matcher Edit ]0;x ');
  });
});
