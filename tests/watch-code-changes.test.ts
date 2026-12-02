import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, type Mock, vi } from 'vitest';
import { FEATURE_FILE_PATH } from '../src/analysed-repo/feature-file-schema.ts';
import { MAP_FILE_PATH } from '../src/analysed-repo/map-file.ts';
import { findTarget } from '../src/build-code-map/index.ts';
import { decideMapUpdate } from '../src/show-code-map/web-page/map-view/decide-map-update.ts';
import { checkMapUpdate, updateMap } from '../src/update-code-map/index.ts';
import { type CodeChange, type CodeWatch, watchCodeChanges } from '../src/watch-code-changes/index.ts';

// The tests use real files, real git and the real observer of the system in temporary repos.

const SAMPLE_APP = fileURLToPath(new URL('./fixtures/sample-app', import.meta.url));
/**
 * The time for the system to start the observer before a test changes a file. The system can tell
 * the changes of the last moment before the start (the copy of the repo): their signal comes in
 * this time too.
 */
const START_TIME = 800;
/** Longer than the quiet time of the observer (300 ms) and the delay of the system. */
const SIGNAL_TIME = 1200;
const folders: string[] = [];
const watches: CodeWatch[] = [];

afterEach(() => {
  for (const watch of watches.splice(0)) watch.close();
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

const sleep = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

/** A temporary folder. The real path: on macOS, the temporary folder is a symbolic link. */
function makeFolder(): string {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-watch-')));
  folders.push(folder);
  return folder;
}

/**
 * The environment without the variables of git: the gate runs the tests in the pre-commit hook,
 * where `GIT_INDEX_FILE` is `.git/index`. In a linked worktree, `.git` is a file.
 */
const ENVIRONMENT_WITHOUT_GIT = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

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

/** A copy of `sample-app` in a git repo with one commit on `main`. */
function makeGitRepo(): string {
  const repo = join(makeFolder(), 'repo');
  cpSync(SAMPLE_APP, repo, { recursive: true });
  git(repo, 'init', '--quiet', '--initial-branch=main');
  writeFileSync(join(repo, '.gitignore'), '.antatlas/\nnode_modules/\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'first');
  return repo;
}

/** The files that the entry point watches when it knows the language: the project files and the feature file. */
function findProjectFiles(repo: string): (file: string) => boolean {
  const { language } = findTarget(repo);
  return (file) => file === FEATURE_FILE_PATH || language.canChangeMap(file);
}

/** Starts the observer, and waits until the system watches the files. */
async function startWatch(
  repo: string,
  { isProjectFile = findProjectFiles(repo) }: { isProjectFile?: ((file: string) => boolean) | null } = {},
): Promise<Mock<(change: CodeChange) => void>> {
  const onCodeChange = vi.fn<(change: CodeChange) => void>();
  watches.push(
    watchCodeChanges(repo, { isProjectFile: isProjectFile ?? undefined, mapFile: MAP_FILE_PATH, onCodeChange }),
  );
  await sleep(START_TIME);
  onCodeChange.mockClear();
  return onCodeChange;
}

/** Waits for the first signal, then for the time of a second one. */
async function waitForSignals(onCodeChange: Mock<(change: CodeChange) => void>): Promise<void> {
  await vi.waitFor(() => expect(onCodeChange).toHaveBeenCalled(), { timeout: SIGNAL_TIME * 2 });
  await sleep(SIGNAL_TIME);
}

function writeRepoFile(repo: string, file: string, text: string): void {
  mkdirSync(join(repo, file, '..'), { recursive: true });
  writeFileSync(join(repo, file), text);
}

describe('watchCodeChanges', { timeout: 10_000 }, () => {
  it('gives one signal for a group of saves of a project file', async () => {
    const repo = makeGitRepo();
    const onCodeChange = await startWatch(repo);
    for (const value of [2, 3, 4]) {
      writeRepoFile(repo, 'src/math.ts', `export const value = ${value};\n`);
      await sleep(50);
    }
    await waitForSignals(onCodeChange);
    expect(onCodeChange.mock.calls).toEqual([[{ isMapChanged: false }]]);
  });

  it('gives no signal for a file that cannot change the map, and for node_modules/', async () => {
    const repo = makeGitRepo();
    const onCodeChange = await startWatch(repo);
    writeRepoFile(repo, 'README.md', 'A note.\n');
    writeRepoFile(repo, 'node_modules/left-pad/index.js', 'module.exports = 1;\n');
    await sleep(SIGNAL_TIME);
    expect(onCodeChange).not.toHaveBeenCalled();
  });

  it('gives a signal for a .gitignore: it tells which new files are uncommitted changes', async () => {
    const repo = makeGitRepo();
    const onCodeChange = await startWatch(repo);
    writeRepoFile(repo, 'src/.gitignore', 'draft.ts\n');
    await waitForSignals(onCodeChange);
    expect(onCodeChange.mock.calls).toEqual([[{ isMapChanged: false }]]);
  });

  it('tells a change of the stored map; the feature file is a change of the code', async () => {
    const repo = makeGitRepo();
    const onCodeChange = await startWatch(repo);
    writeRepoFile(repo, MAP_FILE_PATH, '{}\n');
    await waitForSignals(onCodeChange);
    expect(onCodeChange.mock.calls).toEqual([[{ isMapChanged: true }]]);
    onCodeChange.mockClear();
    writeRepoFile(repo, FEATURE_FILE_PATH, '{ "features": [] }\n');
    await waitForSignals(onCodeChange);
    expect(onCodeChange.mock.calls).toEqual([[{ isMapChanged: false }]]);
  });

  it('gives a signal for a commit and for a checkout, also when no file of the code changes', async () => {
    const repo = makeGitRepo();
    const onCodeChange = await startWatch(repo);
    git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'empty');
    await waitForSignals(onCodeChange);
    expect(onCodeChange).toHaveBeenCalledOnce();
    onCodeChange.mockClear();
    git(repo, 'checkout', '--quiet', '--detach', 'HEAD~1');
    await waitForSignals(onCodeChange);
    expect(onCodeChange).toHaveBeenCalledOnce();
  });

  it('gives a signal for a change of the index alone: git add and git reset', async () => {
    const repo = makeGitRepo();
    writeRepoFile(repo, 'src/math.ts', 'export const value = 2;\n');
    const onCodeChange = await startWatch(repo);
    git(repo, 'add', 'src/math.ts');
    await waitForSignals(onCodeChange);
    expect(onCodeChange).toHaveBeenCalledOnce();
    onCodeChange.mockClear();
    git(repo, 'reset', '--quiet', 'src/math.ts');
    await waitForSignals(onCodeChange);
    expect(onCodeChange).toHaveBeenCalledOnce();
  });

  it('gives a signal for a commit and a checkout in a linked worktree', async () => {
    const repo = makeGitRepo();
    const worktree = join(makeFolder(), 'worktree');
    git(repo, 'worktree', 'add', '--quiet', '-b', 'feature', worktree);
    const onCodeChange = await startWatch(worktree);
    git(worktree, 'commit', '--quiet', '--allow-empty', '-m', 'in the worktree');
    await waitForSignals(onCodeChange);
    expect(onCodeChange).toHaveBeenCalledOnce();
    onCodeChange.mockClear();
    git(worktree, 'checkout', '--quiet', '--detach', 'HEAD~1');
    await waitForSignals(onCodeChange);
    expect(onCodeChange).toHaveBeenCalledOnce();
  });

  it('gives no signal for the commands of git that the check of the map runs', async () => {
    const repo = makeGitRepo();
    const target = findTarget(repo);
    await updateMap(target, 'main');
    const onCodeChange = await startWatch(repo);
    checkMapUpdate(target, 'main');
    checkMapUpdate(target, 'main');
    await sleep(SIGNAL_TIME);
    expect(onCodeChange).not.toHaveBeenCalled();
  });

  it('counts each file outside node_modules/ and .git/ without the language of the project', async () => {
    const repo = makeGitRepo();
    const onCodeChange = await startWatch(repo, { isProjectFile: null });
    writeRepoFile(repo, 'node_modules/left-pad/index.js', 'module.exports = 1;\n');
    await sleep(SIGNAL_TIME);
    expect(onCodeChange).not.toHaveBeenCalled();
    writeRepoFile(repo, 'README.md', 'A note.\n');
    await waitForSignals(onCodeChange);
    expect(onCodeChange.mock.calls).toEqual([[{ isMapChanged: false }]]);
  });

  it('watches a folder without git: the files only', async () => {
    const repo = join(makeFolder(), 'plain');
    cpSync(SAMPLE_APP, repo, { recursive: true });
    const onCodeChange = await startWatch(repo);
    writeRepoFile(repo, 'src/math.ts', 'export const value = 2;\n');
    await waitForSignals(onCodeChange);
    expect(onCodeChange).toHaveBeenCalledOnce();
  });

  it('gives no signal after close, also for a change before close', async () => {
    const repo = makeGitRepo();
    const onCodeChange = await startWatch(repo);
    writeRepoFile(repo, 'src/math.ts', 'export const value = 2;\n');
    await sleep(100);
    watches.pop()?.close();
    git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'empty');
    await sleep(SIGNAL_TIME);
    expect(onCodeChange).not.toHaveBeenCalled();
  });

  it('gives signals for the writes of an update with the namer, and the page then starts no second build', async () => {
    const repo = makeGitRepo();
    // A feature without a description: the update runs the namer.
    const namedFeature = { name: 'Count down', file: 'src/math.ts', function: 'countdown' };
    writeRepoFile(repo, FEATURE_FILE_PATH, JSON.stringify({ features: [namedFeature] }));
    const target = findTarget(repo);
    const onCodeChange = await startWatch(repo);
    const featureNamer = vi.fn(async () => {
      const describedFeature = { ...namedFeature, description: 'Counts down.' };
      writeRepoFile(repo, FEATURE_FILE_PATH, JSON.stringify({ features: [describedFeature] }));
      return { isComplete: true, describedFeatures: new Set<string>() };
    });
    const result = await updateMap(target, 'main', { featureNamer });
    expect(result.isUpdated).toBe(true);
    expect(featureNamer).toHaveBeenCalledOnce();
    await waitForSignals(onCodeChange);
    expect(onCodeChange).toHaveBeenCalledWith({ isMapChanged: true });
    // The page checks the status on each signal: the map is current, and no update starts.
    expect(decideMapUpdate(checkMapUpdate(target, 'main'))).toBe('none');
  });
});
