import { z } from 'zod';
import { isFileInRepo, readRepoFile, writeRepoFile } from '../repo/repo-path.ts';
import { FEATURE_FILE_PATH, FeatureFileSchema, type NamedFeature } from './feature-file-schema.ts';

/**
 * The named features of a repo. A repo without the feature file has none.
 * Only a regular file that is really inside the repo counts: a symbolic link to a file outside the
 * repo can show a part of that file in an error, and a named pipe can stop the server.
 */
export function readFeatureFile(repoPath: string): NamedFeature[] {
  if (!isFileInRepo(repoPath, FEATURE_FILE_PATH)) return [];
  const text = readRepoFile(repoPath, FEATURE_FILE_PATH);
  // A file that the repo has but that cannot be read (for example, no permission) is an error. With
  // no entries in its place, the `name` command can write over the entries of the file.
  if (text === undefined) throw new Error(`${FEATURE_FILE_PATH} cannot be read`);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new Error(`${FEATURE_FILE_PATH} is not valid JSON: ${(error as Error).message}`);
  }
  const parsed = FeatureFileSchema.safeParse(json);
  if (!parsed.success) throw new Error(`${FEATURE_FILE_PATH} is not correct:\n${z.prettifyError(parsed.error)}`);
  return parsed.data.features;
}

/**
 * Changes the entries of the feature file: `changeNamedFeatures` gets the entries that are in the
 * file now and gives the new entries. Makes the file when the repo has none. `writeRepoFile` writes
 * only into a folder and a file that are really inside the repo, and it replaces the old file in
 * one step.
 */
export function updateFeatureFile(
  repoPath: string,
  changeNamedFeatures: (namedFeatures: readonly NamedFeature[]) => NamedFeature[],
): void {
  const featureFile = FeatureFileSchema.parse({ features: changeNamedFeatures(readFeatureFile(repoPath)) });
  writeRepoFile(repoPath, FEATURE_FILE_PATH, `${JSON.stringify(featureFile, null, 2)}\n`);
}
