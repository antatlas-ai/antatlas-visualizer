// The public entrance of the feature that keeps the stored map (`.antatlas/map.json`) at the last
// commit of the target branch. Other features import it only through this file
// (`tests/architecture.test.ts` checks it).

import { join } from 'node:path';
import { MAP_FILE_PATH } from '../analysed-repo/map-file.ts';
import { isFileInRepo } from '../analysed-repo/repo-files.ts';
import type { Target } from '../build-code-map/index.ts';
import { shortenCommit } from './check-map-update.ts';
import { updateMap } from './update-map.ts';

export { checkMapUpdate } from './check-map-update.ts';
export { type MapUpdateResult, updateMap } from './update-map.ts';

/** True when the repo has a stored map: the server can show it without the entry file of the working tree. */
export function hasStoredMap(repoPath: string): boolean {
  return isFileInRepo(repoPath, MAP_FILE_PATH);
}

/** The output of the command: the result goes to stdout, the problems go to stderr. */
export interface CommandOutput {
  info: (text: string) => void;
  error: (text: string) => void;
}

/**
 * `antatlas-viz build`: builds the map and stores it at the last commit of the target branch.
 * Returns the exit code: 1 when the map cannot be stored now.
 */
export async function runMapUpdate(target: Target, branch: string, output: CommandOutput): Promise<number> {
  const result = await updateMap(target, branch);
  if (result.isUpdated) {
    const { map } = result;
    const staleCount = map.features.filter((feature) => feature.isStale).length;
    const staleNote = staleCount > 0 ? `, ${staleCount} old ${staleCount === 1 ? 'description' : 'descriptions'}` : '';
    output.info(
      `antatlas-viz: the map of ${map.repo} at ${branch} ${shortenCommit(map.commit)} (${map.features.length} features${staleNote}) → ${join(target.repoPath, MAP_FILE_PATH)}`,
    );
    if (staleCount > 0) output.info('antatlas-viz: run `antatlas-viz name` to give new descriptions.');
    return 0;
  }
  const { reasons, blockers } = result.status;
  if (reasons.length > 0) {
    output.error('antatlas-viz: the map needs an update:');
    for (const reason of reasons) output.error(`  - ${reason}`);
  }
  output.error('antatlas-viz: the map cannot be stored now:');
  for (const blocker of blockers) output.error(`  ✗ ${blocker}`);
  return 1;
}
