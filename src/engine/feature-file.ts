import { randomUUID } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { FEATURE_FILE, FeatureFileSchema, type NamedFeature } from '../shared/feature-file.ts';
import { isFileInRepo, isFolderInRepo } from './repo-path.ts';

/**
 * The named features of a repo. A repo without the feature file has none.
 * Only a regular file that is really inside the repo counts: a symbolic link to a file outside the
 * repo can show a part of that file in an error, and a named pipe can stop the server.
 */
export function readFeatureFile(repoPath: string): NamedFeature[] {
  if (!isFileInRepo(repoPath, FEATURE_FILE)) return [];
  const text = readFileSync(join(repoPath, FEATURE_FILE), 'utf8');
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new Error(`${FEATURE_FILE} is not valid JSON: ${(error as Error).message}`);
  }
  const parsed = FeatureFileSchema.safeParse(json);
  if (!parsed.success) throw new Error(`${FEATURE_FILE} is not correct:\n${z.prettifyError(parsed.error)}`);
  return parsed.data.features;
}

/**
 * Changes the entries of the feature file: `update` gets the entries that are in the file now and
 * gives the new entries. Makes the file when the repo has none. The folder and the file must be
 * really inside the repo, for the same reason as above. The new file replaces the old one in one
 * step: a stop in the middle of the write does not damage it.
 */
export function updateFeatureFile(
  repoPath: string,
  update: (features: readonly NamedFeature[]) => NamedFeature[],
): void {
  const folder = dirname(FEATURE_FILE);
  mkdirSync(join(repoPath, folder), { recursive: true });
  if (!isFolderInRepo(repoPath, folder)) throw new Error(`${folder} is not a folder inside the repo`);
  const path = join(repoPath, FEATURE_FILE);
  if (lstatSync(path, { throwIfNoEntry: false }) && !isFileInRepo(repoPath, FEATURE_FILE)) {
    throw new Error(`${FEATURE_FILE} is not a regular file inside the repo`);
  }
  const file = FeatureFileSchema.parse({ features: update(readFeatureFile(repoPath)) });
  // The repo can have a symbolic link at a known path. The name of the temporary file is random, and
  // the flag `wx` makes a new file: a file or a link at that path stops the write.
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temp, `${JSON.stringify(file, null, 2)}\n`, { flag: 'wx' });
    renameSync(temp, path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') rmSync(temp, { force: true });
    throw error;
  }
}
