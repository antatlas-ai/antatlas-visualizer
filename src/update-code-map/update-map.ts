import { readFeatureFile } from '../analysed-repo/feature-file.ts';
import { readMapFile, type StoredCodeMap, writeMapFile } from '../analysed-repo/map-file.ts';
import { buildMap, type Target } from '../build-code-map/index.ts';
import type { CodeMap } from '../code-map-contract/code-map-schema.ts';
import { findEmptyLoadFeatures } from '../code-map-contract/find-empty-load-features.ts';
import { findFeaturesToSplit } from '../code-map-contract/find-features-to-split.ts';
import type { MapUpdateStatus } from '../code-map-contract/map-update-status-schema.ts';
import { hasCurrentDescription, markStaleFeatures } from '../code-map-contract/mark-stale-features.ts';
import { checkMapUpdate } from './check-map-update.ts';
import { type ChangedCode, findChangedFunctions } from './find-changed-functions.ts';
import { markChangedFeatures } from './mark-changed-features.ts';
import { readChangedFilesBetween, readChangedLinesBetween } from './read-git-state.ts';

/**
 * What the namer did. `describedFeatures`: the anchors (`findFeatureAnchors`) of the features that
 * got a new text. The namer of the entry point (`runNamer`) gives it.
 */
export interface NamingResult {
  /** False when a feature got no text. */
  isComplete: boolean;
  describedFeatures: ReadonlySet<string>;
}

/**
 * Gives a name and a description to each feature without a current description, and writes them
 * into the feature file. It writes no text when `isCodeUnchanged` gives false: the texts are then
 * for other code. The entry point gives the namer: this feature does not import it.
 */
export type FeatureNamer = (target: Target, isCodeUnchanged: () => boolean) => Promise<NamingResult>;

/**
 * The names of the update. `featureNamer` runs after the write of the map. `describedFeatures`: the
 * anchors of the features that a namer described before the update (the `name` command).
 */
export interface MapUpdateNaming {
  featureNamer?: FeatureNamer | undefined;
  describedFeatures?: ReadonlySet<string> | undefined;
}

/**
 * The new stored map, or the status that tells why the update cannot start now. `namingProblem`
 * tells why a new feature has no name or description: the map is stored all the same.
 */
export type MapUpdateResult =
  | { isUpdated: true; map: StoredCodeMap; namingProblem?: string }
  | { isUpdated: false; status: MapUpdateStatus };

const NAMING_FAILED = 'Some features got no name or description. Run `antatlas-viz name`.';
const NAMED_MAP_NOT_STORED = 'The map with the new names cannot be stored:';

/**
 * Builds the map from the working tree and stores it at the last commit of the target branch
 * (`storeMap`). When a feature has no current description, or a feature has much code outside its
 * smaller features (`findFeaturesToSplit`, S32, S34), the namer gives the texts, and the map is
 * stored again with them, at the same commit. A failure of the namer or of the second write does
 * not remove the stored map.
 */
export async function updateMap(
  target: Target,
  branch: string,
  naming: MapUpdateNaming = {},
): Promise<MapUpdateResult> {
  const { featureNamer } = naming;
  const result = await storeMap(target, branch, { describedFeatures: naming.describedFeatures });
  if (!result.isUpdated || !featureNamer || !hasNamerWork(result.map)) return result;
  const { commit } = result.map;
  const isCodeUnchanged = (): boolean => isCodeAtCommit(target, branch, commit);
  const namerRun = await runFeatureNamer(featureNamer, target, isCodeUnchanged);
  // The namer can write some texts and fail on others: the map is stored again in each case.
  let namedResult: MapUpdateResult;
  try {
    namedResult = await storeMap(target, branch, {
      expectedCommit: commit,
      describedFeatures: namerRun.describedFeatures,
    });
  } catch (error) {
    return { ...result, namingProblem: `${NAMED_MAP_NOT_STORED} ${(error as Error).message}` };
  }
  if (!namedResult.isUpdated) {
    const blockers = namedResult.status.blockers.join(' ');
    return { ...result, namingProblem: `${NAMED_MAP_NOT_STORED} ${blockers}` };
  }
  return namerRun.problem === undefined ? namedResult : { ...namedResult, namingProblem: namerRun.problem };
}

/**
 * True when a feature has no current description, when a large feature needs its sub-features, or
 * when a feature on a load without code can move to the main call into its module (S35). The namer
 * also checks that the model can choose 2 sub-features: for a feature where it cannot, the namer
 * builds the map again and sends no request.
 */
function hasNamerWork(map: CodeMap): boolean {
  return (
    !map.features.every(hasCurrentDescription) ||
    findFeaturesToSplit(map).length > 0 ||
    findEmptyLoadFeatures(map).some(({ mainCall }) => mainCall !== undefined)
  );
}

