import { type FSWatcher, realpathSync, watch } from 'node:fs';
import { join, sep } from 'node:path';
import { findGitFolders } from './find-git-folders.ts';

// The observer of the code. The system tells each change of a file (`fs.watch`): the observer does
// no periodic work. It keeps only the changes that can make the stored map old, and it gives one
// signal for each group of changes.

/** The time without a change before the signal, in milliseconds: a save or a commit gives one signal, not ten. */
const QUIET_TIME = 300;

/** The folders that never hold a project file: the packages, and the data of git. */
const IGNORED_FOLDERS = new Set(['node_modules', '.git']);

/** Git writes a lock file first, then renames it. A lock file alone does not change a ref. */
const LOCK_FILE = /\.lock$/;

/** One signal of the observer: the changes after the last signal. */
export interface CodeChange {
  /** True when the stored map (`mapFile`) changed too. */
  isMapChanged: boolean;
}

export interface CodeWatchOptions {
  /**
   * True when a change of the file can change the map. The path is from the repo folder, with `/`
   * as the separator. Absent: each file outside `node_modules/` and `.git/` is a change.
   */
  isProjectFile?: ((file: string) => boolean) | undefined;
  /** The stored map, from the repo folder. Its change gives a signal with `isMapChanged`. */
  mapFile: string;
  onCodeChange: (change: CodeChange) => void;
}

export interface CodeWatch {
  /** Stops the observer: no signal comes after it. */
  close: () => void;
}

/**
 * Watches the repo folder and the refs of git. A signal comes 300 ms after the last change of:
 * - a project file (`isProjectFile`), or the stored map (`mapFile`);
 * - `HEAD` of the working tree (a `git checkout`), and its index (`git add`, `git reset`);
 * - a branch in `refs/heads/` or in `packed-refs` (a commit).
 * The repo can be a folder inside a git repo, or a linked worktree: git tells where its folders are.
 */
export function watchCodeChanges(repoPath: string, options: CodeWatchOptions): CodeWatch {
  let timer: NodeJS.Timeout | undefined;
  let isMapChanged = false;
  let isClosed = false;

  const onRelevantChange = (isMapFile: boolean): void => {
    if (isClosed) return;
    isMapChanged ||= isMapFile;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const change = { isMapChanged };
      isMapChanged = false;
      timer = undefined;
      options.onCodeChange(change);
    }, QUIET_TIME);
  };

  const repoFolder = realpathSync(repoPath);
  const onRepoFileChange = (file: string | null): void => {
    const path = file === null ? undefined : file.split(sep).join('/');
    // A change without the name of the file can be a change of the stored map too.
    if (isWatchedRepoFile(path, options)) onRelevantChange(path === undefined || path === options.mapFile);
  };
  const watchers = [
    watchFolder(repoFolder, { isRecursive: true }, onRepoFileChange),
    ...watchGitRefs(repoFolder, () => onRelevantChange(false)),
  ].filter((watcher) => watcher !== undefined);

  return {
    close: () => {
      isClosed = true;
      clearTimeout(timer);
      for (const watcher of watchers) watcher.close();
    },
  };
}

/**
 * True when a change of the file can change the status of the stored map. `undefined`: the system
 * did not tell the file, and it can be a project file. A `.gitignore` tells which new files git
 * counts as uncommitted changes.
 */
function isWatchedRepoFile(path: string | undefined, { isProjectFile, mapFile }: CodeWatchOptions): boolean {
  if (path === undefined) return true;
  const parts = path.split('/');
  if (parts.some((part) => IGNORED_FOLDERS.has(part))) return false;
  return path === mapFile || parts.at(-1) === '.gitignore' || !isProjectFile || isProjectFile(path);
}

/**
 * Watches `HEAD` and the index of the working tree, `packed-refs` and `refs/heads/`. The refs of the
 * remotes and the objects of git do not count: a commit changes a ref of a branch.
 */
function watchGitRefs(repoFolder: string, onRefChange: () => void): (FSWatcher | undefined)[] {
  const gitFolders = findGitFolders(repoFolder);
  if (!gitFolders) return [];
  const { gitFolder, commonGitFolder } = gitFolders;
  const isLinkedWorktree = gitFolder !== commonGitFolder;
  // `HEAD` and `index` of the common folder are the files of another working tree. The index of
  // this working tree tells the staged changes: `git add` and `git reset` change only it.
  const refFiles = isLinkedWorktree ? ['HEAD', 'index'] : ['HEAD', 'index', 'packed-refs'];
  const onFileOf =
    (names: readonly string[]) =>
    (file: string | null): void => {
      if (file === null || names.includes(file)) onRefChange();
    };
  return [
    watchFolder(gitFolder, { isRecursive: false }, onFileOf(refFiles)),
    isLinkedWorktree ? watchFolder(commonGitFolder, { isRecursive: false }, onFileOf(['packed-refs'])) : undefined,
    watchFolder(join(commonGitFolder, 'refs', 'heads'), { isRecursive: true }, (file) => {
      if (file === null || !LOCK_FILE.test(file)) onRefChange();
    }),
  ];
}

/**
 * Watches a folder. `undefined` when the system cannot watch it. An error later stops this
 * watcher only: the page still checks the map when the user returns to it.
 */
function watchFolder(
  folder: string,
  { isRecursive }: { isRecursive: boolean },
  onFileChange: (file: string | null) => void,
): FSWatcher | undefined {
  const reportProblem = (error: unknown): void => {
    console.error(`antatlas-viz: cannot watch the changes in ${folder}: ${(error as Error).message}`);
  };
  try {
    // `persistent: false`: the observer alone does not keep the process open.
    const watcher = watch(folder, { recursive: isRecursive, persistent: false }, (_event, file) => onFileChange(file));
    watcher.on('error', (error) => {
      reportProblem(error);
      watcher.close();
    });
    return watcher;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') reportProblem(error);
    return undefined;
  }
}
