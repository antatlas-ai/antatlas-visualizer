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
  try {
    const path = relative(realpathSync(repoPath), realpathSync(join(repoPath, file)));
    if (path === '' || isAbsolute(path) || path.split(sep)[0] === '..') return false;
    return statSync(join(repoPath, file)).isFile();
  } catch {
    return false;
  }
}
