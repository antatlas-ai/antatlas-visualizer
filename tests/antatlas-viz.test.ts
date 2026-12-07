import { type ChildProcess, execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { FEATURE_FILE_PATH } from '../src/analysed-repo/feature-file-schema.ts';
import { MAP_FILE_PATH } from '../src/analysed-repo/map-file.ts';
import { findTarget } from '../src/build-code-map/index.ts';
import type { MapUpdateStatus } from '../src/code-map-contract/map-update-status-schema.ts';
import { runFunctionCheck, updateMap } from '../src/update-code-map/index.ts';
import {
  claudeCodeAnswer,
  claudeCodeCompactBoundary,
  claudeCodeHookContext,
  claudeCodePrompt,
  claudeCodeToolUse,
  EDIT_HOOK_REPORTS,
} from './support/agent-log-lines.ts';
import {
  BASH_GIT_LOG_PAYLOAD,
  BASH_GREP_SEARCH_PAYLOAD,
  EDIT_PAYLOAD,
  GREP_TOOL_SEARCH_PAYLOAD,
  PROMPT_SUBMIT_PAYLOAD,
  SESSION_START_PAYLOAD,
  UPDATE_WRITE_PAYLOAD,
} from './support/claude-code-hook-payloads.ts';

// The tests start the server of the CLI on a temporary repo and read its routes.

const CLI = fileURLToPath(new URL('../bin/antatlas-viz.ts', import.meta.url));
const SAMPLE_APP = fileURLToPath(new URL('./fixtures/sample-app', import.meta.url));
const START_TIMEOUT = 20_000;

/**
 * The environment without the variables of git: the gate runs the tests in the pre-commit hook,
 * where `GIT_INDEX_FILE` is the index of this repo.
 */
const ENVIRONMENT_WITHOUT_GIT = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

const folders: string[] = [];
const servers: ChildProcess[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) server.kill();
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** Runs git without the hooks, the identity of the user and the background maintenance, which writes during a cleanup. */
function git(repo: string, ...args: string[]): string {
  return execFileSync(
    'git',
    [
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      '-c',
      'core.hooksPath=/dev/null',
      '-c',
      'maintenance.auto=false',
      ...args,
    ],
    { cwd: repo, encoding: 'utf8', env: ENVIRONMENT_WITHOUT_GIT },
  ).trim();
}

/** A copy of `sample-app` in a git repo with one commit on `main`. The entry file is `src/index.ts`. */
function makeGitRepo(): string {
  const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-cli-')));
  folders.push(repo);
  cpSync(SAMPLE_APP, repo, { recursive: true });
  git(repo, 'init', '--quiet', '--initial-branch=main');
  writeFileSync(join(repo, '.gitignore'), '.antatlas/\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'first');
  return repo;
}

/** A free local port: the system gives it, and the test closes it before the server starts. */
async function findFreePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const address = probe.address();
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  if (address === null || typeof address === 'string') throw new Error('no port');
  return address.port;
}

/** Starts `antatlas-viz --repo <repo>` and gives the url that the CLI tells. */
async function startCli(repo: string): Promise<string> {
  const port = await findFreePort();
  const server = spawn(process.execPath, [CLI, '--repo', repo, '--port', String(port)], {
    env: ENVIRONMENT_WITHOUT_GIT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  servers.push(server);
  return new Promise((resolve, reject) => {
    let output = '';
    const onOutput = (chunk: Buffer): void => {
      output += chunk.toString();
      const url = /antatlas-viz: (http:\/\/\S+)/.exec(output)?.[1];
      if (url) resolve(url);
    };
    server.stdout?.on('data', onOutput);
    server.stderr?.on('data', onOutput);
    server.on('exit', (code) => reject(new Error(`the CLI stopped with ${code}: ${output}`)));
  });
}

async function readStatus(url: string): Promise<MapUpdateStatus> {
  const response = await fetch(new URL('/api/map/status', url));
  expect(response.status).toBe(200);
  return (await response.json()) as MapUpdateStatus;
}

describe('antatlas-viz: the server', () => {
  it(
    'finds the entry file again when a commit renames or removes the entry file of the start',
    async () => {
      const repo = makeGitRepo();
      await updateMap(findTarget(repo), 'main');
      const url = await startCli(repo);
      expect((await readStatus(url)).reasons).toEqual([]);

      git(repo, 'mv', 'src/index.ts', 'src/main.ts');
      git(repo, 'commit', '--quiet', '-m', 'rename the entry file');
      const renamed = await readStatus(url);
      expect(renamed.reasons).toContain('The map is for the entry file src/index.ts, not for src/main.ts.');
      expect(renamed.blockers).toEqual([]);

      git(repo, 'rm', '--quiet', 'src/main.ts');
      git(repo, 'commit', '--quiet', '-m', 'remove the entry file');
      const removed = await readStatus(url);
      expect(removed.blockers).toEqual([expect.stringMatching(/^The working tree has no entry file: /)]);
    },
    START_TIMEOUT,
  );
});

/** Runs a command of the CLI to its end and gives its exit code and its output. */
function runCommand(...args: string[]): { exitCode: number | null; stdout: string; stderr: string } {
  const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, ...args], {
    encoding: 'utf8',
    env: ENVIRONMENT_WITHOUT_GIT,
  });
  return { exitCode: status, stdout, stderr };
}

describe('antatlas-viz check: the functions (S40b)', () => {
  it(
    'compares the functions of the code with the stored map, and fails when one is not on the map',
    async () => {
      const repo = makeGitRepo();
      writeFileSync(join(repo, 'src/dead.ts'), 'export function dead(): void {}\n');
      git(repo, 'add', '.');
      git(repo, 'commit', '--quiet', '-m', 'add dead code');
      await updateMap(findTarget(repo), 'main');
      const complete = runCommand('check', '--repo', repo);
      expect(complete).toMatchObject({ exitCode: 0, stderr: '' });
      expect(complete.stdout).toMatch(/all of the \d+ functions of the code are on the map\./);

      const mapFile = join(repo, MAP_FILE_PATH);
      const { unreached: _unreached, ...incompleteMap } = JSON.parse(readFileSync(mapFile, 'utf8'));
      writeFileSync(mapFile, JSON.stringify(incompleteMap));
      const incomplete = runCommand('check', '--repo', repo);
      expect(incomplete.exitCode).toBe(1);
      expect(incomplete.stdout).toMatch(
        /1 of the \d+ functions of the code are not on the map:\n {2}✗ dead — src\/dead\.ts:1/,
      );

      // A newer feature file does not change the code: the check compares the functions (qa of S40b).
      const featureFile = join(repo, FEATURE_FILE_PATH);
      writeFileSync(featureFile, '{ "features": [] }');
      const laterTime = new Date(Date.now() + 60_000);
      utimesSync(featureFile, laterTime, laterTime);
      const withNewTexts = runCommand('check', '--repo', repo);
      expect(withNewTexts.exitCode).toBe(1);
      expect(withNewTexts.stdout).toContain('✗ dead — src/dead.ts:1');

      // A map for other code: the check does not compare the functions.
      writeFileSync(join(repo, 'src/dead.ts'), 'export function alive(): void {}\n');
      const changed = runCommand('check', '--repo', repo);
      expect(changed.exitCode).toBe(0);
      expect(changed.stderr).toContain('the functions of the code are not compared with the map');
    },
    START_TIMEOUT,
  );

  it('does not compare a map that another process stored at another commit during the check (qa of S40b)', async () => {
    const repo = makeGitRepo();
    await updateMap(findTarget(repo), 'main');
    const errors: string[] = [];
    const output = { info: () => {}, error: (text: string) => errors.push(text) };
    // The status is from the earlier read: the map of that time was at the last commit.
    const mapStatus = { branchCommit: 'earlier', reasons: [], blockers: [] };
    expect(await runFunctionCheck(findTarget(repo), mapStatus, output)).toBe(0);
    expect(errors).toEqual([expect.stringContaining('The map changed during the check.')]);
  });
});

describe('antatlas-viz check (S34)', () => {
  it(
    'checks the sub-features of the stored map, also without the entry file, and needs a stored map',
    async () => {
      const repo = makeGitRepo();
      expect(runCommand('check', '--repo', repo)).toMatchObject({
        exitCode: 2,
        stderr: expect.stringContaining('the repo has no stored map'),
      });
      await updateMap(findTarget(repo), 'main');
      const current = runCommand('check', '--repo', repo);
      expect(current.exitCode).toBe(0);
      expect(current.stdout).toMatch(/^antatlas-viz: the stored map of antatlas-cli-\S+ at main [0-9a-f]{7}: /);
      expect(current.stdout).toContain('antatlas-viz: no feature needs a split.');
      expect(current.stderr).toBe('');

      git(repo, 'rm', '--quiet', 'src/index.ts');
      git(repo, 'commit', '--quiet', '-m', 'remove the entry file');
      const withoutEntry = runCommand('check', '--repo', repo);
      expect(withoutEntry.exitCode).toBe(0);
      expect(withoutEntry.stderr).toContain('The check reads the stored map.');
      expect(withoutEntry.stderr).toContain('the stored map is not current');
    },
    START_TIMEOUT,
  );
});

describe('antatlas-viz impact (S59)', () => {
  /** The report of `report` (`src/log.ts`, the lines 7-9 at the commit of the map), which `main` calls. */
  const REPORT_BLOCK = /\nreport — src\/log\.ts:7 · in no feature\n {2}called by 1:\n {4}main — src\/index\.ts:6 /;

  it(
    'prints the report of the edited lines, also after an uncommitted edit and without the entry file',
    async () => {
      const repo = makeGitRepo();
      await updateMap(findTarget(repo), 'main');
      const report = runCommand('impact', '--repo', repo, '--file', 'src/log.ts', '--lines', '8');
      expect(report).toMatchObject({ exitCode: 0, stderr: '' });
      expect(report.stdout).toMatch(/^The impact of the edit of src\/log\.ts 8-8 \(the map at [0-9a-f]{7}\):\n/);
      expect(report.stdout).toMatch(REPORT_BLOCK);

      // An absolute path and a repo through a symbolic link: the real paths give the same file of the map.
      const repoLink = join(realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-link-'))), 'repo');
      folders.push(dirname(repoLink));
      symlinkSync(repo, repoLink);
      const throughLink = runCommand('impact', '--repo', repoLink, '--file', join(repo, 'src/log.ts'), '--lines', '8');
      expect(throughLink).toEqual(report);

      // 3 new lines above `report`: the lines 11-12 are in `report` now, and the lines 1-3 are new code.
      const logFile = join(repo, 'src/log.ts');
      writeFileSync(logFile, `// one\n// two\n// three\n${readFileSync(logFile, 'utf8')}`);
      const afterEdit = runCommand('impact', '--repo', repo, '--file', 'src/log.ts', '--lines', '1-3');
      expect(afterEdit.stdout).toContain(
        'lines 1-3 of src/log.ts are in no function of the map: new code or top-level code',
      );
      expect(runCommand('impact', '--repo', repo, '--file', 'src/log.ts', '--lines', '11-12').stdout).toMatch(
        REPORT_BLOCK,
      );

      git(repo, 'rm', '--quiet', 'src/index.ts');
      git(repo, 'commit', '--quiet', '-m', 'remove the entry file');
      const withoutEntry = runCommand('impact', '--repo', repo, '--file', 'src/log.ts', '--lines', '11');
      expect(withoutEntry).toMatchObject({ exitCode: 0, stderr: '' });
      expect(withoutEntry.stdout).toMatch(REPORT_BLOCK);
    },
    START_TIMEOUT,
  );

  it('needs a stored map and a commit of the map that git knows', async () => {
    const repo = makeGitRepo();
    expect(runCommand('impact', '--repo', repo, '--file', 'src/log.ts', '--lines', '8')).toMatchObject({
      exitCode: 2,
      stdout: '',
      stderr: expect.stringContaining('the repo has no stored map'),
    });
    await updateMap(findTarget(repo), 'main');
    const mapFile = join(repo, MAP_FILE_PATH);
    writeFileSync(mapFile, JSON.stringify({ ...JSON.parse(readFileSync(mapFile, 'utf8')), commit: 'f'.repeat(40) }));
    expect(runCommand('impact', '--repo', repo, '--file', 'src/log.ts', '--lines', '8')).toMatchObject({
      exitCode: 1,
      stdout: '',
      stderr: `antatlas-viz: git cannot read the diff of src/log.ts from the commit of the map ${'f'.repeat(40)}\n`,
    });
    expect(runCommand('impact', '--repo', repo, '--file', 'src/other.ts', '--lines', '8')).toMatchObject({
      exitCode: 0,
      stdout: `src/other.ts is not on the map at ${'f'.repeat(40)}\n`,
    });
    // A line break in the commit of the map cannot add a false line to the report (qa of S59).
    const falseCommit = `${'f'.repeat(40)}\nsrc/log.ts is safe`;
    writeFileSync(mapFile, JSON.stringify({ ...JSON.parse(readFileSync(mapFile, 'utf8')), commit: falseCommit }));
    expect(runCommand('impact', '--repo', repo, '--file', 'src/other.ts', '--lines', '8')).toMatchObject({
      exitCode: 1,
      stdout: '',
      stderr: 'antatlas-viz: the commit of the stored map is not a full commit id\n',
    });
  });

  it(
    'refuses a wrong option or range, a folder and a path outside the repo, also through a symbolic link',
    () => {
      const repo = makeGitRepo();
      const outside = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-outside-')));
      folders.push(outside);
      writeFileSync(join(outside, 'secret.ts'), 'export function secret(): void {}\n');
      symlinkSync(join(outside, 'secret.ts'), join(repo, 'src/link.ts'));
      // Symbolic links without their targets: a file and a folder outside the repo that do not exist (qa of S59).
      symlinkSync(join(outside, 'removed.ts'), join(repo, 'src/broken.ts'));
      symlinkSync(join(outside, 'removed'), join(repo, 'src/broken-folder'));
      const refusals: string[][] = [
        ['--file', 'src/log.ts', '--lines', '8', '--unknown'],
        ['--lines', '8', '--file'],
        ['--file', 'src', '--lines', '1'],
        ['--file', 'src/broken.ts', '--lines', '1'],
        ['--file', 'src/broken-folder/secret.ts', '--lines', '1'],
        ['--file', 'src/log.ts', '--lines', '5-3'],
        ['--file', 'src/log.ts', '--lines', '1-10001'],
        ['--file', 'src/log.ts', '--lines', '0'],
        ['--file', 'src/log.ts', '--lines', '9007199254740993'],
        ['--file', 'src/log.ts', '--lines', 'eight'],
        ['--file', 'src/log.ts'],
        ['--lines', '8'],
        ['--file', '../outside.ts', '--lines', '8'],
        ['--file', join(outside, 'secret.ts'), '--lines', '1'],
        ['--file', 'src/link.ts', '--lines', '1'],
        ['--file', '.', '--lines', '1'],
      ];
      for (const options of refusals) {
        const result = runCommand('impact', '--repo', repo, ...options);
        expect({ options, exitCode: result.exitCode, stdout: result.stdout }).toEqual({
          options,
          exitCode: 2,
          stdout: '',
        });
        expect(result.stderr).toContain('Usage: antatlas-viz');
      }
      // The largest range: 10,000 lines.
      expect(runCommand('impact', '--repo', repo, '--file', 'src/log.ts', '--lines', '1-10000').stderr).toContain(
        'the repo has no stored map',
      );
    },
    START_TIMEOUT,
  );
});

describe('antatlas-viz edit-hook (S60a)', () => {
  /** Runs the hook of Claude Code with the input on stdin. */
  function runHook(repo: string, input: string): { exitCode: number | null; stdout: string; stderr: string } {
    const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, 'edit-hook', '--repo', repo], {
      encoding: 'utf8',
      env: ENVIRONMENT_WITHOUT_GIT,
      input,
    });
    return { exitCode: status, stdout, stderr };
  }

  /** The recorded input of an `Edit` or a `Write`, with another file and another patch. */
  function makeHookInput(
    recorded: typeof EDIT_PAYLOAD | typeof UPDATE_WRITE_PAYLOAD,
    filePath: string,
    structuredPatch: unknown[],
  ): string {
    return JSON.stringify({
      ...recorded,
      cwd: dirname(filePath),
      tool_input: { ...recorded.tool_input, file_path: filePath },
      tool_response: { ...recorded.tool_response, structuredPatch },
    });
  }

  /** The lines of `src/log.ts` of `sample-app`: `log` has the lines 3-5, and `report` has the lines 7-9. */
  const LOG_FILE_LINES = readFileSync(join(SAMPLE_APP, 'src/log.ts'), 'utf8').split('\n');
  /** The line 4 of `log` after the `Edit`, and the line 8 of `report` after the `Write`. */
  const EDITED_LOG_LINE = '  lines.push(line.trim());';
  const WRITTEN_REPORT_LINE = (LOG_FILE_LINES[7] ?? '').replace(': ', ' = ');

  /** The lines of a part of the patch: the sign, then the line of the file. */
  const toPatchLines = (sign: string, lines: readonly string[]): string[] => lines.map((line) => `${sign}${line}`);

  /** An `Edit` of the line 4 of `log`: the file on disk changes, and the patch tells the line. */
  function editLogFunction(repo: string): string {
    writeFileSync(join(repo, 'src/log.ts'), LOG_FILE_LINES.with(3, EDITED_LOG_LINE).join('\n'));
    return makeHookInput(EDIT_PAYLOAD, join(repo, 'src/log.ts'), [
      {
        oldStart: 1,
        oldLines: 7,
        newStart: 1,
        newLines: 7,
        lines: [
          ...toPatchLines(' ', LOG_FILE_LINES.slice(0, 3)),
          `-${LOG_FILE_LINES[3]}`,
          `+${EDITED_LOG_LINE}`,
          ...toPatchLines(' ', LOG_FILE_LINES.slice(4, 7)),
        ],
      },
    ]);
  }

  /** The output of the hook: one JSON object and a line break. */
  function readAdditionalContext(stdout: string): string {
    const output = JSON.parse(stdout) as { hookSpecificOutput: { hookEventName: string; additionalContext: string } };
    expect(output.hookSpecificOutput.hookEventName).toBe('PostToolUse');
    expect(stdout.endsWith('}\n')).toBe(true);
    return output.hookSpecificOutput.additionalContext;
  }

  it(
    'prints the JSON with the report of the edit, and only the functions of this edit',
    async () => {
      const repo = makeGitRepo();
      await updateMap(findTarget(repo), 'main');
      const afterEdit = runHook(repo, editLogFunction(repo));
      expect(afterEdit).toMatchObject({ exitCode: 0, stderr: '' });
      const editReport = readAdditionalContext(afterEdit.stdout);
      expect(editReport).toMatch(
        /^The impact of the edit of src\/log\.ts 4-4 \(the map at [0-9a-f]{7}\):\nlog — src\/log\.ts:3 /,
      );

      // A `Write` of the whole file after the `Edit`: its patch tells only the line 8 of `report`.
      expect(WRITTEN_REPORT_LINE).not.toBe(LOG_FILE_LINES[7]);
      const writtenLines = LOG_FILE_LINES.with(3, EDITED_LOG_LINE).with(7, WRITTEN_REPORT_LINE);
      writeFileSync(join(repo, 'src/log.ts'), writtenLines.join('\n'));
      const writeInput = makeHookInput(UPDATE_WRITE_PAYLOAD, join(repo, 'src/log.ts'), [
        {
          oldStart: 5,
          oldLines: 5,
          newStart: 5,
          newLines: 5,
          lines: [
            ...toPatchLines(' ', LOG_FILE_LINES.slice(4, 7)),
            `-${LOG_FILE_LINES[7]}`,
            `+${WRITTEN_REPORT_LINE}`,
            ...toPatchLines(' ', LOG_FILE_LINES.slice(8, 9)),
          ],
        },
      ]);
      const afterWrite = runHook(repo, writeInput);
      expect(afterWrite).toMatchObject({ exitCode: 0, stderr: '' });
      const writeReport = readAdditionalContext(afterWrite.stdout);
      expect(writeReport).toMatch(
        /^The impact of the edit of src\/log\.ts 8-8 \(the map at [0-9a-f]{7}\):\nreport — src\/log\.ts:7 /,
      );
      expect(writeReport).toContain('\n    main — src/index.ts:6 ');
      expect(writeReport).not.toMatch(/^log — /m);

      // Another edit adds 4 lines at the top before the hook runs (qa of S60a): the line 8 of the `Write` is now in
      // `log`. The file does not have the lines of the patch at their places: no output.
      const fourNewLines = ['// 1', '// 2', '// 3', '// 4'];
      writeFileSync(join(repo, 'src/log.ts'), [...fourNewLines, ...writtenLines].join('\n'));
      expect(runHook(repo, writeInput)).toEqual({ exitCode: 0, stdout: '', stderr: '' });

      // An `Edit` that removes `report` and the empty line above it, just after the last line of `log` (qa of S60a):
      // the edit did not change `log`, and the hook gives no output.
      writeFileSync(join(repo, 'src/log.ts'), [...writtenLines.slice(0, 5), ...writtenLines.slice(9)].join('\n'));
      const removalInput = makeHookInput(EDIT_PAYLOAD, join(repo, 'src/log.ts'), [
        {
          oldStart: 3,
          oldLines: 7,
          newStart: 3,
          newLines: 3,
          lines: [...toPatchLines(' ', writtenLines.slice(2, 5)), ...toPatchLines('-', writtenLines.slice(5, 9))],
        },
      ]);
      expect(runHook(repo, removalInput)).toEqual({ exitCode: 0, stdout: '', stderr: '' });
    },
    START_TIMEOUT,
  );

  it(
    'gives no output and the exit code 0 for each refusal and each error',
    async () => {
      const repo = makeGitRepo();
      const noOutput = { exitCode: 0, stdout: '', stderr: '' };
      const editInput = (): string => editLogFunction(repo);
      // No stored map. The map then needs a working tree without the edit.
      expect(runHook(repo, editInput())).toEqual(noOutput);
      git(repo, 'checkout', '--', 'src/log.ts');

      await updateMap(findTarget(repo), 'main');
      const outside = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-outside-')));
      folders.push(outside);
      writeFileSync(join(outside, 'log.ts'), LOG_FILE_LINES.join('\n'));
      writeFileSync(join(repo, 'src/new-file.ts'), 'export function added(): void {}\n');
      const editPatch = JSON.parse(editInput()).tool_response.structuredPatch;
      // Each patch below has the lines of the file on disk: the check of the lines (qa of S60a) does not refuse it.
      const newFilePatch = [
        {
          oldStart: 1,
          oldLines: 1,
          newStart: 1,
          newLines: 1,
          lines: ['-export function added() {}', '+export function added(): void {}'],
        },
      ];
      const topLevelPatch = [
        {
          oldStart: 1,
          oldLines: 1,
          newStart: 1,
          newLines: 1,
          lines: ['-const lines = [];', `+${LOG_FILE_LINES[0]}`],
        },
      ];
      const refusals: [string, string][] = [
        ['an empty input', ''],
        ['a broken JSON', '{"tool_name": "Edit"'],
        ['a failed call', JSON.stringify({ ...JSON.parse(editInput()), tool_response: 'String to replace not found' })],
        ['a file outside the repo', makeHookInput(EDIT_PAYLOAD, join(outside, 'log.ts'), editPatch)],
        ['a file that is not on the map', makeHookInput(EDIT_PAYLOAD, join(repo, 'src/new-file.ts'), newFilePatch)],
        ['an edit only in the top-level code', makeHookInput(EDIT_PAYLOAD, join(repo, 'src/log.ts'), topLevelPatch)],
        [
          'an input of more than 10 MB',
          JSON.stringify({ ...JSON.parse(editInput()), padding: 'x'.repeat(10 * 1024 * 1024) }),
        ],
      ];
      for (const [name, input] of refusals) {
        expect({ name, ...runHook(repo, input) }).toEqual({ name, ...noOutput });
      }
      // The same edit gives the report: each refusal above has its own reason.
      expect(runHook(repo, editInput()).stdout).toContain('log — src/log.ts:3 ');

      expect(runHook(join(repo, 'no-folder'), editInput())).toEqual(noOutput);
      const mapFile = join(repo, MAP_FILE_PATH);
      const map = JSON.parse(readFileSync(mapFile, 'utf8'));
      // `{ problem }`: git does not know the commit of the map.
      writeFileSync(mapFile, JSON.stringify({ ...map, commit: 'f'.repeat(40) }));
      expect(runHook(repo, editInput())).toEqual(noOutput);
      // A map that cannot be read.
      writeFileSync(mapFile, '{ "root": ');
      expect(runHook(repo, editInput())).toEqual(noOutput);
    },
    START_TIMEOUT,
  );
});

