import { readMapFile, writeMapFile } from '../analysed-repo/map-file.ts';
import { type Feature, isSameFileList, listMapEntries } from '../code-map-contract/code-map-schema.ts';
import { findFeaturesBelow } from '../code-map-contract/find-feature-branch.ts';

/** The result of a review: `problem` tells why the mark stays. */
export type FeatureReviewResult = { isReviewed: true } | { isReviewed: false; problem: string };

const MAP_CHANGED = 'The stored map changed after the page loaded it. Reload the page.';

/** The feature that the user reviewed, in the map that the page shows: its commit and its entry files. */
export interface FeatureReview {
  commit: string;
  entries: readonly string[];
  featureId: string;
}

/**
 * Removes the mark `change` and its `changedModules` and `newModules` of one feature and of each
 * feature below it from the stored map: the user reviewed the full branch of the feature (qa of S25).
 * The map stays at the same commit and the tool does not build it again. The
 * file keeps the time of the build: a review is not a build. The ids of the nodes come from the code and the entry files: a map
 * at another commit or for other entry files can have another feature with this id.
 */
export function markFeatureReviewed(
  repoPath: string,
  { commit, entries, featureId }: FeatureReview,
): FeatureReviewResult {
  const map = readMapFile(repoPath);
  if (!map || map.commit !== commit || !isSameFileList(listMapEntries(map), entries)) {
    return { isReviewed: false, problem: MAP_CHANGED };
  }
  const feature = map.features.find((candidate) => candidate.id === featureId);
  if (!feature) return { isReviewed: false, problem: `The stored map has no feature with the id ${featureId}.` };
  const reviewedIds = new Set([featureId, ...findFeaturesBelow(map.features, featureId)]);
  if (!map.features.some((candidate) => reviewedIds.has(candidate.id) && candidate.change !== undefined)) {
    return { isReviewed: true };
  }
  const features = map.features.map((candidate) =>
    reviewedIds.has(candidate.id) ? removeChangeMark(candidate) : candidate,
  );
  writeMapFile(repoPath, { ...map, features }, { shouldKeepModifiedTime: true });
  return { isReviewed: true };
}

/** The feature without its mark `change` and its lists of files. */
function removeChangeMark(feature: Feature): Feature {
  const { change: _change, changedModules: _changedModules, newModules: _newModules, ...reviewedFeature } = feature;
  return reviewedFeature;
}
