import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { FEATURE_FILE, FeatureFileSchema, type NamedFeature } from '../shared/feature-file.ts';
import { isFileInRepo } from './repo-path.ts';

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
