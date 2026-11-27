import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, normalize, relative, sep } from 'node:path';

/** A path from the repo root, with `/` as the separator and no leading `./`. */
export function toRepoPath(path: string): string {
  return normalize(path).split(sep).join('/').replace(/^\.\//, '');
}

/**
 * True when `file` (from the repo root) is a file that is really inside the repo.
 * The check uses the real paths, so a symbolic link to a file outside the repo does not count.
 */
export function isFileInRepo(repoPath: string, file: string): boolean {
  return isInRepo(repoPath, file) && statSync(join(repoPath, file)).isFile();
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

/** True when `folder` (from the repo root) is a folder that is really inside the repo. */
export function isFolderInRepo(repoPath: string, folder: string): boolean {
  return isInRepo(repoPath, folder) && statSync(join(repoPath, folder)).isDirectory();
}

function isInRepo(repoPath: string, path: string): boolean {
  try {
    const inside = relative(realpathSync(repoPath), realpathSync(join(repoPath, path)));
    return inside !== '' && !isAbsolute(inside) && inside.split(sep)[0] !== '..';
  } catch {
    return false;
  }
}
