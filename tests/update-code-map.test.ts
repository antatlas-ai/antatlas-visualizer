import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAP_FILE_PATH, readMapFile, writeMapFile } from '../src/analysed-repo/map-file.ts';
import { findTarget, type Target } from '../src/build-code-map/index.ts';
import { listMapEntries, type TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { findFeatureAnchors, hasCurrentDescription } from '../src/code-map-contract/mark-stale-features.ts';
import { countWaitingSplits, runNamer } from '../src/name-and-describe-features/index.ts';
import { markFeatureReviewed, readFeatureChanges } from '../src/review-feature-changes/index.ts';
import { decideMapUpdate } from '../src/show-code-map/web-page/map-view/decide-map-update.ts';
import { checkMapUpdate, checkStoredMapWithoutEntry, runMapUpdate, updateMap } from '../src/update-code-map/index.ts';
import {
  readChangedFilesBetween,
  readFileChangesBetween,
  readLastFileChanges,
} from '../src/update-code-map/read-git-state.ts';
import {
  EMPTY_LOAD_ENTRIES,
  LARGE_FEATURE_ENTRY,
  SubFeatureLanguageModel,
  writeEmptyLoadRepo,
  writeLargeFeatureRepo,
} from './support/large-feature-repo.ts';

// The tests use real git in temporary repos: the feature reads the state of a repo with git.

const SAMPLE_APP = fileURLToPath(new URL('./fixtures/sample-app', import.meta.url));
const NOT_STORED = `The map is not stored in ${MAP_FILE_PATH}.`;
const COMMIT_FIRST = 'Commit the changes in the project files first.';
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** A copy of `sample-app`. The real path: on macOS, the temporary folder is a symbolic link. */
function copySampleApp(): string {
  const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-update-')));
  folders.push(repo);
  cpSync(SAMPLE_APP, repo, { recursive: true });
  return repo;
}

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
    { cwd: repo, encoding: 'utf8' },
  ).trim();
}

