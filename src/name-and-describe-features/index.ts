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
import { ClaudeCodeLanguageModel } from '../language-model/claude-code-language-model.ts';
import type { LanguageModel } from '../language-model/language-model.ts';
import { checkSubFeatures, type FeatureSplitCheck } from './check-sub-features.ts';
import type { FeatureGroup, FeatureMap } from './find-feature-groups.ts';
import { findLongSentences, MAX_SENTENCE_WORDS } from './find-long-sentences.ts';
import { moveEmptyLoadEntries } from './move-empty-load-entries.ts';
import {
  addTextsToNamedFeatures,
  findGroupsToName,
  findGroupsToSplit,
  type GroupResult,
  type NamerDependencies,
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
 * the code allows. A round starts when the earlier round gave a new feature, or when a request of
 * the earlier round failed and its group has an attempt left (S36): `claude -p` can fail for a short
 * time. Each group gets at most `MAX_GROUP_ATTEMPTS` requests in one run: a request that always
 * fails does not start the rounds without an end.
 */
export async function runNamer(
  target: Target,
  output: CommandOutput,
  { languageModel = new ClaudeCodeLanguageModel(), isCodeUnchanged = () => true }: NamerOptions = {},
): Promise<NamingResult> {
  const describedFeatures = new Set<string>();
  const buildRoundMap = async (): Promise<CodeMap> =>
    copyStaleMarks(await buildMap(target, readFeatureFile(target.repoPath)), target.repoPath, describedFeatures);
  const attemptsByGroup = new Map<string, number>();
  let failedGroups = new Set<string>();
  let earlierFeatureIds: ReadonlySet<string> | undefined;
  for (let round = 1; ; round++) {
    let map = await buildRoundMap();
    // Before the first round, without the model: a feature on a load without code moves to the main
    // call into its module (S35). Then the rounds name, describe and split it where it is now.
    if (round === 1 && moveEntriesOfEmptyLoads(map, target.repoPath, output, isCodeUnchanged)) {
      map = await buildRoundMap();
    }
    const groupKeys = [
      ...findGroupsToName(map).map((group) => findGroupKey('name', group)),
      ...findGroupsToSplit(map).map((group) => findGroupKey('split', group)),
    ];
    if (groupKeys.length === 0) {
      if (round === 1)
        output.info(
          'antatlas-viz: all of the features have a name and a current description in the feature file. Nothing to do.',
        );
      return { isComplete: true, describedFeatures };
    }
    const askedGroups = new Set(groupKeys.filter((key) => (attemptsByGroup.get(key) ?? 0) < MAX_GROUP_ATTEMPTS));
    const hasNewFeature =
      earlierFeatureIds === undefined || map.features.some((feature) => !earlierFeatureIds?.has(feature.id));
    const hasGroupToAskAgain = [...askedGroups].some((key) => failedGroups.has(key));
    if (askedGroups.size === 0 || (!hasNewFeature && !hasGroupToAskAgain)) {
      const cause =
        askedGroups.size === 0
          ? `each of them got ${MAX_GROUP_ATTEMPTS} requests`
          : 'the last round gave no new feature';
      output.error(
        `antatlas-viz: ${groupKeys.length} groups still need texts or sub-features, but ${cause}. Run the command again.`,
      );
      return { isComplete: false, describedFeatures };
    }
    earlierFeatureIds = new Set(map.features.map((feature) => feature.id));
    for (const key of askedGroups) attemptsByGroup.set(key, (attemptsByGroup.get(key) ?? 0) + 1);
    const roundNote = round === 1 ? '' : `round ${round}: `;
    output.error(
      `antatlas-viz: ${roundNote}describes ${askedGroups.size} groups of features of ${map.repo} with ${languageModel.modelName} — about a minute`,
    );
    const results = await nameFeaturesOfRound(map, target, output, {
      languageModel,
      isCodeUnchanged,
      describedFeatures,
      canAskGroup: (request, group) => askedGroups.has(findGroupKey(request, group)),
    });
    if (!results) return { isComplete: false, describedFeatures };
    failedGroups = new Set(
      results.filter((result) => result.error !== undefined).map(({ request, group }) => findGroupKey(request, group)),
    );
    // Only a group with an attempt left goes again (qa of S36).
    const retryCount = [...failedGroups].filter((key) => (attemptsByGroup.get(key) ?? 0) < MAX_GROUP_ATTEMPTS).length;
    if (retryCount > 0) {
      output.error(
        `antatlas-viz: the next round asks ${retryCount} of them again: at most ${MAX_GROUP_ATTEMPTS} requests of a group in one run.`,
      );
    }
  }
}

/** The most requests of one group in one run of the namer (S36): a short failure gets 2 more attempts. */
const MAX_GROUP_ATTEMPTS = 3;

/**
 * The key of the request of a group in one run: the kind of the request and the node of its top
 * feature. The ids of the nodes stay from one round to the next: the code does not change in a run.
 */
function findGroupKey(request: GroupResult['request'], group: FeatureGroup): string {
  return `${request}\n${group.topFeature.id}`;
}

/**
 * Moves the entry of each feature on a load without code to the main call into its module (S35), and
 * tells each move. True when an entry moved: the map is then old. As the texts of the namer, the
 * moves are not written when the code changed after the commit of the map (qa of S36).
 */
function moveEntriesOfEmptyLoads(
  map: CodeMap,
  repoPath: string,
  output: CommandOutput,
  isCodeUnchanged: () => boolean,
): boolean {
  const emptyLoadFeatures = findEmptyLoadFeatures(map).filter(({ mainCall }) => mainCall !== undefined);
  if (emptyLoadFeatures.length === 0) return false;
  const { movedEntries } = moveEmptyLoadEntries(map.root, readFeatureFile(repoPath), emptyLoadFeatures);
  if (movedEntries.length === 0) return false;
  if (!isCodeUnchanged()) {
    output.error('antatlas-viz: the code changed during the build of the map. The entries do not move.');
    return false;
  }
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
 * One round of the namer: the requests of the groups of the map that `canAskGroup` lets in, then one
 * write of the feature file. Adds the anchors of the described features to `describedFeatures`.
 * Gives the result of each request, or `undefined` when the code changed while the model worked:
 * then the round writes no text.
 */
async function nameFeaturesOfRound(
  map: CodeMap,
  target: Target,
  output: CommandOutput,
  round: {
    languageModel: LanguageModel;
    isCodeUnchanged: () => boolean;
    describedFeatures: Set<string>;
    canAskGroup: NamerDependencies['canAskGroup'];
  },
): Promise<GroupResult[] | undefined> {
  // A file that cannot be read (for example, no permission) gives `undefined`: the request goes without it.
  const readFile = (file: string): string | undefined => readRepoFile(target.repoPath, file);
  const results = await nameFeatures(map, {
    languageModel: round.languageModel,
    readFile,
    onGroupDone: (result) => output.error(formatGroupProgress(result)),
    canAskGroup: round.canAskGroup,
  });
  const texts = results.flatMap((result) => result.texts);
  if (texts.length > 0 && !round.isCodeUnchanged()) {
    output.error('antatlas-viz: the code changed while the model worked. The new texts are not written.');
    return undefined;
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
  if (failedResults.length > 0) output.error(`antatlas-viz: ${failedResults.length} groups got no texts.`);
  return results;
}

/**
 * The number of the features of a map that the namer splits (S36): the status of the stored map
 * tells it, and the page shows that they wait for a split.
 */
export function countWaitingSplits(map: FeatureMap): number {
  return findGroupsToSplit(map).length;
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
