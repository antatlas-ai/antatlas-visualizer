import { type ChildProcess, execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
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
