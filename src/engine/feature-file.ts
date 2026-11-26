import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { FEATURE_FILE, FeatureFileSchema, type NamedFeature } from '../shared/feature-file.ts';

/** The named features of a repo. A repo without the feature file has none. */
export function readFeatureFile(repoPath: string): NamedFeature[] {
  let text: string;
  try {
    text = readFileSync(join(repoPath, FEATURE_FILE), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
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
