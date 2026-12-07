import { randomUUID } from 'node:crypto';
import {
  chmodSync,
  type Dirent,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  type Stats,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, normalize, relative, sep } from 'node:path';

/** A path from the repo root, with `/` as the separator and no leading `./`. */
export function toRepoPath(path: string): string {
  return normalize(path).split(sep).join('/').replace(/^\.\//, '');
}

/**
 * True when `file` (from the repo root) is a file that is really inside the repo.
 * The check uses the real paths, so a symbolic link to a file outside the repo does not count.
 */
export function isFileInRepo(repoPath: string, file: string): boolean {
  return statInRepo(repoPath, file)?.isFile() === true;
}

/**
 * The text of a file of the repo (from the repo root). `undefined` when the file is not a regular
 * file that is really inside the repo, or when it cannot be read (for example, no permission).
 * A named pipe is not a regular file: a read of it waits for a writer and stops the process.
 */
export function readRepoFile(repoPath: string, file: string): string | undefined {
  if (!isFileInRepo(repoPath, file)) return undefined;
  try {
    return readFileSync(join(repoPath, file), 'utf8');
  } catch {
    return undefined;
  }
}

/**
 * The time of the last change of a file of the repo (from the repo root), in milliseconds.
 * `undefined` when the file is not a regular file that is really inside the repo.
 */
export function readModifiedTime(repoPath: string, file: string): number | undefined {
  const stats = statInRepo(repoPath, file);
  return stats?.isFile() ? stats.mtimeMs : undefined;
}

/**
 * Writes `text` into `file` (from the repo root), and makes the folder of the file when the repo has
 * none. The folder must be really inside the repo. A file that exists must be a regular file that is
 * really inside the repo. The new file replaces the old one in one step: a stop in the middle of the
 * write does not damage it. The new file keeps the permissions of the old file. With `shouldKeepModifiedTime`, the new file keeps the modified time of the
 * old file: a check that compares the times of two files does not see the write.
 */
export function writeRepoFile(
  repoPath: string,
  file: string,
  text: string,
  { shouldKeepModifiedTime = false }: { shouldKeepModifiedTime?: boolean } = {},
): void {
  const folder = dirname(file);
  mkdirSync(join(repoPath, folder), { recursive: true });
  if (!isFolderInRepo(repoPath, folder)) throw new Error(`${folder} is not a folder inside the repo`);
  const path = join(repoPath, file);
  if (lstatSync(path, { throwIfNoEntry: false }) && !isFileInRepo(repoPath, file)) {
    throw new Error(`${file} is not a regular file inside the repo`);
  }
  // The repo can have a symbolic link at a known path. The name of the temporary file is random, and
  // the flag `wx` makes a new file: a file or a link at that path stops the write.
  const temporaryPath = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporaryPath, text, { flag: 'wx' });
    const oldStats = statSync(path, { throwIfNoEntry: false });
    // The new file keeps the permissions of the old file: a private file stays private (qa of S66).
    if (oldStats) chmodSync(temporaryPath, oldStats.mode & 0o7777);
    if (oldStats && shouldKeepModifiedTime) {
      utimesSync(temporaryPath, oldStats.atimeMs / 1000, oldStats.mtimeMs / 1000);
    }
    renameSync(temporaryPath, path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') rmSync(temporaryPath, { force: true });
    throw error;
  }
}

/**
 * Removes `file` (from the repo root). The file must be a regular file that is really inside the repo (S66): a
 * symbolic link or a folder at that path stops the removal with an error.
 */
export function removeRepoFile(repoPath: string, file: string): void {
  if (!isFileInRepo(repoPath, file) || lstatSync(join(repoPath, file)).isSymbolicLink()) {
    throw new Error(`${file} is not a regular file inside the repo`);
  }
  rmSync(join(repoPath, file));
}

/**
 * Removes `folder` (from the repo root) when it is an empty folder that is really inside the repo, and not the repo
 * itself (S66). Returns true when it removed the folder.
 */
export function removeEmptyRepoFolder(repoPath: string, folder: string): boolean {
  const path = join(repoPath, folder);
  if (!isFolderInRepo(repoPath, folder) || lstatSync(path).isSymbolicLink()) return false;
  if (readdirSync(path).length > 0) return false;
  rmdirSync(path);
  return true;
}

/**
 * The files of the repo whose name agrees with `isFoundFile`, from the repo root, in the order of their
 * paths. The search does not go into a folder for which `isSkippedFolder` is true. It does not follow a
 * symbolic link, and it ignores a folder that it cannot read.
 */
export function listRepoFiles(
  repoPath: string,
  isFoundFile: (fileName: string) => boolean,
  isSkippedFolder: (folderName: string) => boolean,
): string[] {
  const files: string[] = [];
  const visit = (folder: string): void => {
    let entries: Dirent[];
    try {
      entries = readdirSync(join(repoPath, folder), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = folder === '' ? entry.name : `${folder}/${entry.name}`;
      if (entry.isDirectory() && !isSkippedFolder(entry.name)) visit(path);
      else if (entry.isFile() && isFoundFile(entry.name)) files.push(path);
    }
  };
  visit('');
  return files.sort();
}

/** True when `folder` (from the repo root) is a folder that is really inside the repo. */
export function isFolderInRepo(repoPath: string, folder: string): boolean {
  return statInRepo(repoPath, folder)?.isDirectory() === true;
}

/**
 * The stats of `path` (from the repo root) when it is really inside the repo, else `undefined`.
 * The stats come from the real path that the check accepted. A file that another process removes
 * during the check gives `undefined`, not an error.
 */
function statInRepo(repoPath: string, path: string): Stats | undefined {
  try {
    const real = realpathSync(join(repoPath, path));
    const inside = relative(realpathSync(repoPath), real);
    if (inside === '' || isAbsolute(inside) || inside.split(sep)[0] === '..') return undefined;
    return statSync(real);
  } catch {
    return undefined;
  }
}