/** A copy of `sample-app` in a git repo with one commit on `main`. */
function makeGitRepo(): string {
  const repo = copySampleApp();
  git(repo, 'init', '--quiet', '--initial-branch=main');
  writeFileSync(join(repo, '.gitignore'), '.antatlas/\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'first');
  return repo;
}

function changeCodeFile(repo: string): void {
  writeFileSync(join(repo, 'src/extra.ts'), 'export function extra(): number {\n  return 1;\n}\n');
}

describe('the status of the stored map', () => {
  it('tells that a repo without a stored map needs an update, and that the update can start', () => {
    const repo = makeGitRepo();
    const status = checkMapUpdate(findTarget(repo), 'main');
    expect(status).toEqual({
      branch: 'main',
      branchCommit: git(repo, 'rev-parse', 'main'),
      reasons: [NOT_STORED],
      blockers: [],
    });
  });

  it('stores the map at the last commit of the branch, and the map is then current', async () => {
    const repo = makeGitRepo();
    const target = findTarget(repo);
    const result = await updateMap(target, 'main');
    const commit = git(repo, 'rev-parse', 'main');
    expect(result.isUpdated).toBe(true);
    expect(readMapFile(repo)).toMatchObject({ branch: 'main', commit, repo: target.repoPath.split('/').at(-1) });
    expect(checkMapUpdate(target, 'main')).toEqual({
      branch: 'main',
      mapCommit: commit,
      branchCommit: commit,
      reasons: [],
      blockers: [],
    });
  });

  it('tells the new commits of the branch after the map', async () => {
    const repo = makeGitRepo();
    const target = findTarget(repo);
    await updateMap(target, 'main');
    const mapCommit = git(repo, 'rev-parse', 'main');
    changeCodeFile(repo);
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'second');
    const branchCommit = git(repo, 'rev-parse', 'main');
    const status = checkMapUpdate(target, 'main');
    expect(status.reasons).toEqual([
      `The map is at ${mapCommit.slice(0, 7)}, and "main" is at ${branchCommit.slice(0, 7)} (1 new commit).`,
    ]);
    expect(status.blockers).toEqual([]);
  });

  it('does not store the map when the code has uncommitted changes, and tells why', async () => {
    const repo = makeGitRepo();
    changeCodeFile(repo);
    const result = await updateMap(findTarget(repo), 'main');
    expect(result).toEqual({
      isUpdated: false,
      status: expect.objectContaining({
        reasons: [NOT_STORED, '1 project file with uncommitted changes: src/extra.ts.'],
        blockers: [COMMIT_FIRST],
      }),
    });
    expect(existsSync(join(repo, MAP_FILE_PATH))).toBe(false);
  });

  it('counts the staged changes and the deleted code files; a change of a file that is not code does not count', () => {
    const repo = makeGitRepo();
    writeFileSync(join(repo, 'README.md'), 'A note.\n');
    expect(checkMapUpdate(findTarget(repo), 'main').blockers).toEqual([]);
    git(repo, 'rm', '--quiet', 'src/index.ts');
    expect(checkMapUpdate(findTarget(repo, 'src/store.ts'), 'main').reasons).toContain(
      '1 project file with uncommitted changes: src/index.ts.',
    );
  });

  it('gives the project files with uncommitted changes; the field is absent without them', () => {
    const repo = makeGitRepo();
    const target = findTarget(repo);
    expect(checkMapUpdate(target, 'main')).not.toHaveProperty('changedFiles');
    changeCodeFile(repo);
    writeFileSync(join(repo, 'src/math.ts'), 'export const value = 2;\n');
    writeFileSync(join(repo, 'README.md'), 'A note.\n');
    expect(checkMapUpdate(target, 'main').changedFiles).toEqual(['src/extra.ts', 'src/math.ts']);
  });

  it('a test with uncommitted changes stops the update, and no feature shows it, only an entry file (S42a)', () => {
    const repo = makeGitRepo();
    mkdirSync(join(repo, 'tests'));
    writeFileSync(join(repo, 'tests/run.test.ts'), 'export const value = 1;\n');
    const status = checkMapUpdate(findTarget(repo), 'main');
    expect(status).not.toHaveProperty('changedFiles');
    expect(status.reasons).toContain('1 project file with uncommitted changes: tests/run.test.ts.');
    expect(status.blockers).toEqual([COMMIT_FIRST]);
    expect(checkMapUpdate(findTarget(repo, 'tests/run.test.ts'), 'main').changedFiles).toEqual(['tests/run.test.ts']);
  });

  it('counts a staged change when the working copy is the same as HEAD: the next commit has it', () => {
    const repo = makeGitRepo();
    const original = git(repo, 'show', 'HEAD:src/math.ts');
    writeFileSync(join(repo, 'src/math.ts'), 'export const value = 2;\n');
    git(repo, 'add', 'src/math.ts');
    writeFileSync(join(repo, 'src/math.ts'), `${original}\n`);
    const status = checkMapUpdate(findTarget(repo), 'main');
    expect(status.changedFiles).toEqual(['src/math.ts']);
    expect(status.blockers).toEqual([COMMIT_FIRST]);
  });

  it('gives the changed files from the repo folder when the repo is a folder inside a git repo', () => {
    const gitRoot = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-update-')));
    folders.push(gitRoot);
    const repo = join(gitRoot, 'packages/app');
    cpSync(SAMPLE_APP, repo, { recursive: true });
    writeFileSync(join(gitRoot, 'other.ts'), 'export const other = 1;\n');
    git(gitRoot, 'init', '--quiet', '--initial-branch=main');
    git(gitRoot, 'add', '.');
    git(gitRoot, 'commit', '--quiet', '-m', 'first');
    writeFileSync(join(repo, 'src/math.ts'), 'export const value = 2;\n');
    git(repo, 'add', 'src/math.ts');
    writeFileSync(join(repo, 'src/store.ts'), 'export const store = 2;\n');
    writeFileSync(join(repo, 'src/new file.ts'), 'export const value = 3;\n');
    writeFileSync(join(gitRoot, 'other.ts'), 'export const other = 2;\n');
    expect(checkMapUpdate(findTarget(repo), 'main').changedFiles).toEqual([
      'src/math.ts',
      'src/new file.ts',
      'src/store.ts',
    ]);
  });

  it('gives the changed and the added files between two commits from the repo folder inside a git repo (S25)', () => {
    const gitRoot = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-update-')));
    folders.push(gitRoot);
    const repo = join(gitRoot, 'packages/app');
    cpSync(SAMPLE_APP, repo, { recursive: true });
    git(gitRoot, 'init', '--quiet', '--initial-branch=main');
    git(gitRoot, 'add', '.');
    git(gitRoot, 'commit', '--quiet', '-m', 'first');
    const fromCommit = git(gitRoot, 'rev-parse', 'HEAD');
    writeFileSync(join(repo, 'src/math.ts'), 'export const value = 2;\n');
    writeFileSync(join(repo, 'src/new file.ts'), 'export const value = 3;\n');
    writeFileSync(join(gitRoot, 'other.ts'), 'export const other = 1;\n');
    git(gitRoot, 'mv', 'packages/app/src/config.ts', 'packages/app/src/settings.ts');
    git(gitRoot, 'add', '.');
    git(gitRoot, 'commit', '--quiet', '-m', 'second');
    const changes = readChangedFilesBetween(repo, fromCommit, git(gitRoot, 'rev-parse', 'HEAD'));
    expect(changes?.changedFiles.sort()).toEqual([
      'src/config.ts',
      'src/math.ts',
      'src/new file.ts',
      'src/settings.ts',
    ]);
    // A renamed file is new: `--no-renames` gives its new path as added.
    expect(changes?.addedFiles.sort()).toEqual(['src/new file.ts', 'src/settings.ts']);
  });

  it('gives the changed lines of each file between two commits from the repo folder inside a git repo (S50)', () => {
    const gitRoot = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-update-')));
    folders.push(gitRoot);
    const repo = join(gitRoot, 'packages/app');
    cpSync(SAMPLE_APP, repo, { recursive: true });
    writeFileSync(join(repo, 'src/:colon.ts'), 'export const colon = 1;\n');
    git(gitRoot, 'init', '--quiet', '--initial-branch=main');
    git(gitRoot, 'add', '.');
    git(gitRoot, 'commit', '--quiet', '-m', 'first');
    const fromCommit = git(gitRoot, 'rev-parse', 'HEAD');
    writeFileSync(join(repo, 'src/math.ts'), 'export const value = 2;\n');
    writeFileSync(join(repo, 'src/new file.ts'), 'export const value = 3;\n');
    writeFileSync(join(repo, 'src/:colon.ts'), 'export const colon = 2;\n');
    git(gitRoot, 'rm', '--quiet', 'packages/app/src/config.ts');
    git(gitRoot, 'add', '.');
    git(gitRoot, 'commit', '--quiet', '-m', 'second');
    const toCommit = git(gitRoot, 'rev-parse', 'HEAD');
    const files = ['src/math.ts', 'src/new file.ts', 'src/config.ts', 'src/:colon.ts', 'src/log.ts'];
    const changes = readFileChangesBetween(repo, fromCommit, toCommit, files);
    expect(changes?.map(({ file, state }) => [file, state])).toEqual([
      ['src/math.ts', 'modified'],
      ['src/new file.ts', 'added'],
      ['src/config.ts', 'removed'],
      ['src/:colon.ts', 'modified'],
      ['src/log.ts', 'unchanged'],
    ]);
    expect(changes?.[1]?.diff?.parts).toEqual([
      { oldLine: 0, newLine: 1, lines: [{ kind: 'added', text: 'export const value = 3;' }] },
    ]);
    expect(changes?.[3]?.diff).toMatchObject({ addedLineCount: 1, removedLineCount: 1 });
    // Only a commit that git knows goes to git, and never an option.
    expect(readFileChangesBetween(repo, '--output=x', toCommit, files)).toBeUndefined();
    expect(readFileChangesBetween(repo, 'f'.repeat(40), toCommit, files)).toBeUndefined();
  });

  it('without the entry file, gives the changed files of the modules of the stored map and blocks the update', async () => {
    const repo = makeGitRepo();
    mkdirSync(join(repo, '.antatlas'), { recursive: true });
    const namedFeature = { name: 'Count down', file: 'src/math.ts', function: 'countdown' };
    writeFileSync(join(repo, '.antatlas/features.json'), JSON.stringify({ features: [namedFeature] }));
    await updateMap(findTarget(repo), 'main');
    writeFileSync(join(repo, 'src/math.ts'), 'export const value = 2;\n');
    writeFileSync(join(repo, 'src/config.ts'), 'export const name = "other";\n');
    const status = checkStoredMapWithoutEntry(repo, 'main', 'no supported language in the repo');
    expect(status.changedFiles).toEqual(['src/math.ts']);
    expect(status.blockers).toContain('The working tree has no entry file: no supported language in the repo.');
    expect(decideMapUpdate(status)).toBe('wait');
  });

  it('does not store the map when HEAD is not at the last commit of the branch', async () => {
    const repo = makeGitRepo();
    git(repo, 'switch', '--quiet', '-c', 'other');
    changeCodeFile(repo);
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'on other');
    const result = await updateMap(findTarget(repo), 'main');
    expect(result.isUpdated).toBe(false);
    expect(!result.isUpdated && result.status.blockers).toEqual([
      'HEAD is not at the last commit of "main". Switch to "main" first.',
    ]);
    expect(existsSync(join(repo, MAP_FILE_PATH))).toBe(false);
  });

  it('tells when the feature file changed after the map was stored', async () => {
    const repo = makeGitRepo();
    const target = findTarget(repo);
    await updateMap(target, 'main');
    writeFileSync(join(repo, '.antatlas/features.json'), '{ "features": [] }\n');
    const later = new Date(Date.now() + 60_000);
    utimesSync(join(repo, '.antatlas/features.json'), later, later);
    expect(checkMapUpdate(target, 'main').reasons).toEqual([
      '.antatlas/features.json changed after the map was stored.',
    ]);
  });

  it.each(['--all', 'HEAD~1', 'a..b'])('refuses the branch name %s: git gets no option or range', (branch) => {
    const repo = makeGitRepo();
    expect(checkMapUpdate(findTarget(repo), branch).blockers).toEqual([
      `"${branch}" is not a correct name of a branch.`,
    ]);
  });

  it('tells that the repo has no such branch', () => {
    const repo = makeGitRepo();
    expect(checkMapUpdate(findTarget(repo), 'develop').blockers).toEqual([
      'The repo has no branch "develop" with a commit.',
    ]);
  });

  it('tells that a folder without git cannot store the map', async () => {
    const repo = copySampleApp();
    const status = checkMapUpdate(findTarget(repo), 'main');
    expect(status).toEqual({
      branch: 'main',
      reasons: [NOT_STORED],
      blockers: ['The repo is not a git repository.'],
    });
  });

  it('gives no option to git from the commit of a stored map, and tells that the map is at another commit', () => {
    const repo = makeGitRepo();
    const target = findTarget(repo);
    mkdirSync(join(repo, '.antatlas'));
    const root = { id: 'n0', name: 'src/index.ts', kind: 'file' as const, file: 'src/index.ts', line: 1, children: [] };
    const map = { repo: 'x', language: 'typescript', entry: 'src/index.ts', root, features: [] };
    writeMapFile(repo, { ...map, branch: 'main', commit: '--output=/tmp/antatlas-test' });
    const status = checkMapUpdate(target, 'main');
    expect(status.reasons).toEqual([
      `The map is at --outpu, and "main" is at ${git(repo, 'rev-parse', '--short=7', 'main')}.`,
    ]);
    expect(existsSync('/tmp/antatlas-test')).toBe(false);
  });

  it('blocks the update when git cannot list the changes: a working tree with changes must not look clean', async () => {
    const repo = makeGitRepo();
    writeFileSync(join(repo, '.git/index'), 'not an index');
    const result = await updateMap(findTarget(repo), 'main');
    expect(!result.isUpdated && result.status.blockers).toEqual(['Git cannot list the uncommitted changes.']);
    expect(existsSync(join(repo, MAP_FILE_PATH))).toBe(false);
  });

  it.each([
    ['a JavaScript file of a TypeScript repo', 'src/legacy.js', 'module.exports = {};\n'],
    ['the configuration of the checker', 'tsconfig.json', '{ "compilerOptions": { "strict": false } }\n'],
    ['package.json: the entry file comes from it', 'package.json', '{ "main": "src/store.ts" }\n'],
  ])('counts a change of %s: it can change the map', (_, file, text) => {
    const repo = makeGitRepo();
    writeFileSync(join(repo, file), text);
    const status = checkMapUpdate(findTarget(repo, 'src/index.ts'), 'main');
    expect(status.reasons).toContain(`1 project file with uncommitted changes: ${file}.`);
    expect(status.blockers).toEqual([COMMIT_FIRST]);
  });

  it('counts a code file that a rename makes a file of another type: git gives the old path too', () => {
    const repo = makeGitRepo();
    git(repo, 'mv', 'src/math.ts', 'src/math.md');
    expect(checkMapUpdate(findTarget(repo), 'main').reasons).toContain(
      '1 project file with uncommitted changes: src/math.ts.',
    );
  });

  it('tells that the stored map is for another entry file', async () => {
    const repo = makeGitRepo();
    await updateMap(findTarget(repo), 'main');
    expect(checkMapUpdate(findTarget(repo, 'src/store.ts'), 'main').reasons).toEqual([
      'The map is for the entry file src/index.ts, not for src/store.ts.',
    ]);
  });

  it('tells that a commit added an entry file, and stores the map with all of the entry files (S28b)', async () => {
    const repo = makeGitRepo();
    await updateMap(findTarget(repo), 'main');
    mkdirSync(join(repo, 'web'));
    writeFileSync(join(repo, 'web/index.html'), '<script type="module" src="/main.ts"></script>\n');
    writeFileSync(join(repo, 'web/main.ts'), "import { report } from '../src/log.ts';\n\nreport('page', 1);\n");
    // `index.html` is a project file: the update waits for the commit of the page.
    expect(checkMapUpdate(findTarget(repo), 'main').changedFiles).toEqual(['web/index.html', 'web/main.ts']);
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'add a web page');

    const target = findTarget(repo);
    expect(checkMapUpdate(target, 'main').reasons).toContain(
      'The map is for the entry file src/index.ts, not for src/index.ts, web/main.ts.',
    );
    expect((await updateMap(target, 'main')).isUpdated).toBe(true);
    const map = readMapFile(repo);
    expect(map?.entries).toEqual(['src/index.ts', 'web/main.ts']);
    expect(map?.root.kind).toBe('repo');
    // The page is a new feature: the user did not review it.
    expect(map?.features.find((feature) => feature.name === 'web/main.ts')).toMatchObject({
      change: 'new',
      modules: ['src/log.ts', 'web/main.ts'],
    });
    expect(checkMapUpdate(target, 'main').reasons).toEqual([]);
  });

  it('tells that the feature file is gone when the stored map has names from it', async () => {
    const repo = makeGitRepo();
    mkdirSync(join(repo, '.antatlas'));
    const featureFile = join(repo, '.antatlas/features.json');
    writeFileSync(
      featureFile,
      JSON.stringify({ features: [{ name: 'Start', file: 'src/index.ts', function: 'main' }] }),
    );
    const target = findTarget(repo);
    await updateMap(target, 'main');
    expect(checkMapUpdate(target, 'main').reasons).toEqual([]);
    rmSync(featureFile);
    expect(checkMapUpdate(target, 'main').reasons).toEqual([
      '.antatlas/features.json is gone, but the map has names from it.',
    ]);
  });

  it('tells that the map cannot be compared when the branch is gone', async () => {
    const repo = makeGitRepo();
    const target = findTarget(repo);
    await updateMap(target, 'main');
    git(repo, 'switch', '--quiet', '-c', 'other');
    git(repo, 'branch', '--quiet', '-D', 'main');
    const status = checkMapUpdate(target, 'main');
    expect(status.reasons).toEqual(['The map cannot be compared with "main".']);
    expect(status.blockers).toEqual(['The repo has no branch "main" with a commit.']);
  });

  it('tells that a stored map that cannot be read needs an update', () => {
    const repo = makeGitRepo();
    mkdirSync(join(repo, '.antatlas'));
    writeFileSync(join(repo, MAP_FILE_PATH), '{ "repo": 1 }');
    const [reason] = checkMapUpdate(findTarget(repo), 'main').reasons;
    expect(reason).toMatch(/^The stored map cannot be read: \.antatlas\/map\.json is not correct/);
  });
});

