import type { CodeMap, Feature, FeatureChange } from '../code-map-contract/code-map-schema.ts';
import { findFeatureAnchors, indexFeaturesByAnchor } from '../code-map-contract/mark-stale-features.ts';

// The user reviews the features that are new or changed since the earlier map (S21). The ids of the
// nodes change from one build to the next: a feature of the earlier map is the feature of the new map
// with the same anchor (`findFeatureAnchors`).

/**
 * The map with `change` on each feature that the user did not review:
 * - a feature that is not in the earlier map is `new`;
 * - a feature with a mark in the earlier map keeps that mark until the user reviews it;
 * - a feature with a file of `modules` in `changedFiles` is `changed`. The `modules` of a feature
 *   have the files of the features below it: a change below a feature marks it too.
 * Without an earlier map, no feature has a mark: the tool cannot compare. Without `changedFiles`,
 * git does not know the earlier commit: each file can be changed.
 */
export function markChangedFeatures(
  map: CodeMap,
  earlierMap: CodeMap | undefined,
  changedFiles: ReadonlySet<string> | undefined,
): CodeMap {
  const unmarkedFeatures = map.features.map(({ change: _earlierMark, ...feature }) => feature);
  if (!earlierMap) return { ...map, features: unmarkedFeatures };
  const earlierFeatureByAnchor = indexFeaturesByAnchor(earlierMap);
  const anchorById = findFeatureAnchors(map);
  const findChange = (feature: Feature): FeatureChange | undefined => {
    const earlierFeature = earlierFeatureByAnchor.get(anchorById.get(feature.id) ?? '');
    if (!earlierFeature) return 'new';
    if (earlierFeature.change) return earlierFeature.change;
    const isChanged = changedFiles === undefined || feature.modules.some((file) => changedFiles.has(file));
    return isChanged ? 'changed' : undefined;
  };
  const features = unmarkedFeatures.map((feature) => {
    const change = findChange(feature);
    return change ? { ...feature, change } : feature;
  });
  return { ...map, features };
}
