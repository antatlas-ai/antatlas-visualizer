import { readMapFile, type StoredCodeMap, writeMapFile } from '../analysed-repo/map-file.ts';
import { type Feature, isSameFileList, listMapEntries } from '../code-map-contract/code-map-schema.ts';
import { findFeaturesBelow } from '../code-map-contract/find-feature-branch.ts';

/** The result of a review: `problem` tells why the mark stays. */
export type FeatureReviewResult = { isReviewed: true } | { isReviewed: false; problem: string };

export const MAP_CHANGED = 'The stored map changed after the page loaded it. Reload the page.';

/** The map that the page shows: its commit and its entry files. The ids of the nodes come from them. */
export interface ReviewedMap {
  commit: string;
  entries: readonly string[];
}

/** The feature that the user reviewed, in the map that the page shows. */
export interface FeatureReview extends ReviewedMap {
  featureId: string;
}

/** The features that the page shows with a mark: the user reviewed all of them (S33). */
export interface AllFeaturesReview extends ReviewedMap {
  featureIds: readonly string[];
}

/**
 * Removes the mark `change` and its `changedModules`, `newModules` and `changedSince` of one feature and of each
 * feature below it from the stored map: the user reviewed the full branch of the feature (qa of S25).
 * The map stays at the same commit and the tool does not build it again. The
 * file keeps the time of the build: a review is not a build. The ids of the nodes come from the code and the entry files: a map
 * at another commit or for other entry files can have another feature with this id.
 */
export function markFeatureReviewed(
  repoPath: string,
  { featureId, ...reviewedMap }: FeatureReview,
): FeatureReviewResult {
  const map = readMapFile(repoPath);
  if (!isReviewedMap(map, reviewedMap)) return { isReviewed: false, problem: MAP_CHANGED };
  const feature = map.features.find((candidate) => candidate.id === featureId);
  if (!feature) return { isReviewed: false, problem: `The stored map has no feature with the id ${featureId}.` };
  const reviewedIds = new Set([featureId, ...findFeaturesBelow(map.features, featureId)]);
  return storeReview(repoPath, map, (candidate) => reviewedIds.has(candidate.id));
}

/**
 * Removes the mark `change` and its lists of files of each feature that the page shows with a mark,
 * from the stored map in one write: the button «Mark all as viewed» of the page (S33). The same
 * rules as `markFeatureReviewed`: the same commit, the time of the build, and no write when no
 * feature has a mark. A mark that the page does not show stays: the namer can write the map again
 * at the same commit with new sub-features, before the page reads that map (qa of S34).
 */
export function markAllFeaturesReviewed(
  repoPath: string,
  { featureIds, ...reviewedMap }: AllFeaturesReview,
): FeatureReviewResult {
  const map = readMapFile(repoPath);
  if (!isReviewedMap(map, reviewedMap)) return { isReviewed: false, problem: MAP_CHANGED };
  const reviewedIds = new Set(featureIds);
  return storeReview(repoPath, map, (feature) => reviewedIds.has(feature.id));
}

/** Tells whether the stored map is the map that the page shows. */
export function isReviewedMap(map: StoredCodeMap | undefined, { commit, entries }: ReviewedMap): map is StoredCodeMap {
  return map !== undefined && map.commit === commit && isSameFileList(listMapEntries(map), entries);
}

/** Writes the map without the marks of the reviewed features. No write when they have no mark. */
function storeReview(
  repoPath: string,
  map: StoredCodeMap,
  isReviewedFeature: (feature: Feature) => boolean,
): FeatureReviewResult {
  if (!map.features.some((feature) => isReviewedFeature(feature) && feature.change !== undefined)) {
    return { isReviewed: true };
  }
  const features = map.features.map((feature) => (isReviewedFeature(feature) ? removeChangeMark(feature) : feature));
  writeMapFile(repoPath, { ...map, features }, { shouldKeepModifiedTime: true });
  return { isReviewed: true };
}

/** The feature without its mark `change`, its lists of files and the commit of the last view (S50). */
function removeChangeMark(feature: Feature): Feature {
  const {
    change: _change,
    changedModules: _changedModules,
    newModules: _newModules,
    changedSince: _changedSince,
    changedFunctions: _changedFunctions,
    ...reviewedFeature
  } = feature;
  return reviewedFeature;
}