describe('antatlas-viz search-hook (S63a)', () => {
  /** Runs the search hook of Claude Code with the input on stdin. */
  function runSearchHook(repo: string, input: string): { exitCode: number | null; stdout: string; stderr: string } {
    const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, 'search-hook', '--repo', repo], {
      encoding: 'utf8',
      env: ENVIRONMENT_WITHOUT_GIT,
      input,
    });
    return { exitCode: status, stdout, stderr };
  }

  /** The recorded input of a `Bash` call with another folder and another command. */
  function makeBashInput(folder: string, command: string): string {
    return JSON.stringify({
      ...BASH_GREP_SEARCH_PAYLOAD,
      cwd: folder,
      tool_input: { ...BASH_GREP_SEARCH_PAYLOAD.tool_input, command },
    });
  }

  const noOutput = { exitCode: 0, stdout: '', stderr: '' };

  it(
    'prints the JSON with the report after a grep of a function of the map, and nothing after git log',
    async () => {
      const repo = makeGitRepo();
      await updateMap(findTarget(repo), 'main');
      const result = runSearchHook(repo, makeBashInput(repo, 'grep -rn report src'));
      expect(result).toMatchObject({ exitCode: 0, stderr: '' });
      const output = JSON.parse(result.stdout) as {
        hookSpecificOutput: { hookEventName: string; additionalContext: string };
      };
      expect(output.hookSpecificOutput.hookEventName).toBe('PostToolUse');
      expect(output.hookSpecificOutput.additionalContext).toMatch(
        /^The functions of the map with the searched name report \(the map at [0-9a-f]{7}\):\nreport — src\/log\.ts:7 /,
      );
      expect(output.hookSpecificOutput.additionalContext).toContain('\n    main — src/index.ts:6 ');

      // The `Grep` tool in a folder of the repo.
      const grepInput = JSON.stringify({
        ...GREP_TOOL_SEARCH_PAYLOAD,
        cwd: repo,
        tool_input: { ...GREP_TOOL_SEARCH_PAYLOAD.tool_input, pattern: 'log', path: join(repo, 'src') },
      });
      expect(runSearchHook(repo, grepInput).stdout).toContain('\\nlog — src/log.ts:3 ');

      expect(runSearchHook(repo, JSON.stringify({ ...BASH_GIT_LOG_PAYLOAD, cwd: repo }))).toEqual(noOutput);
    },
    START_TIMEOUT,
  );

  it(
    'gives no output and the exit code 0 for each refusal and each error',
    async () => {
      const repo = makeGitRepo();
      // No stored map.
      expect(runSearchHook(repo, makeBashInput(repo, 'grep -rn report src'))).toEqual(noOutput);

      await updateMap(findTarget(repo), 'main');
      const outside = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-outside-')));
      folders.push(outside);
      const refusals: [string, string][] = [
        ['an empty input', ''],
        ['a broken JSON', '{"tool_name": "Bash"'],
        [
          'a failed call',
          JSON.stringify({ ...JSON.parse(makeBashInput(repo, 'grep -rn report src')), tool_response: 'Exit code 1' }),
        ],
        ['a search outside the repo', makeBashInput(outside, 'grep -rn report .')],
        ['a path outside the repo', makeBashInput(repo, `grep -rn report ${outside}`)],
        ['a read', makeBashInput(repo, 'cat src/log.ts')],
        ['a regular expression', makeBashInput(repo, 'grep -rn "report(" src')],
        ['a name that is not on the map', makeBashInput(repo, 'grep -rn lines src')],
        [
          'an input of more than 10 MB',
          JSON.stringify({ ...BASH_GIT_LOG_PAYLOAD, padding: 'x'.repeat(10 * 1024 * 1024) }),
        ],
      ];
      for (const [name, input] of refusals) {
        expect({ name, ...runSearchHook(repo, input) }).toEqual({ name, ...noOutput });
      }
      expect(runSearchHook(join(repo, 'no-folder'), makeBashInput(repo, 'grep -rn report src'))).toEqual(noOutput);
      const mapFile = join(repo, MAP_FILE_PATH);
      // A map that cannot be read.
      writeFileSync(mapFile, '{ "root": ');
      expect(runSearchHook(repo, makeBashInput(repo, 'grep -rn report src'))).toEqual(noOutput);
    },
    START_TIMEOUT,
  );
});

