import { execFileSync } from 'node:child_process';
import type { FileChange } from '../code-map-contract/feature-changes-schema.ts';
import type { DiffPartRange } from '../code-map-contract/shift-function-ranges.ts';
import { type FileLineChanges, parseChangedLines, parseDiffPartRanges, parseFileDiff } from './parse-file-diff.ts';

/** A full commit id: SHA-1 or SHA-256. */
const COMMIT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/** What git tells about the analysed repo and its target branch. */
export interface GitState {
  /** The last commit of the target branch. Absent: the repo has no such branch, or git cannot tell. */
  branchCommit?: string;
  /** The commit of HEAD. Absent: the repo has no commit, or git cannot tell. */
  headCommit?: string;
  /** The number of the commits of the branch after `mapCommit`. Absent: git does not know `mapCommit`. */
  newCommitCount?: number;
  /** The files with uncommitted changes, also the new files that git does not ignore. Paths from the repo root. */
  changedFiles: string[];
  /** Why git cannot give the state. Absent: git gave it. */
  problem?: string;
}

/**
 * Reads the state of the repo with git: the last commit of the target branch, HEAD and the
 * uncommitted changes. `repoPath` can be a folder inside a git repo: the paths are then from this
 * folder, and the changes outside it do not count.
 */
export function readGitState(repoPath: string, branch: string, mapCommit?: string): GitState {
  const isGitRepo = runGit(repoPath, ['rev-parse', '--is-inside-work-tree']);
  if (isGitRepo.problem) return { changedFiles: [], problem: isGitRepo.problem };
  if (isGitRepo.output?.trim() !== 'true') return { changedFiles: [], problem: 'The repo is not a git repository.' };
  // The name goes into a full ref: a name such as `HEAD~3` is not a branch. Git does not make a
  // branch with a name that starts with `-` either.
  if (branch.startsWith('-') || runGit(repoPath, ['check-ref-format', `refs/heads/${branch}`]).output === undefined) {
    return { changedFiles: [], problem: `"${branch}" is not a correct name of a branch.` };
  }
  const branchCommit = readCommit(repoPath, `refs/heads/${branch}`);
  const headCommit = readCommit(repoPath, 'HEAD');
  // `mapCommit` comes from a file of the repo: only a commit id goes to git, never an option.
  const isKnownMapCommit =
    mapCommit !== undefined && COMMIT_ID.test(mapCommit) && readCommit(repoPath, mapCommit) === mapCommit;
  const newCommitCount =
    isKnownMapCommit && branchCommit
      ? Number(runGit(repoPath, ['rev-list', '--count', `${mapCommit}..${branchCommit}`]).output ?? Number.NaN)
      : undefined;
  const changedFiles = headCommit ? readChangedFiles(repoPath) : [];
  return {
    ...(branchCommit && { branchCommit }),
    ...(headCommit && { headCommit }),
    ...(newCommitCount !== undefined && Number.isInteger(newCommitCount) && { newCommitCount }),
    changedFiles: changedFiles ?? [],
    // Without the list of the changes, a working tree with changes looks clean: the map then gets a
    // commit that is not true.
    ...(changedFiles === undefined && { problem: 'Git cannot list the uncommitted changes.' }),
  };
}

/** The files that changed between two commits, from the repo folder. */
export interface ChangedFilesBetween {
  changedFiles: string[];
  /** The files of `changedFiles` that did not exist at the first commit (S25). */
  addedFiles: string[];
}

/**
 * The files that changed between two commits, and the added files in them. `undefined` when git
 * does not know one of the commits (for example, a rebase removed the earlier commit).
 * `--no-renames`: a renamed file gives its old path and its new path, and the new path is added.
 */