/**
 * Runs the namer. Gives the anchors of the described features, and the problem when a feature got
 * no text.
 */
async function runFeatureNamer(
  featureNamer: FeatureNamer,
  target: Target,
  isCodeUnchanged: () => boolean,
): Promise<{ describedFeatures: ReadonlySet<string>; problem?: string }> {
  try {
    const { isComplete, describedFeatures } = await featureNamer(target, isCodeUnchanged);
    return isComplete ? { describedFeatures } : { describedFeatures, problem: NAMING_FAILED };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { describedFeatures: new Set(), problem: `${NAMING_FAILED} ${message}` };
  }
}

/** True when HEAD and the code files are at this commit of the target branch, with no uncommitted changes. */
function isCodeAtCommit(target: Target, branch: string, commit: string): boolean {
  const status = checkMapUpdate(target, branch);
  return status.blockers.length === 0 && status.branchCommit === commit;
}

/**
 * Builds the map from the working tree and writes it into `.antatlas/map.json` with the last commit
 * of the target branch. It writes nothing when the status has a blocker, or when the branch is not
 * at `expectedCommit`: the namer described the code of that commit. The check runs again after the
 * build: a commit or a change of the code during the build stops the write too. The features whose
 * code changed after their description get `isStale` (`markStaleFeatures`). The new and the changed
 * features get `change` until the user reviews them (`markChangedFeatures`).
 */
async function storeMap(
  target: Target,
  branch: string,
  options: { expectedCommit?: string; describedFeatures?: ReadonlySet<string> | undefined },
): Promise<MapUpdateResult> {
  const before = checkMapUpdate(target, branch);
  if (before.blockers.length > 0 || before.branchCommit === undefined) return { isUpdated: false, status: before };
  if (options.expectedCommit !== undefined && before.branchCommit !== options.expectedCommit) {
    const blockers = ['The code changed while the namer worked. Start the update again.'];
    return { isUpdated: false, status: { ...before, blockers } };
  }
  const map = await buildMap(target, readFeatureFile(target.repoPath));
  const after = checkMapUpdate(target, branch);
  if (after.blockers.length > 0 || after.branchCommit !== before.branchCommit) {
    const blockers = [...after.blockers, 'The code changed during the build. Start the update again.'];
    return { isUpdated: false, status: { ...after, blockers } };
  }
  // The earlier map is read after the build: a review during the build stays. From here to the
  // write, the code is synchronous: no request of the server can change the map file between them.
  const earlierMap = readEarlierMap(target.repoPath);
  const diff = earlierMap && readChangedFilesBetween(target.repoPath, earlierMap.commit, before.branchCommit);
  const changedFileSet = diff ? new Set(diff.changedFiles) : undefined;
  // The changed functions since each base commit (S52): most marks share one or two base commits.
  const changedCodeByCommit = new Map<string, ChangedCode | undefined>();
  const commit = before.branchCommit;
  const readChangedCode = (sinceCommit: string): ChangedCode | undefined => {
    if (!changedCodeByCommit.has(sinceCommit)) {
      changedCodeByCommit.set(sinceCommit, readChangedCodeSince(target.repoPath, map, sinceCommit, commit));
    }
    return changedCodeByCommit.get(sinceCommit);
  };
  const markedMap = markChangedFeatures(
    markStaleFeatures(map, earlierMap, changedFileSet, options.describedFeatures),
    earlierMap,
    changedFileSet,
    new Set(diff?.addedFiles),
    readChangedCode,
  );
  const storedMap: StoredCodeMap = { ...markedMap, branch, commit: before.branchCommit };
  writeMapFile(target.repoPath, storedMap);
  return { isUpdated: true, map: storedMap };
}

/**
 * The changed functions of the map from `sinceCommit` to `commit` (S52). `undefined` when git does not know a
 * commit: the marks then keep the rule by file.
 */
function readChangedCodeSince(
  repoPath: string,
  map: CodeMap,
  sinceCommit: string,
  commit: string,
): ChangedCode | undefined {
  const files = readChangedFilesBetween(repoPath, sinceCommit, commit);
  const lines = files && readChangedLinesBetween(repoPath, sinceCommit, commit, files.changedFiles);
  return files && lines && findChangedFunctions(map, lines, new Set(files.addedFiles));
}

/** The stored map before the update. A map that cannot be read counts as none: each description is then old. */
function readEarlierMap(repoPath: string): StoredCodeMap | undefined {
  try {
    return readMapFile(repoPath);
  } catch {
    return undefined;
  }
}
