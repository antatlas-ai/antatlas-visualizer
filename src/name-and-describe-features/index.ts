import { join } from 'node:path';
import { readFeatureFile, updateFeatureFile } from '../analysed-repo/feature-file.ts';
import { FEATURE_FILE_PATH } from '../analysed-repo/feature-file-schema.ts';
import { readMapFile } from '../analysed-repo/map-file.ts';
import { readRepoFile } from '../analysed-repo/repo-files.ts';
import { buildMap, type Target } from '../build-code-map/index.ts';
import type { CodeMap } from '../code-map-contract/code-map-schema.ts';
import { findFeatureAnchors, markStaleFeatures } from '../code-map-contract/mark-stale-features.ts';
import { ClaudeCodeLanguageModel } from './claude-code-language-model.ts';
import { findLongSentences, MAX_SENTENCE_WORDS } from './find-long-sentences.ts';
import type { LanguageModel } from './language-model.ts';
import { addTextsToNamedFeatures, findGroupsToName, type GroupResult, nameFeatures } from './name-features.ts';

/** The output of the command: the progress and the result go to stderr and stdout. */
export interface CommandOutput {
  info: (text: string) => void;
  error: (text: string) => void;
}

/**
 * What the namer did. `describedFeatures`: the anchors (`findFeatureAnchors`) of the features that
 * got a new text. The update of the map removes their marks of old descriptions with it.
 */
export interface NamingResult {
  /** False when a feature got no text: the exit code of `name` is then 1. */
  isComplete: boolean;
  describedFeatures: ReadonlySet<string>;
}

export interface NamerOptions {
  languageModel?: LanguageModel;
  /**
   * False when the code changed after the namer read it: the namer then writes no text. The update
   * of the map gives it: the texts must be for the commit of the stored map.
   */
  isCodeUnchanged?: () => boolean;
}

/**
 * `antatlas-viz name`: gives new names to the guessed features of a repo, and a description to each
 * feature that has none or an old one. Writes them into the feature file of the repo.
 */
export async function runNamer(
  target: Target,
  output: CommandOutput,
  { languageModel = new ClaudeCodeLanguageModel(), isCodeUnchanged = () => true }: NamerOptions = {},
): Promise<NamingResult> {
  const map = copyStaleMarks(await buildMap(target, readFeatureFile(target.repoPath)), target.repoPath);
  // A file that cannot be read (for example, no permission) gives `undefined`: the request goes without it.
  const readFile = (file: string): string | undefined => readRepoFile(target.repoPath, file);
  const groupCount = findGroupsToName(map).length;
  if (groupCount === 0) {
    output.info(
      'antatlas-viz: all of the features have a name and a current description in the feature file. Nothing to do.',
    );
    return { isComplete: true, describedFeatures: new Set() };
  }
  output.error(
    `antatlas-viz: describes ${groupCount} groups of features of ${map.repo} with ${languageModel.modelName} — about a minute`,
  );
  const results = await nameFeatures(map, {
    languageModel,
    readFile,
    onGroupDone: (result) => output.error(formatGroupProgress(result)),
  });
  const texts = results.flatMap((result) => result.texts);
  if (texts.length > 0 && !isCodeUnchanged()) {
    output.error('antatlas-viz: the code changed while the model worked. The new texts are not written.');
    return { isComplete: false, describedFeatures: new Set() };
  }
  if (texts.length > 0)
    updateFeatureFile(target.repoPath, (namedFeatures) => addTextsToNamedFeatures(map.root, namedFeatures, texts));
  const anchorById = findFeatureAnchors(map);
  const describedFeatures = new Set(texts.flatMap(({ feature }) => anchorById.get(feature.id) ?? []));
  let longDescriptionCount = 0;
  for (const result of results) {
    for (const { feature, node, name, description } of result.texts) {
      const indent = node === result.group.top ? '' : '  ';
      output.info(`${indent}${name === undefined ? feature.name : `${name}  ← ${feature.name} (${node.name})`}`);
      output.info(`${indent}    ${description}`);
      // The text stays: a sentence that is a little too long is not a reason to lose it (see S08).
      const longSentences = findLongSentences(description);
      if (longSentences.length > 0) longDescriptionCount++;
      for (const sentence of longSentences) {
        output.error(`${indent}    ⚠ more than ${MAX_SENTENCE_WORDS} words in a sentence: ${sentence}`);
      }
    }
  }
  const failedResults = results.filter((result) => result.error !== undefined);
  const featureFilePath = join(target.repoPath, FEATURE_FILE_PATH);
  const nameCount = texts.filter((text) => text.name !== undefined).length;
  output.info(
    `antatlas-viz: ${texts.length > 0 ? `${nameCount} new names and ${texts.length} new descriptions in ${featureFilePath}` : `no new texts; ${featureFilePath} is not changed`}`,
  );
  if (longDescriptionCount > 0) {
    output.error(
      `antatlas-viz: ${longDescriptionCount} ${longDescriptionCount === 1 ? 'description has' : 'descriptions have'} a sentence of more than ${MAX_SENTENCE_WORDS} words. To get a new text, remove the \`description\` field of the entry and run the command again.`,
    );
  }
  if (failedResults.length > 0) {
    output.error(`antatlas-viz: ${failedResults.length} groups got no texts. Run the command again for them.`);
  }
  return { isComplete: failedResults.length === 0, describedFeatures };
}

/**
 * The map with the marks of the old descriptions of the stored map (`.antatlas/map.json`): the
 * namer gives a new description to these features. The marks of the stored map stay current until
 * the next `build`.
 */
function copyStaleMarks(map: CodeMap, repoPath: string): CodeMap {
  let storedMap: CodeMap | undefined;
  try {
    storedMap = readMapFile(repoPath);
  } catch {
    // The status of the map tells the problem of the stored map. The namer works without the marks.
  }
  return storedMap ? markStaleFeatures(map, storedMap, new Set()) : map;
}

function formatGroupProgress(result: GroupResult): string {
  const groupName = result.group.topFeature.name;
  if (result.error !== undefined) return `✗ ${groupName}: ${result.error}`;
  const nameCount = result.texts.filter((text) => text.name !== undefined).length;
  const omittedNote = result.omitted.length > 0 ? ` (too large to show: ${result.omitted.join(', ')})` : '';
  return `✓ ${groupName}: ${nameCount} names, ${result.texts.length} descriptions${omittedNote}`;
}