export function readChangedFilesBetween(
  repoPath: string,
  fromCommit: string,
  toCommit: string,
): ChangedFilesBetween | undefined {
  // The commits come from a file of the repo: only a commit id goes to git, never an option.
  if (!COMMIT_ID.test(fromCommit) || !COMMIT_ID.test(toCommit)) return undefined;
  const diff = runGit(repoPath, [
    'diff',
    '--name-status',
    '--no-renames',
    '-z',
    '--relative',
    fromCommit,
    toCommit,
    '--',
    '.',
  ]);
  if (diff.output === undefined) return undefined;
  // Each change is two fields: the letter of the state (`A`, `M`, `D`, …) and the path.
  const fields = diff.output.split('\0');
  const changedFiles: string[] = [];
  const addedFiles: string[] = [];
  for (let index = 0; index + 1 < fields.length; index += 2) {
    const state = fields[index];
    const file = fields[index + 1];
    if (!file) continue;
    changedFiles.push(file);
    if (state === 'A') addedFiles.push(file);
  }
  return { changedFiles, addedFiles };
}

/**
 * The changed lines of each file between two commits, in the order of `files` (S50). `undefined`
 * when git does not know one of the commits (for example, a rebase removed it), or cannot give the
 * changes. One run of git for each file: the output then needs no path of a file, which git can
 * write in quotes. `--literal-pathspecs`: a path that starts with `:` is a path, not a pathspec of
 * git. `--no-ext-diff` and `--no-textconv`: no program of the user writes the output.
 */
export function readFileChangesBetween(
  repoPath: string,
  fromCommit: string,
  toCommit: string,
  files: readonly string[],
): FileChange[] | undefined {
  // The commits come from a file of the repo: only a commit id goes to git, never an option.
  if (!COMMIT_ID.test(fromCommit) || !COMMIT_ID.test(toCommit)) return undefined;
  if (readCommit(repoPath, fromCommit) !== fromCommit || readCommit(repoPath, toCommit) !== toCommit) return undefined;
  const changes: FileChange[] = [];
  for (const file of files) {
    const diff = runGit(repoPath, [
      '--literal-pathspecs',
      'diff',
      '-U3',
      '--no-renames',
      '--no-color',
      '--no-ext-diff',
      '--no-textconv',
      '--relative',
      fromCommit,
      toCommit,
      '--',
      file,
    ]);
    if (diff.output === undefined) return undefined;
    changes.push(parseFileDiff(file, diff.output));
  }
  return changes;
}

/**
 * The changed lines of each file between two commits (S52): the lines at `toCommit` that changed, and the
 * places of the removed lines. `undefined` when git does not know one of the commits. One run of git for each
 * file, as `readFileChangesBetween`.
 */
export function readChangedLinesBetween(
  repoPath: string,
  fromCommit: string,
  toCommit: string,
  files: readonly string[],
): Map<string, FileLineChanges> | undefined {
  // The commits come from a file of the repo: only a commit id goes to git, never an option.
  if (!COMMIT_ID.test(fromCommit) || !COMMIT_ID.test(toCommit)) return undefined;
  const changes = new Map<string, FileLineChanges>();
  for (const file of files) {
    const diff = runGit(repoPath, [
      '--literal-pathspecs',
      'diff',
      '-U0',
      '--no-renames',
      '--no-color',
      '--no-ext-diff',
      '--no-textconv',
      // Only the heads of the parts are read: a file that git takes as binary still gives its lines.
      '--text',
      '--relative',
      fromCommit,
      toCommit,
      '--',
      file,
    ]);
    if (diff.output === undefined) return undefined;
    changes.set(file, parseChangedLines(diff.output));
  }
  return changes;
}

/**
 * The options of `git diff` for the parts of one file in the working tree (S58a). `--inter-hunk-context=0`: git does
 * not join two separate edits into one part. `--text`: only the heads of the parts are read, and a source file that
 * git takes as binary still gives its parts (qa of S58a).
 */
const WORKING_TREE_DIFF_OPTIONS = [
  'diff',
  '-U0',
  '--inter-hunk-context=0',
  '--no-renames',
  '--no-color',
  '--no-ext-diff',
  '--no-textconv',
  '--text',
  '--relative',
];