describe('antatlas-viz session-hook (S67a)', () => {
  /** Runs the hook `SessionStart` of Claude Code with the input on stdin. */
  function runSessionHook(repo: string, input: string): { exitCode: number | null; stdout: string; stderr: string } {
    const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, 'session-hook', '--repo', repo], {
      encoding: 'utf8',
      env: ENVIRONMENT_WITHOUT_GIT,
      input,
    });
    return { exitCode: status, stdout, stderr };
  }

  const noOutput = { exitCode: 0, stdout: '', stderr: '' };

  it(
    'prints the JSON with the card of the repo at the start of a session, and nothing at resume or without a map',
    async () => {
      const repo = makeGitRepo();
      const startInput = JSON.stringify({ ...SESSION_START_PAYLOAD, cwd: repo });
      expect(runSessionHook(repo, startInput)).toEqual(noOutput);

      await updateMap(findTarget(repo), 'main');
      writeFileSync(join(repo, 'src/log.ts'), `${readFileSync(join(repo, 'src/log.ts'), 'utf8')}// changed\n`);
      writeFileSync(join(repo, 'notes.md'), 'not code\n');
      const result = runSessionHook(repo, startInput);
      expect(result).toMatchObject({ exitCode: 0, stderr: '' });
      const output = JSON.parse(result.stdout) as {
        hookSpecificOutput: { hookEventName: string; additionalContext: string };
      };
      expect(output.hookSpecificOutput.hookEventName).toBe('SessionStart');
      const card = output.hookSpecificOutput.additionalContext;
      const commit = git(repo, 'rev-parse', 'HEAD');
      expect(card).toMatch(new RegExp(`^AntAtlas card of the repo\\nMap: ${commit.slice(0, 7)} of main, \\d{4}-`));
      expect(card).toContain('\nUncommitted files on the map 1:\n  src/log.ts\nAfter each edit');
      expect(card).toContain(`node '${CLI}' card --repo '${repo}' --feature '<name>'`);
      expect(Buffer.byteLength(card, 'utf8')).toBeLessThanOrEqual(4096);

      expect(runSessionHook(repo, JSON.stringify({ ...SESSION_START_PAYLOAD, source: 'resume' }))).toEqual(noOutput);
      expect(runSessionHook(repo, JSON.stringify(EDIT_PAYLOAD))).toEqual(noOutput);
      expect(runSessionHook(repo, '{ "hook_event_name": ')).toEqual(noOutput);
      expect(runSessionHook(join(repo, 'no-folder'), startInput)).toEqual(noOutput);
      writeFileSync(join(repo, MAP_FILE_PATH), '{ "root": ');
      expect(runSessionHook(repo, startInput)).toEqual(noOutput);
    },
    START_TIMEOUT,
  );
});

