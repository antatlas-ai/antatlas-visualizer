import { normalize, sep } from 'node:path';

/** A path from the repo root, with `/` as the separator and no leading `./`. */
export function toRepoPath(path: string): string {
  return normalize(path).split(sep).join('/').replace(/^\.\//, '');
}