/**
 * The parts of the diff of one file between a commit and the working tree (S58a): the lines of the map at the commit
 * then move to the current lines (`shiftFunctionRanges`). `undefined` when `commit` is not a commit that git knows,
 * or git cannot give the diff.
 */
export function readWorkingTreeDiff(repoPath: string, commit: string, file: string): DiffPartRange[] | undefined {
  // The commit comes from a file of the repo: only a commit id goes to git, never an option or a tree.
  if (!COMMIT_ID.test(commit) || readCommit(repoPath, commit) !== commit) return undefined;
  const diff = runGit(repoPath, ['--literal-pathspecs', ...WORKING_TREE_DIFF_OPTIONS, commit, '--', file]);
  if (diff.output === undefined) return undefined;
  if (parseFileDiff(file, diff.output).state !== 'removed') return parseDiffPartRanges(diff.output);
  // Git reads the working tree through the index: after a staged removal, a file that is on disk again is a removed
  // file. The file of the commit against the file on disk then gives the parts (qa of S58a). Without the file on
  // disk, this git fails, and the removal stays.
  const fileDiff = runGit(repoPath, [
    '--literal-pathspecs',
    ...WORKING_TREE_DIFF_OPTIONS,
    `${commit}:./${file}`,
    '--',
    file,
  ]);
  return parseDiffPartRanges(fileDiff.output ?? diff.output);
}

/**
 * The last change of each file, in the order of `files`: the last commit that changed it, up to
 * `toCommit`, with the changed lines of that commit (fix of S50). A mark without the commit of the
 * last view shows it. `undefined` when git does not know `toCommit`. A file without a commit in git
 * comes without lines. The first line of the output is the commit and its subject, then the diff.
 */
export function readLastFileChanges(
  repoPath: string,
  toCommit: string,
  files: readonly string[],
): FileChange[] | undefined {
  // The commit comes from a file of the repo: only a commit id goes to git, never an option.
  if (!COMMIT_ID.test(toCommit) || readCommit(repoPath, toCommit) !== toCommit) return undefined;
  const changes: FileChange[] = [];
  for (const file of files) {
    const log = runGit(repoPath, [
      '--literal-pathspecs',
      'log',
      '-1',
      '-p',
      '-U3',
      '--no-renames',
      '--no-color',
      '--no-ext-diff',
      '--no-textconv',
      '--relative',
      '--format=%H%x00%s',
      toCommit,
      '--',
      file,
    ]);
    if (log.output === undefined) return undefined;
    const headEnd = log.output.indexOf('\n');
    const [commit, subject = ''] = (headEnd < 0 ? log.output : log.output.slice(0, headEnd)).split('\0');
    if (!commit) {
      changes.push({ file, state: 'modified' });
      continue;
    }
    changes.push({ ...parseFileDiff(file, log.output.slice(headEnd + 1)), lastChange: { commit, subject } });
  }
  return changes;
}

/**
 * The date of the commit in the ISO form of git (`%cI`), for the card of the repo (S67a). `undefined`: `commit` is not
 * a full commit id, or git does not know it. Only a commit id goes to git, never an option.
 */
export function readCommitDate(repoPath: string, commit: string): string | undefined {
  if (!COMMIT_ID.test(commit) || readCommit(repoPath, commit) !== commit) return undefined;
  return runGit(repoPath, ['show', '-s', '--format=%cI', commit]).output?.trim() || undefined;
}

/**
 * The files with uncommitted changes, also the new files that git does not ignore, paths from the repo folder (S67a).
 * Without a commit, the list is empty. `undefined`: git cannot give the list.
 */
export function readUncommittedFiles(repoPath: string): string[] | undefined {
  return readCommit(repoPath, 'HEAD') === undefined ? [] : readChangedFiles(repoPath);
}

/** A commit of the history: its short id, the date of the commit (`YYYY-MM-DD`) and its subject. */
export interface LastCommit {
  commit: string;
  date: string;
  subject: string;
}