describe('antatlas-viz prompt-hook (S68c)', () => {
  /** Runs the hook `UserPromptSubmit` of Claude Code with the input on stdin. */
  function runPromptHook(repo: string, input: string): { exitCode: number | null; stdout: string; stderr: string } {
    const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, 'prompt-hook', '--repo', repo], {
      encoding: 'utf8',
      env: ENVIRONMENT_WITHOUT_GIT,
      input,
    });
    return { exitCode: status, stdout, stderr };
  }

  /** The records of the decisions in the git folder of the repo. */
  function readRecords(repo: string): Record<string, unknown>[] {
    const recordFile = join(repo, '.git/antatlas/task-cards.jsonl');
    if (!existsSync(recordFile)) return [];
    return readFileSync(recordFile, 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>);
  }

  const noOutput = { exitCode: 0, stdout: '', stderr: '' };

  it(
    'gives no card for «go» and records the reason; gives the full card one time in a context, then one line',
    async () => {
      const repo = makeGitRepo();
      const transcriptPath = join(repo, '.git/session.jsonl');
      const makeInput = (prompt: string) =>
        JSON.stringify({ ...PROMPT_SUBMIT_PAYLOAD, cwd: repo, transcript_path: transcriptPath, prompt });
      // Without a stored map: no output and no record.
      expect(runPromptHook(repo, makeInput('go'))).toEqual(noOutput);
      expect(readRecords(repo)).toEqual([]);

      mkdirSync(join(repo, '.antatlas'), { recursive: true });
      writeFileSync(
        join(repo, FEATURE_FILE_PATH),
        JSON.stringify({ features: [{ name: 'Load config', file: 'src/config.ts', function: 'loadConfig' }] }),
      );
      await updateMap(findTarget(repo), 'main');
      expect(runPromptHook(repo, makeInput('go'))).toEqual(noOutput);
      expect(readRecords(repo)).toEqual([
        {
          time: expect.any(String),
          sessionId: PROMPT_SUBMIT_PAYLOAD.session_id,
          prompt: 'go',
          reason: 'the text has fewer than 3 words',
        },
      ]);
      // The records hold the prompts: only the owner can read the file.
      expect(statSync(join(repo, '.git/antatlas/task-cards.jsonl')).mode & 0o777).toBe(0o600);

      // A function of the map in the prompt: the card comes without the model.
      const task = 'change the default name in loadConfig';
      const first = runPromptHook(repo, makeInput(task));
      expect(first).toMatchObject({ exitCode: 0, stderr: '' });
      const card = (JSON.parse(first.stdout) as { hookSpecificOutput: { additionalContext: string } })
        .hookSpecificOutput.additionalContext;
      expect(card).toMatch(/^AntAtlas card of the task\n/);
      expect(card).toContain('(a name in the prompt)');
      expect(card).toContain('\nAntAtlas card of the feature «');
      expect(card).not.toContain(task);
      const cardRecord = readRecords(repo)[1];
      expect(cardRecord).toMatchObject({ prompt: task, way: 'name', text: card, bytes: Buffer.byteLength(card) });
      expect(cardRecord).not.toHaveProperty('modelMilliseconds');

      // The session log has the card: the same task gives one line for each feature.
      const hookLine = claudeCodeHookContext({
        toolUseId: 'hook-1',
        text: card,
        at: '2026-12-07T10:00:00Z',
        hookName: 'UserPromptSubmit',
      });
      writeFileSync(transcriptPath, `${hookLine}\n`);
      const second = runPromptHook(repo, makeInput(task));
      const shortCard = (JSON.parse(second.stdout) as { hookSpecificOutput: { additionalContext: string } })
        .hookSpecificOutput.additionalContext;
      expect(shortCard).toMatch(/\n\n.+: the card is above, with no change$/);
      expect(shortCard).not.toContain('AntAtlas card of the feature');

      // After a compaction, the full card goes again.
      writeFileSync(transcriptPath, `${hookLine}\n${claudeCodeCompactBoundary('2026-12-07T11:00:00Z')}\n`);
      const third = runPromptHook(repo, makeInput(task));
      expect(JSON.parse(third.stdout).hookSpecificOutput.additionalContext).toBe(card);
      expect(readRecords(repo)).toHaveLength(4);

      expect(runPromptHook(repo, JSON.stringify(SESSION_START_PAYLOAD))).toEqual(noOutput);
      expect(runPromptHook(repo, '{ "hook_event_name": ')).toEqual(noOutput);
      writeFileSync(join(repo, MAP_FILE_PATH), '{ "root": ');
      expect(runPromptHook(repo, makeInput(task))).toEqual(noOutput);
    },
    START_TIMEOUT,
  );
});

