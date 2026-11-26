import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildMap, type Target } from '../engine/build-map.ts';
import { addToFeatureFile } from '../engine/feature-file.ts';
import { isFileInRepo } from '../engine/repo-path.ts';
import { FEATURE_FILE } from '../shared/feature-file.ts';
import { ClaudeCode } from './claude-code.ts';
import type { Llm } from './llm.ts';
import { type GroupResult, groupsToName, nameFeatures, toEntries } from './name-features.ts';

/** The output of the command: the progress and the result go to stderr and stdout. */
export interface Output {
  info: (text: string) => void;
  error: (text: string) => void;
}

/**
 * `antatlas-viz name`: gives new names to the guessed features of a repo and adds them to the
 * feature file of the repo. Returns the exit code: 1 when a request failed.
 */
export async function runNamer(target: Target, output: Output, llm: Llm = new ClaudeCode()): Promise<number> {
  const map = await buildMap(target);
  const readFile = (file: string): string | undefined =>
    isFileInRepo(target.repoPath, file) ? readFileSync(join(target.repoPath, file), 'utf8') : undefined;
  const groups = groupsToName(map.root).length;
  if (groups === 0) {
    output.info('antatlas-viz: all of the features have a name in the feature file. Nothing to do.');
    return 0;
  }
  output.error(`antatlas-viz: names ${groups} groups of features of ${map.repo} with ${llm.name} — about a minute`);
  const results = await nameFeatures(map, {
    llm,
    readFile,
    onGroup: (result) => output.error(progressOf(result)),
  });
  const names = results.flatMap((result) => result.names);
  if (names.length > 0) addToFeatureFile(target.repoPath, toEntries(map.root, names));
  for (const result of results) {
    for (const { node, name } of result.names) {
      const depth = node === result.group.top ? '' : '  ';
      output.info(`${depth}${name}  ← ${node.feature?.name} (${node.name})`);
    }
  }
  const failed = results.filter((result) => result.error !== undefined);
  const file = join(target.repoPath, FEATURE_FILE);
  output.info(
    `antatlas-viz: ${names.length > 0 ? `${names.length} new names in ${file}` : `no new names; ${file} is not changed`}`,
  );
  if (failed.length > 0) {
    output.error(`antatlas-viz: ${failed.length} groups got no names. Run the command again to name them.`);
    return 1;
  }
  return 0;
}

function progressOf(result: GroupResult): string {
  const group = result.group.top.feature?.name ?? result.group.top.name;
  if (result.error !== undefined) return `✗ ${group}: ${result.error}`;
  const omitted = result.omitted.length > 0 ? ` (too large to show: ${result.omitted.join(', ')})` : '';
  return `✓ ${group}: ${result.names.length} names${omitted}`;
}
