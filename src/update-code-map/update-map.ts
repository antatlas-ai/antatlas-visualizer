import { readFeatureFile } from '../analysed-repo/feature-file.ts';
import { readMapFile, type StoredCodeMap, writeMapFile } from '../analysed-repo/map-file.ts';
import { buildMap, type Target } from '../build-code-map/index.ts';
import type { MapUpdateStatus } from '../code-map-contract/map-update-status-schema.ts';
import { markStaleFeatures } from '../code-map-contract/mark-stale-features.ts';
import { checkMapUpdate } from './check-map-update.ts';
import { readChangedFilesBetween } from './read-git-state.ts';

/** The new stored map, or the status that tells why the update cannot start now. */
export type MapUpdateResult = { isUpdated: true; map: StoredCodeMap } | { isUpdated: false; status: MapUpdateStatus };

/**
 * Builds the map from the working tree and writes it into `.antatlas/map.json` with the last commit
 * of the target branch. It writes nothing when the status has a blocker. The check runs again after
 * the build: a commit or a change of the code during the build stops the write too. The features
 * whose code changed after their description get `isStale` (`markStaleFeatures`).
 */
export async function updateMap(target: Target, branch: string): Promise<MapUpdateResult> {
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