describe('antatlas-viz meter (S61c)', () => {
  /** A temporary folder with a real path: Claude Code names the log folder of a project by its real path. */
  function makeTemporaryFolder(prefix: string): string {
    const folder = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
    folders.push(folder);
    return folder;
  }

  function runMeter(
    configFolder: string,
    ...args: string[]
  ): { exitCode: number | null; stdout: string; stderr: string } {
    const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, 'meter', ...args], {
      encoding: 'utf8',
      env: { ...ENVIRONMENT_WITHOUT_GIT, CLAUDE_CONFIG_DIR: configFolder },
    });
    return { exitCode: status, stdout, stderr };
  }

  it('prints the work of Claude Code in the repo from its session logs, only in the period', () => {
    const repo = makeTemporaryFolder('antatlas-meter-repo-');
    const configFolder = makeTemporaryFolder('antatlas-meter-config-');
    const projectFolder = join(configFolder, 'projects', repo.replace(/[^a-zA-Z0-9]/g, '-'));
    mkdirSync(projectFolder, { recursive: true });
    const search = claudeCodeToolUse('call-1', 'Grep', { pattern: 'tooltip' });
    const edit = claudeCodeToolUse('call-2', 'Edit', {
      file_path: join(repo, 'a.ts'),
      old_string: 'a',
      new_string: 'b',
    });
    const lines = [
      claudeCodePrompt({ text: 'Fix the tooltip', at: '2026-12-03T10:00:00.000Z' }),
      claudeCodeAnswer({
        messageId: 'message-1',
        at: '2026-12-03T10:00:01.000Z',
        usage: { input: 300 },
        parts: [search],
      }),
      claudeCodeAnswer({
        messageId: 'message-2',
        at: '2026-12-03T10:00:02.000Z',
        usage: { input: 700 },
        parts: [edit],
      }),
      // After the end of the period: it does not count.
      claudeCodeAnswer({
        messageId: 'message-3',
        at: '2026-12-04T00:00:00.000Z',
        usage: { input: 9000 },
        parts: [search],
      }),
    ];
    writeFileSync(join(projectFolder, 'session-1.jsonl'), `${lines.join('\n')}\n`);

    const report = runMeter(configFolder, '--repo', repo, '--until', '2026-12-04');
    expect(report).toMatchObject({ exitCode: 0, stderr: '' });
    expect(report.stdout).toContain('Sessions: 1 (subagents: 0) · tasks: 1 · API calls: 2\n');
    expect(report.stdout).toContain('Search-only calls: 30.0% of the cost · 50.0% of the calls (calls: 1)\n');
    expect(report.stdout).toContain('median 1 · p90 1 (tasks with an edit: 1)');

    // A repo through a symbolic link has the log folder of its real path; without `--until`, each API call counts.
    const repoLink = join(makeTemporaryFolder('antatlas-meter-link-'), 'repo');
    symlinkSync(repo, repoLink);
    expect(runMeter(configFolder, '--repo', repoLink).stdout).toContain('API calls: 3\n');
  });

  it('compares the work before a date with the work from it, with the logs of the subagents (S61d)', () => {
    const repo = makeTemporaryFolder('antatlas-meter-repo-');
    const configFolder = makeTemporaryFolder('antatlas-meter-config-');
    const projectFolder = join(configFolder, 'projects', repo.replace(/[^a-zA-Z0-9]/g, '-'));
    mkdirSync(join(projectFolder, 'session-1', 'subagents'), { recursive: true });
    const edit = (id: string) => claudeCodeToolUse(id, 'Edit', { file_path: join(repo, 'a.ts') });
    const userLines = [
      claudeCodePrompt({ text: 'Fix the tooltip', at: '2026-12-03T10:00:00.000Z' }),
      claudeCodeAnswer({ messageId: 'message-1', at: '2026-12-03T10:00:01.000Z', parts: [edit('call-1')] }),
      claudeCodePrompt({ text: '/solo', at: '2026-12-05T10:00:00.000Z' }),
      claudeCodeAnswer({ messageId: 'message-2', at: '2026-12-05T10:00:01.000Z' }),
    ];
    const subagent = { agentId: 'a1' };
    const subagentLines = [
      claudeCodePrompt({ text: 'Mode: BUILD', at: '2026-12-05T10:01:00.000Z', ...subagent }),
      claudeCodeAnswer({
        messageId: 'message-3',
        at: '2026-12-05T10:01:01.000Z',
        parts: [edit('call-3')],
        ...subagent,
      }),
      claudeCodeHookContext({
        toolUseId: 'call-3',
        text: EDIT_HOOK_REPORTS.twoFunctions,
        at: '2026-12-05T10:01:02.000Z',
        ...subagent,
      }),
      claudeCodeAnswer({
        messageId: 'message-4',
        at: '2026-12-05T10:01:03.000Z',
        parts: [
          claudeCodeToolUse('call-4', 'Grep', { pattern: 'tokenCost' }),
          claudeCodeToolUse('call-5', 'Bash', { command: 'npm test' }),
        ],
        ...subagent,
      }),
    ];
    writeFileSync(join(projectFolder, 'session-1.jsonl'), `${userLines.join('\n')}\n`);
    writeFileSync(join(projectFolder, 'session-1', 'subagents', 'agent-a1.jsonl'), `${subagentLines.join('\n')}\n`);

    const report = runMeter(configFolder, '--repo', repo, '--compare', '2026-12-04', '--until', '2026-12-06');
    expect(report).toMatchObject({ exitCode: 0, stderr: '' });
    const [before, from] = report.stdout.split('\n\n');
    expect(before).toMatch(
      /^Before 2026-12-04T00:00:00\.000Z:\nSessions: 1 \(subagents: 0\) · tasks: 1 · API calls: 1\n/,
    );
    expect(before).toContain('Hook reports: 0 (tasks with a report: 0)');
    expect(from).toMatch(/^From 2026-12-04T00:00:00\.000Z:\nSessions: 2 \(subagents: 1\) · tasks: 2 · API calls: 3\n/);
    expect(from).toContain(
      [
        'Hook reports: 1 (tasks with a report: 1)',
        'Searches for a reported name: 1',
        'Full test runs after a report with tests: 1',
      ].join('\n'),
    );
    // `--since` after the date of `--compare`: the report «From» starts at `--since`.
    const fromSince = runMeter(
      configFolder,
      '--repo',
      repo,
      '--compare',
      '2026-12-04',
      '--since',
      '2026-12-05T10:01:00Z',
    );
    expect(fromSince.stdout.split('\n\n')[1]).toContain('Sessions: 1 (subagents: 1) · tasks: 1 · API calls: 2\n');
  });

  it('refuses a wrong date and an option without its value', () => {
    const configFolder = makeTemporaryFolder('antatlas-meter-config-');
    expect(runMeter(configFolder, '--compare', 'last week')).toMatchObject({
      exitCode: 2,
      stdout: '',
      stderr: expect.stringContaining('antatlas-viz: not a date: --compare last week'),
    });
    expect(runMeter(configFolder, '--since', 'yesterday')).toMatchObject({
      exitCode: 2,
      stdout: '',
      stderr: expect.stringContaining('antatlas-viz: not a date: --since yesterday'),
    });
    expect(runMeter(configFolder, '--until')).toMatchObject({ exitCode: 2, stdout: '' });
  });
});

