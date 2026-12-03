import { readMapFile } from '../analysed-repo/map-file.ts';
import type { Feature } from '../code-map-contract/code-map-schema.ts';
import type { FeatureChanges, FileChange } from '../code-map-contract/feature-changes-schema.ts';
import { type FeatureReview, isReviewedMap, MAP_CHANGED } from './mark-feature-reviewed.ts';

/**
 * Reads the changed lines of the files between two commits, in the order of `files`. `undefined`:
 * git does not know one of the commits. The entry point gives the reader of git.
 */
export type FileChangesReader = (
  repoPath: string,
  fromCommit: string,
  toCommit: string,
  files: readonly string[],
) => FileChange[] | undefined;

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
 * of a function. Without the commit of the last view, the files come without lines.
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
  if (changedSince === undefined) {
    return { changes: { ...changes, files: listFilesWithoutLines(feature), problem: 'last-view-unknown' } };
  }
  const files = readFileChanges(repoPath, changedSince, map.commit, feature.changedModules ?? []);
  if (!files) return { changes: { ...changes, files: listFilesWithoutLines(feature), problem: 'commit-unknown' } };
  return { changes: { ...changes, files } };
}

/** The changed files of the feature with the state that the marks of the map tell: new or changed. */
function listFilesWithoutLines(feature: Feature): FileChange[] {
  const newFiles = new Set(feature.newModules);
  return (feature.changedModules ?? []).map((file) => ({ file, state: newFiles.has(file) ? 'added' : 'modified' }));
}
