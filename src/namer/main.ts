import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildMap, type Target } from '../engine/build-map.ts';
import { updateFeatureFile } from '../engine/feature-file.ts';
import { isFileInRepo } from '../engine/repo-path.ts';
import { FEATURE_FILE } from '../shared/feature-file.ts';
import { ClaudeCode } from './claude-code.ts';
import { longSentences, MAX_SENTENCE_WORDS } from './description-check.ts';
import type { Llm } from './llm.ts';
import { type GroupResult, groupsToName, nameFeatures, withTexts } from './name-features.ts';

/** The output of the command: the progress and the result go to stderr and stdout. */
export interface Output {
  info: (text: string) => void;
  error: (text: string) => void;
}

/**
 * `antatlas-viz name`: gives new names to the guessed features of a repo, and a description to each
 * feature that has none. Writes them into the feature file of the repo. Returns the exit code: 1
 * when a request failed.
 */
export async function runNamer(target: Target, output: Output, llm: Llm = new ClaudeCode()): Promise<number> {
  const map = await buildMap(target);
  const readFile = (file: string): string | undefined => {
    if (!isFileInRepo(target.repoPath, file)) return undefined;
    try {
      return readFileSync(join(target.repoPath, file), 'utf8');
    } catch {
      // For example, no permission to read the file: the request goes without it.
      return undefined;
    }
  };
  const groups = groupsToName(map.root).length;
  if (groups === 0) {
    output.info('antatlas-viz: all of the features have a name and a description in the feature file. Nothing to do.');
    return 0;
  }
  output.error(`antatlas-viz: describes ${groups} groups of features of ${map.repo} with ${llm.name} — about a minute`);
  const results = await nameFeatures(map, {
    llm,
    readFile,
    onGroup: (result) => output.error(progressOf(result)),
  });
  const texts = results.flatMap((result) => result.texts);
  if (texts.length > 0) updateFeatureFile(target.repoPath, (features) => withTexts(map.root, features, texts));
  let long = 0;
  for (const result of results) {
    for (const { node, name, description } of result.texts) {
      const depth = node === result.group.top ? '' : '  ';
      output.info(
        `${depth}${name === undefined ? node.feature?.name : `${name}  ← ${node.feature?.name} (${node.name})`}`,
      );
      output.info(`${depth}    ${description}`);
      // The text stays: a sentence that is a little too long is not a reason to lose it (see S08).
      const sentences = longSentences(description);
      if (sentences.length > 0) long++;
      for (const sentence of sentences) {
        output.error(`${depth}    ⚠ more than ${MAX_SENTENCE_WORDS} words in a sentence: ${sentence}`);
      }
    }
  }
  const failed = results.filter((result) => result.error !== undefined);
  const file = join(target.repoPath, FEATURE_FILE);
  const names = texts.filter((text) => text.name !== undefined).length;
  output.info(
    `antatlas-viz: ${texts.length > 0 ? `${names} new names and ${texts.length} new descriptions in ${file}` : `no new texts; ${file} is not changed`}`,
  );
  if (long > 0) {
    output.error(
      `antatlas-viz: ${long} ${long === 1 ? 'description has' : 'descriptions have'} a sentence of more than ${MAX_SENTENCE_WORDS} words. To get a new text, remove the \`description\` field of the entry and run the command again.`,
    );
  }
  if (failed.length > 0) {
    output.error(`antatlas-viz: ${failed.length} groups got no texts. Run the command again for them.`);
    return 1;
  }
  return 0;
}

function progressOf(result: GroupResult): string {
  const group = result.group.top.feature?.name ?? result.group.top.name;
  if (result.error !== undefined) return `✗ ${group}: ${result.error}`;
  const names = result.texts.filter((text) => text.name !== undefined).length;
  const omitted = result.omitted.length > 0 ? ` (too large to show: ${result.omitted.join(', ')})` : '';
  return `✓ ${group}: ${names} names, ${result.texts.length} descriptions${omitted}`;
}