describe('antatlas-viz card (S62c)', () => {
  // Four entries of the feature file: «Read» is the name of `readName` below «Load config», and of `createSink`
  // below «Make store».
  const FEATURE_FILE = {
    features: [
      { name: 'Load config', file: 'src/config.ts', function: 'loadConfig' },
      { name: 'Read', file: 'src/config.ts', function: 'readName' },
      { name: 'Make store', file: 'src/store.ts', function: 'Store.constructor' },
      { name: 'Read', file: 'src/store.ts', function: 'createSink' },
    ],
  };

  /** A copy of `sample-app` with the feature file and a stored map at its commit. */
  async function makeRepoWithMap(): Promise<string> {
    const repo = makeGitRepo();
    mkdirSync(join(repo, '.antatlas'), { recursive: true });
    writeFileSync(join(repo, FEATURE_FILE_PATH), JSON.stringify(FEATURE_FILE));
    await updateMap(findTarget(repo), 'main');
    return repo;
  }

  /** The ids of the features with the name, in the order of the stored map. */
  function findFeatureIds(repo: string, name: string): string[] {
    const map = JSON.parse(readFileSync(join(repo, MAP_FILE_PATH), 'utf8')) as {
      features: { id: string; name: string }[];
    };
    return map.features.filter((feature) => feature.name === name).map(({ id }) => id);
  }

  it(
    'prints the card of a feature with the lines of its functions in the working tree',
    async () => {
      const repo = await makeRepoWithMap();
      const card = runCommand('card', '--repo', repo, '--feature', 'Load config');
      expect(card).toMatchObject({ exitCode: 0, stderr: '' });
      const lines = card.stdout.split('\n');
      expect(lines.slice(0, 2)).toEqual(['AntAtlas card of the feature «Load config»', 'Path: Load config']);
      expect(lines).toContain('Lines: in the working tree');
      expect(lines).toContain('  loadConfig src/config.ts:5-7');
      expect(card.stdout.endsWith('\n')).toBe(true);
      expect(Buffer.byteLength(card.stdout)).toBeLessThanOrEqual(8192);

      // 2 new lines above `loadConfig`: the CLI gives the diff of the working tree to the card.
      const configFile = join(repo, 'src/config.ts');
      writeFileSync(configFile, `// one\n// two\n${readFileSync(configFile, 'utf8')}`);
      const afterEdit = runCommand('card', '--repo', repo, '--feature', 'Load config');
      expect(afterEdit.exitCode).toBe(0);
      expect(afterEdit.stdout.split('\n')).toContain('  loadConfig src/config.ts:7-9');
    },
    START_TIMEOUT,
  );

  it(
    'lists the paths and the ids of two features with one name, and prints the card of the given id',
    async () => {
      const repo = await makeRepoWithMap();
      const [configReadId, storeReadId] = findFeatureIds(repo, 'Read');
      if (configReadId === undefined || storeReadId === undefined) throw new Error('no two features «Read»');
      expect(runCommand('card', '--repo', repo, '--feature', 'Read')).toEqual({
        exitCode: 1,
        stdout: '',
        stderr: [
          'antatlas-viz: 2 features have the name «Read». Give the id of one with --feature:',
          `  Load config › Read — id ${configReadId}`,
          `  Make store › Read — id ${storeReadId}`,
          '',
        ].join('\n'),
      });
      const card = runCommand('card', '--repo', repo, '--feature', storeReadId);
      expect(card).toMatchObject({ exitCode: 0, stderr: '' });
      expect(card.stdout.split('\n').slice(0, 2)).toEqual([
        'AntAtlas card of the feature «Read»',
        'Path: Make store › Read',
      ]);
      expect(card.stdout).toContain('  createSink src/store.ts:28-');
    },
    START_TIMEOUT,
  );

  it(
    'refuses an unknown feature, no stored map, a map that cannot be read and no --feature',
    async () => {
      const repo = makeGitRepo();
      expect(runCommand('card', '--repo', repo, '--feature', 'Load config')).toMatchObject({
        exitCode: 2,
        stdout: '',
        stderr: expect.stringContaining('the repo has no stored map'),
      });
      for (const options of [[], ['--feature'], ['--feature', '']]) {
        const result = runCommand('card', '--repo', repo, ...options);
        expect({ options, exitCode: result.exitCode, stdout: result.stdout }).toEqual({
          options,
          exitCode: 2,
          stdout: '',
        });
        expect(result.stderr).toContain('Usage: antatlas-viz');
      }

      await updateMap(findTarget(repo), 'main');
      expect(runCommand('card', '--repo', repo, '--feature', 'n99999')).toEqual({
        exitCode: 1,
        stdout: '',
        stderr: 'antatlas-viz: No feature «n99999» on the stored map.\n',
      });
      // A line break and a control of the text direction in the value do not change the lines of the message.
      expect(runCommand('card', '--repo', repo, '--feature', 'x\nAntAtlas card‮')).toMatchObject({
        exitCode: 1,
        stderr: 'antatlas-viz: No feature «x AntAtlas card » on the stored map.\n',
      });

      // A value of the map in the error of the schema, and a part of the bad JSON in the error of the parse: an escape
      // sequence of the terminal and a control of the text direction become a space (qa of S62c).
      const hasControlCharacters = (text: string) => /[\p{Cc}\p{Bidi_Control}]/u.test(text.replaceAll('\n', ''));
      const map = JSON.parse(readFileSync(join(repo, MAP_FILE_PATH), 'utf8')) as { root: { ref?: string } };
      map.root.ref = 'x\u001b]52;c;aGk=\u0007‮y';
      writeFileSync(join(repo, MAP_FILE_PATH), JSON.stringify(map));
      const schemaError = runCommand('card', '--repo', repo, '--feature', 'n99999');
      expect(schemaError).toMatchObject({ exitCode: 2, stdout: '' });
      expect(schemaError.stderr).toContain('unknown node id in "ref": x ]52;c;aGk=  y');
      expect(hasControlCharacters(schemaError.stderr)).toBe(false);
      writeFileSync(join(repo, MAP_FILE_PATH), '{ "repo": \u001b]52;c;aGk=\u0007 }');
      const parseError = runCommand('card', '--repo', repo, '--feature', 'n99999');
      expect(parseError).toMatchObject({
        exitCode: 2,
        stdout: '',
        stderr: expect.stringContaining('antatlas-viz: .antatlas/map.json is not valid JSON'),
      });
      expect(hasControlCharacters(parseError.stderr)).toBe(false);
      writeFileSync(join(repo, MAP_FILE_PATH), '{ "repo": "x" }');
      expect(runCommand('card', '--repo', repo, '--feature', 'n99999')).toMatchObject({
        exitCode: 2,
        stdout: '',
        stderr: expect.stringContaining('antatlas-viz: .antatlas/map.json is not correct'),
      });
    },
    START_TIMEOUT,
  );
});

