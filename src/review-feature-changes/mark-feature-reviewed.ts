import { readMapFile, writeMapFile } from '../analysed-repo/map-file.ts';

/** The result of a review: `problem` tells why the mark stays. */
export type FeatureReviewResult = { isReviewed: true } | { isReviewed: false; problem: string };

const MAP_CHANGED = 'The stored map changed after the page loaded it. Reload the page.';

/**
 * Removes the mark `change` of one feature from the stored map: the user reviewed the feature. The
 * map stays at the same commit and the tool does not build it again. `commit` is the commit of the
 * map that the page shows: the ids of the nodes change from one build to the next, thus a map at
 * another commit can have another feature with this id.
 */
export function markFeatureReviewed(repoPath: string, commit: string, featureId: string): FeatureReviewResult {
  const map = readMapFile(repoPath);
  if (!map || map.commit !== commit) return { isReviewed: false, problem: MAP_CHANGED };
  const feature = map.features.find((candidate) => candidate.id === featureId);
  if (!feature) return { isReviewed: false, problem: `The stored map has no feature with the id ${featureId}.` };
  if (feature.change === undefined) return { isReviewed: true };
  const features = map.features.map((candidate) => {
    if (candidate.id !== featureId) return candidate;
    const { change: _reviewedChange, ...reviewedFeature } = candidate;
    return reviewedFeature;
  });
  writeMapFile(repoPath, { ...map, features });
  return { isReviewed: true };
}