describe('antatlas-viz build', () => {
  it('stores the map and tells the commit; with uncommitted changes, it tells why and gives 1', async () => {
    const repo = makeGitRepo();
    const lines: string[] = [];
    const output = { info: (text: string) => lines.push(text), error: (text: string) => lines.push(text) };
    expect(await runMapUpdate(findTarget(repo), 'main', output)).toBe(0);
    expect(lines.at(-1)).toMatch(
      /^antatlas-viz: the map of antatlas-update-\w+ at main [0-9a-f]{7} \(\d+ features\) → /,
    );
    lines.length = 0;
    changeCodeFile(repo);
    expect(await runMapUpdate(findTarget(repo), 'main', output)).toBe(1);
    expect(lines).toEqual([
      'antatlas-viz: the map needs an update:',
      '  - 1 project file with uncommitted changes: src/extra.ts.',
      'antatlas-viz: the map cannot be stored now:',
      `  ✗ ${COMMIT_FIRST}`,
    ]);
  });
});

describe('the marks of the old descriptions in the stored map (S19b)', () => {
  /** Writes the feature file: `Count down` (src/math.ts) and `Report` (src/log.ts) do not share a module. */
  function writeFeatureFile(repo: string, descriptions: { countdown: string; report: string }): void {
    mkdirSync(join(repo, '.antatlas'), { recursive: true });
    const features = [
      { name: 'Count down', description: descriptions.countdown, file: 'src/math.ts', function: 'countdown' },
      { name: 'Report', description: descriptions.report, file: 'src/log.ts', function: 'report' },
    ];
    writeFileSync(join(repo, '.antatlas/features.json'), JSON.stringify({ features }));
  }

  async function storeMapAndReadMarks(repo: string): Promise<string[]> {
    const result = await updateMap(findTarget(repo), 'main');
    expect(result.isUpdated).toBe(true);
    return (readMapFile(repo)?.features ?? []).filter((feature) => feature.isStale).map((feature) => feature.name);
  }

  it('marks the feature whose module changed in a new commit, and keeps the mark until a new description', async () => {
    const repo = makeGitRepo();
    writeFeatureFile(repo, { countdown: 'Counts down.', report: 'Writes a report.' });
    // The first map: the tool does not know when the descriptions were written.
    expect(await storeMapAndReadMarks(repo)).toEqual(['Count down', 'Report']);
    // The namer writes new descriptions for the code of now.
    writeFeatureFile(repo, { countdown: 'Counts down to zero.', report: 'Writes a line of a report.' });
    expect(await storeMapAndReadMarks(repo)).toEqual([]);

    writeFileSync(
      join(repo, 'src/math.ts'),
      'export function countdown(n: number): number {\n  return n <= 1 ? 1 : countdown(n - 1);\n}\n\nexport const double = (n: number): number => n * 2;\n',
    );
    git(repo, 'commit', '--quiet', '-am', 'change countdown');
    expect(await storeMapAndReadMarks(repo)).toEqual(['Count down']);
    // A build without a new commit keeps the mark: the description is still old.
    expect(await storeMapAndReadMarks(repo)).toEqual(['Count down']);

    writeFeatureFile(repo, { countdown: 'Counts down to one.', report: 'Writes a line of a report.' });
    expect(await storeMapAndReadMarks(repo)).toEqual([]);
  });

  it('tells the number of the old descriptions after the build', async () => {
    const repo = makeGitRepo();
    writeFeatureFile(repo, { countdown: 'Counts down.', report: 'Writes a report.' });
    const lines: string[] = [];
    const output = { info: (text: string) => lines.push(text), error: (text: string) => lines.push(text) };
    expect(await runMapUpdate(findTarget(repo), 'main', output)).toBe(0);
    expect(lines[0]).toMatch(/\(\d+ features, 2 old descriptions\) → /);
    expect(lines[1]).toBe('antatlas-viz: run `antatlas-viz name` to give new descriptions.');
  });
});