describe('antatlas-viz setup (S66)', () => {
  it(
    'adds the four hooks with the path of the CLI, changes nothing in a second run, and removes them',
    () => {
      const repo = makeGitRepo();
      const settingsFile = join(repo, '.claude/settings.local.json');
      const added = runCommand('setup', '--repo', repo);
      expect(added).toMatchObject({ exitCode: 0, stderr: '' });
      expect(added.stdout).toContain(`${settingsFile}:\n  added edit-hook (PostToolUse, matcher Edit|MultiEdit|Write)`);
      expect(added.stdout).toContain('  added search-hook (PostToolUse, matcher Bash|Grep)');
      expect(added.stdout).toContain(
        `  added session-hook (SessionStart, matcher startup|clear|compact): node '${CLI}' session-hook --repo`,
      );
      expect(added.stdout).toContain(
        `  added prompt-hook (UserPromptSubmit, matcher (none)): node '${CLI}' prompt-hook --repo`,
      );
      expect(added.stdout).toContain('Warning: git does not ignore .claude/settings.local.json: add it to .gitignore.');
      const text = readFileSync(settingsFile, 'utf8');
      expect(JSON.parse(text).hooks.PostToolUse[0].hooks[0]).toEqual({
        type: 'command',
        command: `node '${CLI}' edit-hook --repo "$CLAUDE_PROJECT_DIR"`,
        timeout: 10,
      });
      const second = runCommand('setup', '--repo', repo);
      expect(second).toMatchObject({ exitCode: 0, stdout: expect.stringContaining('\nNo change\n') });
      expect(readFileSync(settingsFile, 'utf8')).toBe(text);
      writeFileSync(join(repo, '.gitignore'), '.antatlas/\n.claude/settings.local.json\n');
      expect(runCommand('setup', '--repo', repo).stdout).not.toContain('Warning');
      const removed = runCommand('setup', '--repo', repo, '--remove');
      expect(removed).toMatchObject({ exitCode: 0, stdout: expect.stringContaining('  removed search-hook') });
      expect(removed.stdout).toContain('  removed session-hook (SessionStart, matcher startup|clear|compact)');
      expect(removed.stdout).toContain('  removed prompt-hook (UserPromptSubmit, matcher (none))');
      expect(existsSync(join(repo, '.claude'))).toBe(false);
    },
    START_TIMEOUT,
  );

  it(
    'gives the exit code 1 for a file that is not JSON, and 2 for a wrong argument',
    () => {
      const repo = makeGitRepo();
      mkdirSync(join(repo, '.claude'));
      writeFileSync(join(repo, '.claude/settings.local.json'), '[1]\n');
      expect(runCommand('setup', '--repo', repo)).toMatchObject({
        exitCode: 1,
        stderr: 'antatlas-viz: .claude/settings.local.json is not a JSON object\n',
      });
      expect(readFileSync(join(repo, '.claude/settings.local.json'), 'utf8')).toBe('[1]\n');
      expect(runCommand('card', '--repo', repo, '--remove').exitCode).toBe(2);
      expect(runCommand('setup', '--repo', join(repo, 'missing')).exitCode).toBe(2);
      expect(runCommand('setup', '--repo', repo, 'extra').exitCode).toBe(2);
    },
    START_TIMEOUT,
  );
});
