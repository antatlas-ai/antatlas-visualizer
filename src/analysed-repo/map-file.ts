import { z } from 'zod';
import { type CodeMap, CodeMapSchema } from '../code-map-contract/code-map-schema.ts';
import { isFileInRepo, readRepoFile, writeRepoFile } from './repo-files.ts';

/** The path of the stored map from the root of the analysed repo. */
export const MAP_FILE_PATH = '.antatlas/map.json';

/** A map that the tool stores: it always tells its target branch and the commit of that branch. */
export type StoredCodeMap = CodeMap & { branch: string; commit: string };

/**
 * The stored map of a repo. `undefined` when the repo has no map file.
 * A file that cannot be read, or that does not agree with `CodeMapSchema`, is an error.
 */
export function readMapFile(repoPath: string): StoredCodeMap | undefined {
  if (!isFileInRepo(repoPath, MAP_FILE_PATH)) return undefined;
  const text = readRepoFile(repoPath, MAP_FILE_PATH);
  if (text === undefined) throw new Error(`${MAP_FILE_PATH} cannot be read`);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new Error(`${MAP_FILE_PATH} is not valid JSON: ${(error as Error).message}`);
  }
  const parsed = CodeMapSchema.safeParse(json);
  if (!parsed.success) throw new Error(`${MAP_FILE_PATH} is not correct:\n${z.prettifyError(parsed.error)}`);
  const map = parsed.data;
  if (map.branch === undefined || map.commit === undefined) {
    throw new Error(`${MAP_FILE_PATH} has no "branch" or no "commit"`);
  }
  return { ...map, branch: map.branch, commit: map.commit };
}

/**
 * Writes the map into the map file. The new file replaces the old one in one step. With
 * `shouldKeepModifiedTime`, the file keeps the time of the last build: a review of a feature is not
 * a build, and the check of the feature file compares this time (`checkMapUpdate`).
 */
export function writeMapFile(
  repoPath: string,
  map: StoredCodeMap,
  options: { shouldKeepModifiedTime?: boolean } = {},
): void {
  const checkedMap = CodeMapSchema.parse(map);
  writeRepoFile(repoPath, MAP_FILE_PATH, `${JSON.stringify(checkedMap, null, 2)}\n`, options);
}
