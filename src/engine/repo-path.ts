import { realpathSync, statSync } from 'node:fs';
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