describe('the marks of the new and the changed features in the stored map (S21)', () => {
  /** The entries of the feature file: `Count down` (src/math.ts), `Report` (src/log.ts) and, when given, `Audit`. */
  function writeFeatureFile(repo: string, hasAudit = false): void {
    mkdirSync(join(repo, '.antatlas'), { recursive: true });
    const features = [
      { name: 'Count down', file: 'src/math.ts', function: 'countdown' },
      { name: 'Report', file: 'src/log.ts', function: 'report' },
      ...(hasAudit ? [{ name: 'Audit', file: 'src/audit.ts', function: 'audit' }] : []),
    ];
    writeFileSync(join(repo, '.antatlas/features.json'), JSON.stringify({ features }));
  }

  async function storeMapAndReadMarks(repo: string): Promise<Record<string, string>> {
    const result = await updateMap(findTarget(repo), 'main');
    expect(result.isUpdated).toBe(true);
    const features = readMapFile(repo)?.features ?? [];
    return Object.fromEntries(features.flatMap((feature) => (feature.change ? [[feature.name, feature.change]] : [])));
  }

  function commitNewFeatureAndChange(repo: string): void {
    writeFileSync(
      join(repo, 'src/audit.ts'),
      "import { log } from './log.ts';\n\nexport function audit(name: string): void {\n  log(`audit ${name}`);\n}\n",
    );
    writeFileSync(
      join(repo, 'src/index.ts'),
      "import { audit } from './audit.ts';\nimport { loadConfig } from './config.ts';\nimport { report } from './log.ts';\nimport { countdown, double } from './math.ts';\nimport { Store } from './store.ts';\n\nfunction main(): void {\n  const config = loadConfig();\n  const store = new Store(config.name);\n  store.save([1, 2].map(double));\n  countdown(3);\n  report(config.name, store.size());\n  audit(config.name);\n}\n\nmain();\n",
    );
    writeFileSync(
      join(repo, 'src/math.ts'),
      'export function countdown(n: number): number {\n  return n <= 1 ? 1 : countdown(n - 1);\n}\n\nexport const double = (n: number): number => n * 2;\n',
    );
    writeFeatureFile(repo, true);
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'add audit, change countdown');
  }

  it('marks the new and the changed features, and keeps the marks until the user reviews them', async () => {
    const repo = makeGitRepo();
    writeFeatureFile(repo);
    // The first map: the tool cannot compare.
    expect(await storeMapAndReadMarks(repo)).toEqual({});

    commitNewFeatureAndChange(repo);
    expect(await storeMapAndReadMarks(repo)).toEqual({ Audit: 'new', 'Count down': 'changed' });

    // A commit that does not change the code of the features keeps the marks.
    writeFileSync(join(repo, 'README.md'), 'A note.\n');
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'note');
    expect(await storeMapAndReadMarks(repo)).toEqual({ Audit: 'new', 'Count down': 'changed' });

    expect(reviewFeature(repo, 'Audit')).toEqual({ isReviewed: true });
    git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'empty');
    expect(await storeMapAndReadMarks(repo)).toEqual({ 'Count down': 'changed' });
  });

  it('gives the new files of the new and the changed features: the page makes them green (S25)', async () => {
    const repo = makeGitRepo();
    writeFeatureFile(repo);
    await storeMapAndReadMarks(repo);
    commitNewFeatureAndChange(repo);
    await storeMapAndReadMarks(repo);
    const features = readMapFile(repo)?.features ?? [];
    const findLists = (name: string) => {
      const feature = features.find((candidate) => candidate.name === name);
      return { changedModules: feature?.changedModules, newModules: feature?.newModules };
    };
    // `audit` runs `log` of src/log.ts: the file existed and did not change, so it has no color.
    expect(findLists('Audit')).toEqual({ changedModules: ['src/audit.ts'], newModules: ['src/audit.ts'] });
    expect(findLists('Count down')).toEqual({ changedModules: ['src/math.ts'], newModules: undefined });
  });

  it('gives the commit of the last view to a marked feature, and the changed lines of its functions since it (S50, S53)', async () => {
    const repo = makeGitRepo();
    writeFeatureFile(repo);
    await storeMapAndReadMarks(repo);
    const lastView = git(repo, 'rev-parse', 'HEAD');
    commitNewFeatureAndChange(repo);
    await storeMapAndReadMarks(repo);
    // A second commit keeps the commit of the last view: the lines of the two commits come together.
    writeFileSync(join(repo, 'src/math.ts'), `${readFileSync(join(repo, 'src/math.ts'), 'utf8')}// The end.\n`);
    git(repo, 'commit', '--quiet', '--all', '-m', 'note in math');
    await storeMapAndReadMarks(repo);
    const map = readMapFile(repo);
    const countDown = map?.features.find((feature) => feature.name === 'Count down');
    expect(countDown?.changedSince).toBe(lastView);
    const request = {
      commit: map?.commit ?? '',
      entries: map ? listMapEntries(map) : [],
      featureId: countDown?.id ?? '',
    };
    const result = readFeatureChanges(repo, request, {
      readChangesBetween: readFileChangesBetween,
      readLastChanges: readLastFileChanges,
    });
    if (!('changes' in result)) throw new Error(result.problem);
    const [group] = result.changes.groups;
    expect(group).toMatchObject({ featureName: 'Count down', changedSince: lastView, files: [] });
    expect(group?.functions.map(({ file, name, state }) => [file, name, state])).toEqual([
      ['src/math.ts', 'countdown', 'modified'],
    ]);
    // Only the lines of `countdown`: the note at the end of the file is top-level code.
    const addedLines = group?.functions[0]?.parts.flatMap((part) =>
      part.lines.filter((line) => line.kind === 'added').map((line) => line.text),
    );
    expect(addedLines).toEqual(['  return n <= 1 ? 1 : countdown(n - 1);']);

    // A mark from before S50 has no commit of the last view: each file shows its last commit (fix of S50).
    const features =
      map?.features.map(
        ({ changedSince: _changedSince, changedFunctions: _changedFunctions, ...feature }) => feature,
      ) ?? [];
    if (map) writeMapFile(repo, { ...map, features });
    const oldMark = readFeatureChanges(repo, request, {
      readChangesBetween: readFileChangesBetween,
      readLastChanges: readLastFileChanges,
    });
    if (!('changes' in oldMark)) throw new Error(oldMark.problem);
    expect(oldMark.changes.groups[0]?.problem).toBe('last-view-unknown');
    const [mathChange] = oldMark.changes.groups[0]?.files ?? [];
    expect(mathChange?.lastChange).toEqual({ commit: git(repo, 'rev-parse', 'HEAD'), subject: 'note in math' });
    expect(mathChange?.diff).toMatchObject({ addedLineCount: 1, removedLineCount: 0 });
    expect(mathChange?.diff?.parts[0]?.lines).toContainEqual({ kind: 'added', text: '// The end.' });
  });

  /** The user clicks «Viewed» on the feature of the stored map with this name. */
  function reviewFeature(repo: string, name: string) {
    const map = readMapFile(repo);
    const featureId = map?.features.find((feature) => feature.name === name)?.id ?? '';
    return markFeatureReviewed(repo, { commit: map?.commit ?? '', entries: map ? listMapEntries(map) : [], featureId });
  }

  it('marks only the feature whose own function changed, not the other features of the file (S52)', async () => {
    const repo = makeGitRepo();
    // «Count down» and «Double» are in src/math.ts. «Log» is below «Report»: `report` calls `log` of src/log.ts.
    mkdirSync(join(repo, '.antatlas'), { recursive: true });
    const features = [
      { name: 'Count down', file: 'src/math.ts', function: 'countdown' },
      { name: 'Double', file: 'src/math.ts', function: 'double' },
      { name: 'Report', file: 'src/log.ts', function: 'report' },
      { name: 'Log', file: 'src/log.ts', function: 'log' },
    ];
    writeFileSync(join(repo, '.antatlas/features.json'), JSON.stringify({ features }));
    await storeMapAndReadMarks(repo);
    const replaceInFile = (file: string, from: string, to: string) =>
      writeFileSync(join(repo, file), readFileSync(join(repo, file), 'utf8').replace(from, to));

    replaceInFile('src/log.ts', '  lines.push(line);', '  lines.push(line.trim());');
    git(repo, 'commit', '--quiet', '--all', '-m', 'trim the log line');
    expect(await storeMapAndReadMarks(repo)).toEqual({ Log: 'changed' });

    replaceInFile('src/math.ts', 'n <= 0 ? 0', 'n <= 1 ? 1');
    git(repo, 'commit', '--quiet', '--all', '-m', 'stop the count down at 1');
    expect(await storeMapAndReadMarks(repo)).toEqual({ 'Count down': 'changed', Log: 'changed' });
    const changedFunctions = readMapFile(repo)?.features.find(
      (feature) => feature.name === 'Count down',
    )?.changedFunctions;
    expect(changedFunctions).toEqual([{ file: 'src/math.ts', name: 'countdown', line: 1 }]);
  });

  it('gives no mark to the other functions of a file when a commit removes a function of it (qa of S53)', async () => {
    const repo = makeGitRepo();
    mkdirSync(join(repo, '.antatlas'), { recursive: true });
    const features = [
      { name: 'Count down', file: 'src/math.ts', function: 'countdown' },
      { name: 'Double', file: 'src/math.ts', function: 'double' },
    ];
    writeFileSync(join(repo, '.antatlas/features.json'), JSON.stringify({ features }));
    const mathFile = join(repo, 'src/math.ts');
    const mathCode = readFileSync(mathFile, 'utf8');
    // `triple` has no caller: a commit removes it as dead code.
    writeFileSync(mathFile, `${mathCode}\nexport function triple(n: number): number {\n  return n * 3;\n}\n`);
    git(repo, 'commit', '--quiet', '--all', '-m', 'add triple');
    await storeMapAndReadMarks(repo);

    writeFileSync(mathFile, mathCode);
    git(repo, 'commit', '--quiet', '--all', '-m', 'remove triple');
    expect(await storeMapAndReadMarks(repo)).toEqual({});
  });

  it('keeps a review that the user gives during a build at the same commit', async () => {
    const repo = makeGitRepo();
    writeFeatureFile(repo);
    await storeMapAndReadMarks(repo);
    commitNewFeatureAndChange(repo);
    await storeMapAndReadMarks(repo);
    // The update starts; the review comes before the build ends.
    const update = updateMap(findTarget(repo), 'main');
    expect(reviewFeature(repo, 'Audit')).toEqual({ isReviewed: true });
    expect((await update).isUpdated).toBe(true);
    expect(await storeMapAndReadMarks(repo)).toEqual({ 'Count down': 'changed' });
  });

  it('still tells a change of the feature file after a review: a review is not a build', async () => {
    const repo = makeGitRepo();
    writeFeatureFile(repo);
    await storeMapAndReadMarks(repo);
    commitNewFeatureAndChange(repo);
    await storeMapAndReadMarks(repo);
    const earlier = new Date(Date.now() - 60_000);
    utimesSync(join(repo, MAP_FILE_PATH), earlier, earlier);
    writeFeatureFile(repo, true);
    expect(reviewFeature(repo, 'Audit')).toEqual({ isReviewed: true });
    expect(checkMapUpdate(findTarget(repo), 'main').reasons).toEqual([
      '.antatlas/features.json changed after the map was stored.',
    ]);
  });

  it('tells the number of the marks after the build', async () => {
    const repo = makeGitRepo();
    writeFeatureFile(repo);
    await updateMap(findTarget(repo), 'main');
    commitNewFeatureAndChange(repo);
    const lines: string[] = [];
    const output = { info: (text: string) => lines.push(text), error: (text: string) => lines.push(text) };
    expect(await runMapUpdate(findTarget(repo), 'main', output)).toBe(0);
    expect(lines[0]).toMatch(/\(3 features, 1 new, 1 changed\) → /);
  });
});