/**
 * The last `count` commits that changed one of the files, the newest first, for the card of a feature (S68a). The
 * paths are from the repo folder. No file or no commit in the repo: an empty list. `undefined`: git cannot read the
 * history. One run of `git log`; a path is never an option or a pathspec of git (`--literal-pathspecs`).
 */
export function readLastCommits(repoPath: string, files: readonly string[], count: number): LastCommit[] | undefined {
  if (files.length === 0 || count < 1 || readCommit(repoPath, 'HEAD') === undefined) return [];
  const log = runGit(repoPath, [
    '--literal-pathspecs',
    'log',
    `--max-count=${Math.floor(count)}`,
    '--format=%h%x00%cs%x00%s',
    'HEAD',
    '--',
    ...files,
  ]);
  if (log.output === undefined) return undefined;
  return log.output
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => {
      const [commit = '', date = '', subject = ''] = line.split('\0');
      return { commit, date, subject };
    });
}

function readCommit(repoPath: string, revision: string): string | undefined {
  return runGit(repoPath, ['rev-parse', '--verify', '--quiet', `${revision}^{commit}`]).output?.trim() || undefined;
}

/**
 * The staged changes (the index against HEAD), the unstaged changes (the working tree against the
 * index), and the new files that git does not ignore. One `git status` reads the index one time: a
 * `git add` or a `git reset` during the read cannot hide a change. A staged change counts also when
 * the working copy is the same as HEAD: the next commit has it. `--no-renames`: a renamed file gives
 * its old path and its new path, so that a code file that becomes `.md` still counts. `undefined`
 * when git cannot give the list.
 */
function readChangedFiles(repoPath: string): string[] | undefined {
  // The paths of `--porcelain` are from the root of the git repo, not from the repo folder in it.
  const prefix = runGit(repoPath, ['rev-parse', '--show-prefix']).output?.replace(/\n$/, '');
  const status = runGit(repoPath, [
    'status',
    '--porcelain=v1',
    '-z',
    '--no-renames',
    '--untracked-files=all',
    '--',
    '.',
  ]);
  if (prefix === undefined || status.output === undefined) return undefined;
  // Each entry is `XY <path>`: the two letters of the state, a space and the path.
  const files = status.output
    .split('\0')
    .filter((entry) => entry.length > 3 && entry.startsWith(prefix, 3))
    .map((entry) => entry.slice(3 + prefix.length));
  return [...new Set(files)].sort();
}

/**
 * Runs git in the repo with a list of arguments: no shell reads them. `output` is absent when git
 * exits with an error. `GIT_OPTIONAL_LOCKS=0`: a read does not lock the index of the user. The output
 * can be 64 MB: the changes of a large file (S50).
 */
/**
 * True when the folder is in a git working tree and git does not ignore `file` (a path from the folder), S66: a commit
 * can then put the file into git. False outside a git working tree and for an ignored file.
 */
export function canGitKeepFile(repoPath: string, file: string): boolean {
  if (runGit(repoPath, ['rev-parse', '--is-inside-work-tree']).output?.trim() !== 'true') return false;
  // `check-ignore` exits with 0 only when git ignores the file: `runGit` then gives the output.
  return runGit(repoPath, ['check-ignore', '--quiet', '--', file]).output === undefined;
}

/**
 * The absolute path of the git folder of the working tree, for the records of the hook before a prompt (S68c): git
 * does not keep a file in it. `undefined`: the folder is not in a git repo.
 */
export function readGitFolder(repoPath: string): string | undefined {
  return runGit(repoPath, ['rev-parse', '--absolute-git-dir']).output?.trim() || undefined;
}

function runGit(repoPath: string, args: readonly string[]): { output?: string; problem?: string } {
  try {
    const output = execFileSync('git', args, {
      cwd: repoPath,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
      maxBuffer: 64 * 1024 * 1024,
    });
    return { output };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { problem: 'Git is not installed.' };
    return {};
  }
}
