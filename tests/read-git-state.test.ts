import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readLastCommits, readWorkingTreeDiff } from '../src/update-code-map/index.ts';

// The reader of the diff between a commit and the working tree (S58a), with real git in a temporary repo. The spy on
// `execFileSync` counts the runs of git.

vi.mock('node:child_process', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:child_process')>();
  return { ...original, execFileSync: vi.fn(original.execFileSync) };
});

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/**
 * The environment without the variables of git: the gate runs the tests in the pre-commit hook,
 * where `GIT_INDEX_FILE` is `.git/index`.
 */
const ENVIRONMENT_WITHOUT_GIT = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

/** Runs git without the hooks, the identity of the user and the background maintenance. */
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

const LINES = Array.from({ length: 12 }, (_, index) => `line ${index + 1}`);

/** A git repo with one commit of `src/app.ts`: 12 lines. The real path: on macOS, the temporary folder is a link. */
function makeGitRepo(): string {
  const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-diff-')));
  folders.push(repo);
  mkdirSync(join(repo, 'src'));
  writeFileSync(join(repo, 'src/app.ts'), `${LINES.join('\n')}\n`);
  git(repo, 'init', '--quiet', '--initial-branch=main');
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'first');
  return repo;
}

describe('readWorkingTreeDiff', () => {
  it('gives the parts of an uncommitted edit, and keeps two edits with one unchanged line between them apart', () => {
    const repo = makeGitRepo();
    const commit = git(repo, 'rev-parse', 'HEAD');
    expect(readWorkingTreeDiff(repo, commit, 'src/app.ts')).toEqual([]);
    const edited = ['new 1', 'new 2', ...LINES.slice(0, 5), 'changed 6', 'line 7', ...LINES.slice(8)];
    writeFileSync(join(repo, 'src/app.ts'), `${edited.join('\n')}\n`);
    expect(readWorkingTreeDiff(repo, commit, 'src/app.ts')).toEqual([
      { oldFirst: 0, oldCount: 0, newFirst: 1, newCount: 2 },
      { oldFirst: 6, oldCount: 1, newFirst: 8, newCount: 1 },
      { oldFirst: 8, oldCount: 1, newFirst: 9, newCount: 0 },
    ]);
  });

  it('compares the file of the commit with the file on disk after a staged removal (qa of S58a)', () => {
    const repo = makeGitRepo();
    const commit = git(repo, 'rev-parse', 'HEAD');
    git(repo, 'rm', '--quiet', 'src/app.ts');
    expect(readWorkingTreeDiff(repo, commit, 'src/app.ts')).toEqual([
      { oldFirst: 1, oldCount: 12, newFirst: 0, newCount: 0 },
    ]);
    // `git rm` removes the empty folder too.
    mkdirSync(join(repo, 'src'));
    writeFileSync(join(repo, 'src/app.ts'), `${['new 1', ...LINES].join('\n')}\n`);
    expect(git(repo, 'status', '--short', '--untracked-files=all')).toBe('D  src/app.ts\n?? src/app.ts');
    expect(readWorkingTreeDiff(repo, commit, 'src/app.ts')).toEqual([
      { oldFirst: 0, oldCount: 0, newFirst: 1, newCount: 1 },
    ]);
  });

  it('gives the parts of a source file that git takes as binary (qa of S58a)', () => {
    const repo = makeGitRepo();
    const commit = git(repo, 'rev-parse', 'HEAD');
    writeFileSync(join(repo, 'src/app.ts'), `${['// \0', ...LINES].join('\n')}\n`);
    expect(readWorkingTreeDiff(repo, commit, 'src/app.ts')).toEqual([
      { oldFirst: 0, oldCount: 0, newFirst: 1, newCount: 1 },
    ]);
  });

  it('gives undefined for a commit that git does not know and for the id of a tree', () => {
    const repo = makeGitRepo();
    expect(readWorkingTreeDiff(repo, 'f'.repeat(40), 'src/app.ts')).toBeUndefined();
    expect(readWorkingTreeDiff(repo, git(repo, 'rev-parse', 'HEAD^{tree}'), 'src/app.ts')).toBeUndefined();
  });

  it('gives undefined for an option in place of a commit, and git does not run', () => {
    const repo = makeGitRepo();
    vi.mocked(execFileSync).mockClear();
    expect(readWorkingTreeDiff(repo, `--output=${join(repo, 'diff.txt')}`, 'src/app.ts')).toBeUndefined();
    expect(execFileSync).not.toHaveBeenCalled();
  });
});

describe('readLastCommits', () => {
  it('gives the last commits of the files, the newest first, with the short id, the date and the subject', () => {
    const repo = makeGitRepo();
    writeFileSync(join(repo, 'src/other.ts'), 'other\n');
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'add the other file');
    writeFileSync(join(repo, 'src/app.ts'), 'changed\n');
    git(repo, 'commit', '--quiet', '-am', 'stage(S68a): change the app');
    const commits = readLastCommits(repo, ['src/app.ts'], 3);
    expect(commits?.map(({ subject }) => subject)).toEqual(['stage(S68a): change the app', 'first']);
    expect(commits?.[0]?.commit).toBe(git(repo, 'rev-parse', '--short', 'HEAD'));
    expect(commits?.[0]?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(readLastCommits(repo, ['src/app.ts', 'src/other.ts'], 2)?.map(({ subject }) => subject)).toEqual([
      'stage(S68a): change the app',
      'add the other file',
    ]);
  });

  it('reads a path that starts with `:` or `-` as a path, and gives an empty list without a file or a commit', () => {
    const repo = makeGitRepo();
    // With pathspec magic, `:(top)` is the whole repo; with the option, it is a file that is not in the history.
    expect(readLastCommits(repo, [':(top)', '--all'], 3)).toEqual([]);
    expect(readLastCommits(repo, [], 3)).toEqual([]);
    const emptyRepo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-empty-')));
    folders.push(emptyRepo);
    git(emptyRepo, 'init', '--quiet', '--initial-branch=main');
    expect(readLastCommits(emptyRepo, ['src/app.ts'], 3)).toEqual([]);
  });

  it('gives an empty list for a folder that is not in a git repo: it has no commit', () => {
    const folder = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-no-git-')));
    folders.push(folder);
    expect(readLastCommits(folder, ['src/app.ts'], 3)).toEqual([]);
  });
});
