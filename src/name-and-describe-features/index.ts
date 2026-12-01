import { join } from 'node:path';
import { readFeatureFile, updateFeatureFile } from '../analysed-repo/feature-file.ts';
import { FEATURE_FILE_PATH } from '../analysed-repo/feature-file-schema.ts';
import { readMapFile } from '../analysed-repo/map-file.ts';
import { readRepoFile } from '../analysed-repo/repo-files.ts';
import { buildMap, type Target } from '../build-code-map/index.ts';
import type { CodeMap } from '../code-map-contract/code-map-schema.ts';
import { findEmptyLoadFeatures } from '../code-map-contract/find-empty-load-features.ts';
import type { MapUpdateStatus } from '../code-map-contract/map-update-status-schema.ts';
import { findNodeAnchors, markStaleFeatures } from '../code-map-contract/mark-stale-features.ts';
import { checkSubFeatures, type FeatureSplitCheck } from './check-sub-features.ts';
import { ClaudeCodeLanguageModel } from './claude-code-language-model.ts';
import { findLongSentences, MAX_SENTENCE_WORDS } from './find-long-sentences.ts';
import type { LanguageModel } from './language-model.ts';
import { moveEmptyLoadEntries } from './move-empty-load-entries.ts';
import {
  addTextsToNamedFeatures,
  findGroupsToName,
  findGroupsToSplit,
  type GroupResult,
  nameFeatures,
} from './name-features.ts';

/** The output of the command: the progress and the result go to stderr and stdout. */
export interface CommandOutput {
  info: (text: string) => void;
  error: (text: string) => void;
}

/**
 * What the namer did. `describedFeatures`: the anchors (`findFeatureAnchors`) of the features that
 * got a new text, also of the new sub-features. The update of the map removes their marks of old
 * descriptions with it: a new text is for the code of now, also without an earlier map.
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
 * feature that has none or an old one. A large feature gets its sub-features (S32). Writes them into
 * the feature file of the repo.
 *
 * The namer works in rounds (S34): after each write, it builds the map again, and a large new
 * sub-feature gets its sub-features in the next round. Thus one run splits the features as deep as
 * the code allows. A round starts only when the earlier round gave a new feature: a request that
 * fails again does not start the rounds without an end.
 */
export async function runNamer(
  target: Target,
  output: CommandOutput,
  { languageModel = new ClaudeCodeLanguageModel(), isCodeUnchanged = () => true }: NamerOptions = {},
): Promise<NamingResult> {
  const describedFeatures = new Set<string>();
  const buildRoundMap = async (): Promise<CodeMap> =>
    copyStaleMarks(await buildMap(target, readFeatureFile(target.repoPath)), target.repoPath, describedFeatures);
  let earlierFeatureIds: ReadonlySet<string> | undefined;
  for (let round = 1; ; round++) {
    let map = await buildRoundMap();
    // Before the first round, without the model: a feature on a load without code moves to the main
    // call into its module (S35). Then the rounds name, describe and split it where it is now.
    if (round === 1 && moveEntriesOfEmptyLoads(map, target.repoPath, output)) map = await buildRoundMap();
    const groupCount = findGroupsToName(map).length + findGroupsToSplit(map).length;
    if (groupCount === 0) {
      if (round === 1)
        output.info(
          'antatlas-viz: all of the features have a name and a current description in the feature file. Nothing to do.',
        );
      return { isComplete: true, describedFeatures };
    }
    if (earlierFeatureIds !== undefined && map.features.every((feature) => earlierFeatureIds?.has(feature.id))) {
      output.error(
        `antatlas-viz: ${groupCount} groups still need texts or sub-features, but the last round gave no new feature. Run the command again.`,
      );
      return { isComplete: false, describedFeatures };
    }
    earlierFeatureIds = new Set(map.features.map((feature) => feature.id));
    const roundNote = round === 1 ? '' : `round ${round}: `;
    output.error(
      `antatlas-viz: ${roundNote}describes ${groupCount} groups of features of ${map.repo} with ${languageModel.modelName} — about a minute`,
    );
    const isWritten = await nameFeaturesOfRound(map, target, output, {
      languageModel,
      isCodeUnchanged,
      describedFeatures,
    });
    if (!isWritten) return { isComplete: false, describedFeatures };
  }
}