describe('the namer after the update of the map (S20)', () => {
  const NAMING_FAILED = 'Some features got no name or description. Run `antatlas-viz name`.';

  /** Writes the entries of the feature file for `countdown` (src/math.ts). */
  function writeCountdownEntry(repo: string, description?: string): void {
    mkdirSync(join(repo, '.antatlas'), { recursive: true });
    const entry = { name: 'Count down', file: 'src/math.ts', function: 'countdown' };
    const features = [description === undefined ? entry : { ...entry, description }];
    writeFileSync(join(repo, '.antatlas/features.json'), JSON.stringify({ features }));
  }

  function readCountdownFeature(repo: string) {
    return readMapFile(repo)?.features.find((feature) => feature.name === 'Count down');
  }

  /** What a namer gives when it described `countdown`: its anchor in the stored map. */
  function describeCountdown(repo: string) {
    const map = readMapFile(repo);
    const countdownAnchor = map && findFeatureAnchors(map).get(readCountdownFeature(repo)?.id ?? '');
    return { isComplete: true, describedFeatures: new Set(countdownAnchor ? [countdownAnchor] : []) };
  }

  const DESCRIBED_NOTHING = { isComplete: true, describedFeatures: new Set<string>() };

  it('runs the namer after the write of the map, and stores the map again with the new description', async () => {
    const repo = makeGitRepo();
    writeCountdownEntry(repo);
    const target = findTarget(repo);
    const featureNamer = vi.fn(async (_target: unknown, isCodeUnchanged: () => boolean) => {
      // The map is stored before the namer starts: the namer reads the same commit.
      expect(readCountdownFeature(repo)?.description).toBeUndefined();
      expect(isCodeUnchanged()).toBe(true);
      writeCountdownEntry(repo, 'Counts down to one.');
      return DESCRIBED_NOTHING;
    });
    const result = await updateMap(target, 'main', { featureNamer });
    expect(featureNamer).toHaveBeenCalledExactlyOnceWith(target, expect.any(Function));
    expect(result.isUpdated && result.namingProblem).toBeUndefined();
    expect(readCountdownFeature(repo)).toMatchObject({ description: 'Counts down to one.' });
    expect(readCountdownFeature(repo)?.isStale).toBeUndefined();
    expect(checkMapUpdate(target, 'main').reasons).toEqual([]);
  });

  it('does not run the namer when each description is current; runs it for a description that a commit made old', async () => {
    const repo = makeGitRepo();
    writeCountdownEntry(repo, 'Counts down.');
    const target = findTarget(repo);
    // The first map marks the description as old; a new description removes the mark.
    await updateMap(target, 'main');
    writeCountdownEntry(repo, 'Counts down to zero.');
    await updateMap(target, 'main');
    const featureNamer = vi.fn(async () => {
      writeCountdownEntry(repo, 'Counts down to one.');
      return DESCRIBED_NOTHING;
    });
    await updateMap(target, 'main', { featureNamer });
    expect(featureNamer).not.toHaveBeenCalled();

    writeFileSync(
      join(repo, 'src/math.ts'),
      'export function countdown(n: number): number {\n  return n <= 1 ? 1 : countdown(n - 1);\n}\n\nexport const double = (n: number): number => n * 2;\n',
    );
    git(repo, 'commit', '--quiet', '-am', 'change countdown');
    await updateMap(target, 'main', { featureNamer });
    expect(featureNamer).toHaveBeenCalledOnce();
    expect(readCountdownFeature(repo)).toMatchObject({ description: 'Counts down to one.' });
    expect(readCountdownFeature(repo)?.isStale).toBeUndefined();
  });

  it.each([
    ['gives an incomplete result', async () => ({ ...DESCRIBED_NOTHING, isComplete: false }), NAMING_FAILED],
    [
      'throws',
      async (): Promise<typeof DESCRIBED_NOTHING> => {
        throw new Error('spawn claude ENOENT');
      },
      `${NAMING_FAILED} spawn claude ENOENT`,
    ],
  ])('keeps the stored map and tells the problem when the namer %s', async (_, featureNamer, namingProblem) => {
    const repo = makeGitRepo();
    writeCountdownEntry(repo);
    const result = await updateMap(findTarget(repo), 'main', { featureNamer });
    expect(result).toEqual({ isUpdated: true, map: expect.anything(), namingProblem });
    expect(readMapFile(repo)?.commit).toBe(git(repo, 'rev-parse', 'main'));
    expect(readCountdownFeature(repo)?.description).toBeUndefined();
  });

  it('build: warns about the problem of the namer, and gives 0 because the map is stored', async () => {
    const repo = makeGitRepo();
    writeCountdownEntry(repo, 'Counts down.');
    const lines: string[] = [];
    const output = { info: (text: string) => lines.push(text), error: (text: string) => lines.push(text) };
    const featureNamer = async () => ({ ...DESCRIBED_NOTHING, isComplete: false });
    expect(await runMapUpdate(findTarget(repo), 'main', output, { featureNamer })).toBe(0);
    expect(lines[0]).toBe(`antatlas-viz: ⚠ ${NAMING_FAILED}`);
    expect(lines[1]).toMatch(/\(\d+ features, 1 old description\) → /);
    expect(lines).toHaveLength(2);
  });

  it('removes the mark of a feature that the namer described, also when the model gave the same text', async () => {
    const repo = makeGitRepo();
    writeCountdownEntry(repo, 'Counts down.');
    // Without an earlier map, the description is old. The namer gives the same text again.
    const result = await updateMap(findTarget(repo), 'main', { featureNamer: async () => describeCountdown(repo) });
    expect(result.isUpdated && result.namingProblem).toBeUndefined();
    expect(readCountdownFeature(repo)).toMatchObject({ description: 'Counts down.' });
    expect(readCountdownFeature(repo)?.isStale).toBeUndefined();
  });

  it('name: the descriptions that the namer gave before the update are current without an earlier map', async () => {
    const repo = makeGitRepo();
    writeCountdownEntry(repo, 'Counts down.');
    // The `name` command runs the namer first; then the update gets the anchors of its texts.
    const target = findTarget(repo);
    await updateMap(target, 'main');
    const { describedFeatures } = describeCountdown(repo);
    rmSync(join(repo, MAP_FILE_PATH));
    await updateMap(target, 'main', { describedFeatures });
    expect(readCountdownFeature(repo)?.isStale).toBeUndefined();
  });

  it('stores no texts of the namer when a commit comes while the namer works', async () => {
    const repo = makeGitRepo();
    writeCountdownEntry(repo);
    const firstCommit = git(repo, 'rev-parse', 'main');
    const isCodeUnchangedAnswers: boolean[] = [];
    const featureNamer = async (_target: unknown, isCodeUnchanged: () => boolean) => {
      changeCodeFile(repo);
      git(repo, 'add', '.');
      git(repo, 'commit', '--quiet', '-m', 'a commit while the namer works');
      isCodeUnchangedAnswers.push(isCodeUnchanged());
      writeCountdownEntry(repo, 'Counts down to one.');
      return describeCountdown(repo);
    };
    const result = await updateMap(findTarget(repo), 'main', { featureNamer });
    expect(isCodeUnchangedAnswers).toEqual([false]);
    expect(result).toMatchObject({
      isUpdated: true,
      namingProblem:
        'The map with the new names cannot be stored: The code changed while the namer worked. Start the update again.',
    });
    expect(readMapFile(repo)?.commit).toBe(firstCommit);
    expect(readCountdownFeature(repo)?.description).toBeUndefined();
  });

  it('gives the first map and the problem when the second write of the map fails', async () => {
    const repo = makeGitRepo();
    writeCountdownEntry(repo);
    const featureNamer = async () => {
      // A folder in place of the map file stops the write.
      rmSync(join(repo, MAP_FILE_PATH));
      mkdirSync(join(repo, MAP_FILE_PATH));
      return DESCRIBED_NOTHING;
    };
    const result = await updateMap(findTarget(repo), 'main', { featureNamer });
    expect(result).toEqual({
      isUpdated: true,
      map: expect.objectContaining({ commit: git(repo, 'rev-parse', 'main') }),
      namingProblem: expect.stringMatching(/^The map with the new names cannot be stored: .+/),
    });
  });
});

