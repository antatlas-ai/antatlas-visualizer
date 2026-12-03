import { readMapFile } from '../analysed-repo/map-file.ts';
import type { Feature } from '../code-map-contract/code-map-schema.ts';
import type { FeatureChanges, FileChange } from '../code-map-contract/feature-changes-schema.ts';
import { type FeatureReview, isReviewedMap, MAP_CHANGED } from './mark-feature-reviewed.ts';

/** The reads of git that the changes need. The entry point gives them. */
export interface FileChangesReader {
  /**
   * The changed lines of the files between two commits, in the order of `files`. `undefined`: git
   * does not know one of the commits.
   */
  readChangesBetween: (
    repoPath: string,
    fromCommit: string,
    toCommit: string,
    files: readonly string[],
  ) => FileChange[] | undefined;
  /**
   * The last commit that changed each file, up to `toCommit`, with its changed lines (fix of S50).
   * `undefined`: git does not know `toCommit`.
   */
  readLastChanges: (repoPath: string, toCommit: string, files: readonly string[]) => FileChange[] | undefined;
}

/**
 * The changes of a feature, or why the server cannot give them. `isMapChanged`: the page shows
 * another map, and must load the stored map again.
 */
export type FeatureChangesResult = { changes: FeatureChanges } | { problem: string; isMapChanged: boolean };

/**
 * The changes of the code of a new or changed feature since the last view of the user (S50): the
 * button «Show the changes» of the panel. The user reads them before «Mark as viewed». The changes
 * go from `changedSince` to the commit of the map, for each file of `changedModules`. A shared file
 * gives all of its changes, also the changes for other features: the map does not know the last line
 * of a function. Without the commit of the last view, or when git does not know it, each file shows its
 * last commit (fix of S50: the user did not see the changes of the marks from before S50). The files come
 * without lines only when git does not know the commit of the map.
 */
export function readFeatureChanges(
  repoPath: string,
  { featureId, ...shownMap }: FeatureReview,
  readFileChanges: FileChangesReader,
): FeatureChangesResult {
  const map = readMapFile(repoPath);
  if (!isReviewedMap(map, shownMap)) return { problem: MAP_CHANGED, isMapChanged: true };
  const feature = map.features.find((candidate) => candidate.id === featureId);
  if (!feature) return { problem: `The stored map has no feature with the id ${featureId}.`, isMapChanged: false };
  // A review in another page removed the mark at the same commit: the page shows an old map.
  if (feature.change === undefined) return { problem: MAP_CHANGED, isMapChanged: true };
  const { changedSince } = feature;
  const changes = { featureId, commit: map.commit, ...(changedSince !== undefined && { changedSince }) };
  const changedModules = feature.changedModules ?? [];
  const files =
    changedSince === undefined
      ? undefined
      : readFileChanges.readChangesBetween(repoPath, changedSince, map.commit, changedModules);
  if (files) return { changes: { ...changes, files } };
  const problem = changedSince === undefined ? 'last-view-unknown' : 'commit-unknown';
  const lastChanges = readFileChanges.readLastChanges(repoPath, map.commit, changedModules);
  return { changes: { ...changes, files: addMarkStates(feature, lastChanges), problem } };
}

/**
 * The changed files of the feature. A file without a commit in git, or each file when git does not know
 * the commit of the map, gets the state that the marks of the map tell: new or changed.
 */
function addMarkStates(feature: Feature, lastChanges: readonly FileChange[] | undefined): FileChange[] {
  const newFiles = new Set(feature.newModules);
  return (feature.changedModules ?? []).map((file, index) => {
    const lastChange = lastChanges?.[index];
    if (lastChange?.lastChange) return lastChange;
    return { file, state: newFiles.has(file) ? 'added' : 'modified' };
  });
}
