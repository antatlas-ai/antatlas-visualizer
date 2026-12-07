// The public entrance of the feature that keeps the stored map (`.antatlas/map.json`) at the last
// commit of the target branch. Other features import it only through this file
// (`tests/architecture.test.ts` checks it).

import { join } from 'node:path';
import { MAP_FILE_PATH } from '../analysed-repo/map-file.ts';
import { isFileInRepo } from '../analysed-repo/repo-files.ts';
import type { Target } from '../build-code-map/index.ts';
import type { Feature } from '../code-map-contract/code-map-schema.ts';
import { shortenCommit } from './check-map-update.ts';
import { type MapUpdateNaming, updateMap } from './update-map.ts';

export { runFunctionCheck } from './check-map-functions.ts';
export { checkMapUpdate, checkStoredMapWithoutEntry, type WaitingSplitCounter } from './check-map-update.ts';
export {
  canGitKeepFile,
  type LastCommit,
  readCommitDate,
  readFileChangesBetween,
  readGitFolder,
  readLastCommits,
  readLastFileChanges,
  readUncommittedFiles,
  readWorkingTreeDiff,
} from './read-git-state.ts';
export {
  type FeatureNamer,
  type MapUpdateNaming,
  type MapUpdateResult,
  type NamingResult,
  updateMap,
} from './update-map.ts';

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
 * `antatlas-viz build`: builds the map and stores it at the last commit of the target branch. With
 * the namer, the new features get their names and descriptions too (`MapUpdateNaming`). Returns the
 * exit code: 1 when the map cannot be stored now. A problem of the namer is only a warning: the map
 * is stored.
 */
export async function runMapUpdate(
  target: Target,
  branch: string,
  output: CommandOutput,
  naming: MapUpdateNaming = {},
): Promise<number> {
  const result = await updateMap(target, branch, naming);
  if (result.isUpdated) {
    const { map } = result;
    if (result.namingProblem !== undefined) output.error(`antatlas-viz: ⚠ ${result.namingProblem}`);
    const staleCount = map.features.filter((feature) => feature.isStale).length;
    const staleNote = staleCount > 0 ? `, ${staleCount} old ${staleCount === 1 ? 'description' : 'descriptions'}` : '';
    output.info(
      `antatlas-viz: the map of ${map.repo} at ${branch} ${shortenCommit(map.commit)} (${map.features.length} features${formatChangeNote(map.features)}${staleNote}) → ${join(target.repoPath, MAP_FILE_PATH)}`,
    );
    // After a problem of the namer, its warning already tells the command.
    if (staleCount > 0 && result.namingProblem === undefined)
      output.info('antatlas-viz: run `antatlas-viz name` to give new descriptions.');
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

/** The number of the new and the changed features that the user did not review: `, 1 new, 2 changed`. */
function formatChangeNote(features: readonly Feature[]): string {
  const newCount = features.filter((feature) => feature.change === 'new').length;
  const changedCount = features.filter((feature) => feature.change === 'changed').length;
  return `${newCount > 0 ? `, ${newCount} new` : ''}${changedCount > 0 ? `, ${changedCount} changed` : ''}`;
}