/**
 * Moves the entry of each feature on a load without code to the main call into its module (S35), and
 * tells each move. True when an entry moved: the map is then old.
 */
function moveEntriesOfEmptyLoads(map: CodeMap, repoPath: string, output: CommandOutput): boolean {
  const emptyLoadFeatures = findEmptyLoadFeatures(map).filter(({ mainCall }) => mainCall !== undefined);
  if (emptyLoadFeatures.length === 0) return false;
  const { movedEntries } = moveEmptyLoadEntries(map.root, readFeatureFile(repoPath), emptyLoadFeatures);
  if (movedEntries.length === 0) return false;
  updateFeatureFile(
    repoPath,
    (namedFeatures) => moveEmptyLoadEntries(map.root, namedFeatures, emptyLoadFeatures).namedFeatures,
  );
  for (const { name, file, mainCall } of movedEntries) {
    output.info(
      `antatlas-viz: the feature «${name}» moves from the load of ${file} to ${mainCall.name}: the load has no code of its own.`,
    );
  }
  return true;
}

/**
 * One round of the namer: the requests of the groups of the map, then one write of the feature file.
 * Adds the anchors of the described features to `describedFeatures`. False when the code changed
 * while the model worked: then the round writes no text.
 */
async function nameFeaturesOfRound(
  map: CodeMap,
  target: Target,
  output: CommandOutput,
  round: { languageModel: LanguageModel; isCodeUnchanged: () => boolean; describedFeatures: Set<string> },
): Promise<boolean> {
  // A file that cannot be read (for example, no permission) gives `undefined`: the request goes without it.
  const readFile = (file: string): string | undefined => readRepoFile(target.repoPath, file);
  const results = await nameFeatures(map, {
    languageModel: round.languageModel,
    readFile,
    onGroupDone: (result) => output.error(formatGroupProgress(result)),
  });
  const texts = results.flatMap((result) => result.texts);
  if (texts.length > 0 && !round.isCodeUnchanged()) {
    output.error('antatlas-viz: the code changed while the model worked. The new texts are not written.');
    return false;
  }
  if (texts.length > 0)
    updateFeatureFile(target.repoPath, (namedFeatures) => addTextsToNamedFeatures(map.root, namedFeatures, texts));
  // The id of a feature is the id of its node: one anchor function serves the features and the new sub-features.
  const anchorByNodeId = findNodeAnchors(map.root, new Set(texts.map(({ node }) => node.id)));
  for (const { node } of texts) {
    const anchor = anchorByNodeId.get(node.id);
    if (anchor !== undefined) round.describedFeatures.add(anchor);
  }
  let longDescriptionCount = 0;
  for (const result of results) {
    for (const text of result.texts) {
      const { node, description } = text;
      const indent = node === result.group.top ? '' : '  ';
      // The new name and the old one, or the name that stays.
      const title =
        text.feature === undefined
          ? `${text.name}  ← a new sub-feature (${node.name})`
          : text.name === undefined
            ? text.feature.name
            : `${text.name}  ← ${text.feature.name} (${node.name})`;
      output.info(`${indent}${title}`);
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
  const subFeatureCount = texts.filter((text) => text.feature === undefined).length;
  const subFeatureNote = subFeatureCount > 0 ? ` (${subFeatureCount} new sub-features)` : '';
  output.info(
    `antatlas-viz: ${texts.length > 0 ? `${nameCount} new names${subFeatureNote} and ${texts.length} new descriptions in ${featureFilePath}` : `no new texts; ${featureFilePath} is not changed`}`,
  );
  if (longDescriptionCount > 0) {
    output.error(
      `antatlas-viz: ${longDescriptionCount} ${longDescriptionCount === 1 ? 'description has' : 'descriptions have'} a sentence of more than ${MAX_SENTENCE_WORDS} words. To get a new text, remove the \`description\` field of the entry and run the command again.`,
    );
  }
  if (failedResults.length > 0) {
    output.error(`antatlas-viz: ${failedResults.length} groups got no texts. Run the command again for them.`);
  }
  return true;
}

/**
 * `antatlas-viz check`: the check of the sub-features of the stored map (S34), without the model.
 * Shows the branch and the commit of the map, a warning when the map is not current (the `reasons`
 * of its status), and the tree of the features: the level, the functions of each feature, and the
 * features that the namer splits. Returns the exit code: 0 when no feature needs a split, 1 when a
 * feature needs one, 2 when the repo has no stored map.
 */
export function runSubFeatureCheck(
  repoPath: string,
  mapStatus: Pick<MapUpdateStatus, 'reasons'>,
  output: CommandOutput,
): number {
  const map = readMapFile(repoPath);
  if (!map) {
    output.error('antatlas-viz: the repo has no stored map. Run `antatlas-viz build` first.');
    return 2;
  }
  const checks = checkSubFeatures(map);
  const levelCount = Math.max(0, ...checks.map((check) => check.level));
  output.info(
    `antatlas-viz: the stored map of ${map.repo} at ${map.branch} ${map.commit.slice(0, 7)}: ${checks.length} features, ${levelCount} ${levelCount === 1 ? 'level' : 'levels'}`,
  );
  if (mapStatus.reasons.length > 0) {
    output.error(
      `antatlas-viz: ⚠ the stored map is not current: ${mapStatus.reasons.join(' ')} Run \`antatlas-viz build\`.`,
    );
  }
  for (const check of checks) output.info(formatSplitCheck(check));
  const splitCount = checks.filter((check) => check.split === 'needed').length;
  if (splitCount === 0) {
    output.info('antatlas-viz: no feature needs a split.');
    return 0;
  }
  output.info(
    `antatlas-viz: ${splitCount} ${splitCount === 1 ? 'feature needs' : 'features need'} a split. \`antatlas-viz build\` or \`antatlas-viz name\` splits them.`,
  );
  return 1;
}

function formatSplitCheck({ feature, level, ownFunctionCount, split, emptyLoad }: FeatureSplitCheck): string {
  const functionText = `${ownFunctionCount} ${ownFunctionCount === 1 ? 'function' : 'functions'}`;
  const splitNote =
    split === 'needed'
      ? '  ← needs a split'
      : split === 'no-separate-nodes'
        ? '  (large, but no 2 separate nodes for sub-features)'
        : '';
  const emptyLoadNote =
    emptyLoad === undefined
      ? ''
      : emptyLoad.mainCallName === undefined
        ? '  (no code of its own)'
        : `  (no code of its own: the namer moves it to ${emptyLoad.mainCallName})`;
  return `${'  '.repeat(level - 1)}[${level}] ${feature.name} — ${functionText}${splitNote}${emptyLoadNote}`;
}

/**
 * The map with the marks of the old descriptions of the stored map (`.antatlas/map.json`): the
 * namer gives a new description to these features. The marks of the stored map stay current until
 * the next `build`. A feature that an earlier round of this run described (`describedFeatures`) has
 * no mark, also when the model gave the old text again (qa of S34).
 */
function copyStaleMarks(map: CodeMap, repoPath: string, describedFeatures: ReadonlySet<string>): CodeMap {
  let storedMap: CodeMap | undefined;
  try {
    storedMap = readMapFile(repoPath);
  } catch {
    // The status of the map tells the problem of the stored map. The namer works without the marks.
  }
  return storedMap ? markStaleFeatures(map, storedMap, new Set(), describedFeatures) : map;
}

function formatGroupProgress(result: GroupResult): string {
  const groupName = result.group.topFeature.name;
  const requestNote = result.request === 'split' ? ' (split)' : '';
  if (result.error !== undefined) return `✗ ${groupName}${requestNote}: ${result.error}`;
  const omittedNote = result.omitted.length > 0 ? ` (too large to show: ${result.omitted.join(', ')})` : '';
  if (result.request === 'split') return `✓ ${groupName}: ${result.texts.length} new sub-features${omittedNote}`;
  const nameCount = result.texts.filter((text) => text.name !== undefined).length;
  return `✓ ${groupName}: ${nameCount} names, ${result.texts.length} descriptions${omittedNote}`;
}