describe('the split of a large feature after the update of the map (S32)', () => {
  const silentOutput = { info: () => undefined, error: () => undefined };

  /** A git repo with one commit on `main`: `runApp` is one feature with 11 functions. */
  function makeLargeFeatureRepo(): string {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-update-')));
    folders.push(repo);
    writeLargeFeatureRepo(repo);
    git(repo, 'init', '--quiet', '--initial-branch=main');
    writeFileSync(join(repo, '.gitignore'), '.antatlas/\n');
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'first');
    return repo;
  }

  function writeLargeFeatureDescription(repo: string, description: string): void {
    writeFileSync(
      join(repo, '.antatlas/features.json'),
      JSON.stringify({ features: [{ ...LARGE_FEATURE_ENTRY, description }] }),
    );
  }

  /** The features of the stored map below the large feature. */
  function readSubFeatures(repo: string) {
    const map = readMapFile(repo);
    const largeFeature = map?.features.find((feature) => feature.name === LARGE_FEATURE_ENTRY.name);
    return map?.features.filter((feature) => feature.parent === largeFeature?.id) ?? [];
  }

  it('runs the namer for a large feature without smaller features, also when each description is current', async () => {
    const repo = makeLargeFeatureRepo();
    const target = findTarget(repo);
    // The first map marks the description as old: no earlier map. A new description removes the mark.
    await updateMap(target, 'main');
    writeLargeFeatureDescription(repo, 'Runs the steps of the app.');
    await updateMap(target, 'main');
    expect(readMapFile(repo)?.features.every(hasCurrentDescription)).toBe(true);

    const languageModel = new SubFeatureLanguageModel();
    const featureNamer = vi.fn((namerTarget: Target, isCodeUnchanged: () => boolean) =>
      runNamer(namerTarget, silentOutput, { languageModel, isCodeUnchanged }),
    );
    const result = await updateMap(target, 'main', { featureNamer });
    expect(featureNamer).toHaveBeenCalledOnce();
    expect(result.isUpdated && result.namingProblem).toBeUndefined();
    expect(readSubFeatures(repo).map(({ description, isStale }) => [description, isStale])).toEqual([
      [expect.stringMatching(/^Uses n\d+\.$/), undefined],
      [expect.stringMatching(/^Uses n\d+\.$/), undefined],
    ]);

    // The large feature has its sub-features now: the next update does not run the namer.
    await updateMap(target, 'main', { featureNamer });
    expect(featureNamer).toHaveBeenCalledOnce();
  });

  it('the status counts the features that wait for a split with the rule that the entry point gives (S36)', async () => {
    const repo = makeLargeFeatureRepo();
    const target = findTarget(repo);
    await updateMap(target, 'main');
    expect(checkMapUpdate(target, 'main')).not.toHaveProperty('waitingSplitCount');
    const status = checkMapUpdate(target, 'main', countWaitingSplits);
    expect(status.waitingSplitCount).toBe(1);
    // A split that waits is not a reason for an update: the page does not start the namer for it.
    expect(status.reasons).toEqual([]);
    expect(decideMapUpdate(status)).toBe('none');
    expect(checkStoredMapWithoutEntry(repo, 'main', 'no entry file', countWaitingSplits).waitingSplitCount).toBe(1);
  });

  it('name: the descriptions of the new sub-features are current without an earlier map', async () => {
    const repo = makeLargeFeatureRepo();
    const target = findTarget(repo);
    // The `name` command runs the namer first; then the update gets the anchors of its texts.
    const { describedFeatures } = await runNamer(target, silentOutput, {
      languageModel: new SubFeatureLanguageModel(),
    });
    await updateMap(target, 'main', { describedFeatures });
    expect(readSubFeatures(repo).map((feature) => feature.isStale)).toEqual([undefined, undefined]);
    // Without the anchors, a description without an earlier map is old.
    rmSync(join(repo, MAP_FILE_PATH));
    await updateMap(target, 'main');
    expect(readSubFeatures(repo).map((feature) => feature.isStale)).toEqual([true, true]);
  });
});

