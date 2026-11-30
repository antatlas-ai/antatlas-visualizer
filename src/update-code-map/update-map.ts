import { readFeatureFile } from '../analysed-repo/feature-file.ts';
import { readMapFile, type StoredCodeMap, writeMapFile } from '../analysed-repo/map-file.ts';
import { buildMap, type Target } from '../build-code-map/index.ts';
import type { MapUpdateStatus } from '../code-map-contract/map-update-status-schema.ts';
import { hasCurrentDescription, markStaleFeatures } from '../code-map-contract/mark-stale-features.ts';
import { checkMapUpdate } from './check-map-update.ts';
import { readChangedFilesBetween } from './read-git-state.ts';

/**
 * Gives a name and a description to each feature without a current description, and writes them
 * into the feature file. Gives false when a feature got no text. The entry point gives the namer:
 * this feature does not import it.
 */
export type FeatureNamer = (target: Target) => Promise<boolean>;

/**
 * The new stored map, or the status that tells why the update cannot start now. `namingProblem`
 * tells why a new feature has no name or description: the map is stored all the same.
 */
export type MapUpdateResult =
  | { isUpdated: true; map: StoredCodeMap; namingProblem?: string }
  | { isUpdated: false; status: MapUpdateStatus };

const NAMING_FAILED = 'Some features got no name or description. Run `antatlas-viz name`.';

/**
 * Builds the map from the working tree and stores it at the last commit of the target branch
 * (`storeMap`). When a feature has no current description, the namer gives the texts, and the map
 * is stored again with them. A failure of the namer does not remove the stored map.
 */
export async function updateMap(target: Target, branch: string, featureNamer?: FeatureNamer): Promise<MapUpdateResult> {
  const result = await storeMap(target, branch);
  if (!result.isUpdated || !featureNamer || result.map.features.every(hasCurrentDescription)) return result;
  const namingProblem = await runFeatureNamer(featureNamer, target);
  // The namer can write some texts and fail on others: the map is stored again in each case.
  const namedResult = await storeMap(target, branch);
  if (!namedResult.isUpdated) {
    const blockers = namedResult.status.blockers.join(' ');
    return { ...result, namingProblem: `The map with the new names cannot be stored: ${blockers}` };
  }
  return namingProblem === undefined ? namedResult : { ...namedResult, namingProblem };
}

/** Runs the namer. Gives the problem when a feature got no text, or `undefined`. */
async function runFeatureNamer(featureNamer: FeatureNamer, target: Target): Promise<string | undefined> {
  try {
    return (await featureNamer(target)) ? undefined : NAMING_FAILED;
  } catch (error) {
    return `${NAMING_FAILED} ${error instanceof Error ? error.message : String(error)}`;
  }
}

/**
 * Builds the map from the working tree and writes it into `.antatlas/map.json` with the last commit
 * of the target branch. It writes nothing when the status has a blocker. The check runs again after
 * the build: a commit or a change of the code during the build stops the write too. The features
 * whose code changed after their description get `isStale` (`markStaleFeatures`).
 */
async function storeMap(target: Target, branch: string): Promise<MapUpdateResult> {
  const before = checkMapUpdate(target, branch);
  if (before.blockers.length > 0 || before.branchCommit === undefined) return { isUpdated: false, status: before };
  const earlierMap = readEarlierMap(target.repoPath);
  const map = await buildMap(target, readFeatureFile(target.repoPath));
  const after = checkMapUpdate(target, branch);
  if (after.blockers.length > 0 || after.branchCommit !== before.branchCommit) {
    const blockers = [...after.blockers, 'The code changed during the build. Start the update again.'];
    return { isUpdated: false, status: { ...after, blockers } };
  }
  const changedFiles = earlierMap && readChangedFilesBetween(target.repoPath, earlierMap.commit, before.branchCommit);
  const markedMap = markStaleFeatures(map, earlierMap, changedFiles ? new Set(changedFiles) : undefined);
  const storedMap: StoredCodeMap = { ...markedMap, branch, commit: before.branchCommit };
  writeMapFile(target.repoPath, storedMap);
  return { isUpdated: true, map: storedMap };
}

/** The stored map before the update. A map that cannot be read counts as none: each description is then old. */
function readEarlierMap(repoPath: string): StoredCodeMap | undefined {
  try {
    return readMapFile(repoPath);
  } catch {
    return undefined;
  }
}
