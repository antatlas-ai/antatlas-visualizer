import { readMapFile, writeMapFile } from '../analysed-repo/map-file.ts';

/** The result of a review: `problem` tells why the mark stays. */
export type FeatureReviewResult = { isReviewed: true } | { isReviewed: false; problem: string };

const MAP_CHANGED = 'The stored map changed after the page loaded it. Reload the page.';

/** The feature that the user reviewed, in the map that the page shows: its commit and its entry file. */
export interface FeatureReview {
  commit: string;
  entry: string;
  featureId: string;
}

/**
 * Removes the mark `change` and its `changedModules` and `newModules` of one feature from the stored map: the user
 * reviewed the feature. The map stays at the same commit and the tool does not build it again. The
 * file keeps the time of the build: a review is not a build. The ids of the nodes come from the code and the entry file: a map
 * at another commit or for another entry file can have another feature with this id.
 */
export function markFeatureReviewed(
  repoPath: string,
  { commit, entry, featureId }: FeatureReview,
): FeatureReviewResult {
  const map = readMapFile(repoPath);
  if (!map || map.commit !== commit || map.entry !== entry) return { isReviewed: false, problem: MAP_CHANGED };
  const feature = map.features.find((candidate) => candidate.id === featureId);
  if (!feature) return { isReviewed: false, problem: `The stored map has no feature with the id ${featureId}.` };
  if (feature.change === undefined) return { isReviewed: true };
  const features = map.features.map((candidate) => {
    if (candidate.id !== featureId) return candidate;
    const {
      change: _reviewedChange,
      changedModules: _reviewedModules,
      newModules: _reviewedNewModules,
      ...reviewedFeature
    } = candidate;
    return reviewedFeature;
  });
  writeMapFile(repoPath, { ...map, features }, { shouldKeepModifiedTime: true });
  return { isReviewed: true };
}