describe('the move of a feature on a load without code after the update of the map (S35)', () => {
  const silentOutput = { info: () => undefined, error: () => undefined };

  it('runs the namer when a feature can move to the main call into its module, and stores the moved feature', async () => {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-update-')));
    folders.push(repo);
    writeEmptyLoadRepo(repo);
    git(repo, 'init', '--quiet', '--initial-branch=main');
    writeFileSync(join(repo, '.gitignore'), '.antatlas/\n');
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'first');
    const target = findTarget(repo);
    // The first map marks the descriptions as old: no earlier map. New descriptions remove the marks.
    await updateMap(target, 'main');
    const newEntries = EMPTY_LOAD_ENTRIES.map((entry) => ({ ...entry, description: `${entry.description} Now.` }));
    writeFileSync(join(repo, '.antatlas/features.json'), JSON.stringify({ features: newEntries }));
    await updateMap(target, 'main');
    expect(readMapFile(repo)?.features.every(hasCurrentDescription)).toBe(true);

    const featureNamer = vi.fn((namerTarget: Target, isCodeUnchanged: () => boolean) =>
      runNamer(namerTarget, silentOutput, { languageModel: new SubFeatureLanguageModel(), isCodeUnchanged }),
    );
    const result = await updateMap(target, 'main', { featureNamer });
    expect(featureNamer).toHaveBeenCalledOnce();
    expect(result.isUpdated && result.namingProblem).toBeUndefined();
    const map = readMapFile(repo);
    const updateTheMap = map?.features.find((feature) => feature.name === 'Update the map');
    const findNodeName = (id: string | undefined): string | undefined => {
      const visit = (node: TreeNode): TreeNode | undefined =>
        node.id === id ? node : node.children.map(visit).find((found) => found !== undefined);
      return map && visit(map.root)?.name;
    };
    expect(findNodeName(updateTheMap?.id)).toBe('updateMap');

    // The feature moved: the next update does not run the namer.
    await updateMap(target, 'main', { featureNamer });
    expect(featureNamer).toHaveBeenCalledOnce();
  });
});
