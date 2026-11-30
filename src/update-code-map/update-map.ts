import { readFeatureFile } from '../analysed-repo/feature-file.ts';
import { type StoredCodeMap, writeMapFile } from '../analysed-repo/map-file.ts';
import { buildMap, type Target } from '../build-code-map/index.ts';
import type { MapUpdateStatus } from '../code-map-contract/map-update-status-schema.ts';
import { checkMapUpdate } from './check-map-update.ts';

/** The new stored map, or the status that tells why the update cannot start now. */
export type MapUpdateResult = { isUpdated: true; map: StoredCodeMap } | { isUpdated: false; status: MapUpdateStatus };

/**
 * Builds the map from the working tree and writes it into `.antatlas/map.json` with the last commit
 * of the target branch. It writes nothing when the status has a blocker. The check runs again after
 * the build: a commit or a change of the code during the build stops the write too.
 */
export async function updateMap(target: Target, branch: string): Promise<MapUpdateResult> {
  const before = checkMapUpdate(target, branch);
  if (before.blockers.length > 0 || before.branchCommit === undefined) return { isUpdated: false, status: before };
  const map = await buildMap(target, readFeatureFile(target.repoPath));
  const after = checkMapUpdate(target, branch);
  if (after.blockers.length > 0 || after.branchCommit !== before.branchCommit) {
    const blockers = [...after.blockers, 'The code changed during the build. Start the update again.'];
    return { isUpdated: false, status: { ...after, blockers } };
  }
  const storedMap: StoredCodeMap = { ...map, branch, commit: before.branchCommit };
  writeMapFile(target.repoPath, storedMap);
  return { isUpdated: true, map: storedMap };
}
