import type { CodeMap, Feature } from '../code-map-contract/code-map-schema.ts';
import { hasChangedModule, matchEarlierFeatures } from '../code-map-contract/mark-stale-features.ts';

// The user reviews the features that are new or changed since the earlier map (S21). The ids of the
// nodes change from one build to the next: `matchEarlierFeatures` finds the feature of the earlier
// map by its anchor.

/**
 * The map with `change` on each feature that the user did not review:
 * - a feature that is not in the earlier map is `new`;
 * - a feature with a mark in the earlier map keeps that mark until the user reviews it;
 * - a feature with a file of `modules` in `changedFiles` is `changed`. The `modules` of a feature
 *   have the files of the features below it: a change below a feature marks it too. The modules of
 *   the feature in the earlier map count too: a change can remove a module from the feature.
 * A `changed` feature gets `changedModules` (S24): the page makes the nodes of these files green.
 * Without an earlier map, no feature has a mark: the tool cannot compare. Without `changedFiles`,
 * git does not know the earlier commit: each file can be changed.
 */
export function markChangedFeatures(
  map: CodeMap,
  earlierMap: CodeMap | undefined,
  changedFiles: ReadonlySet<string> | undefined,
): CodeMap {
  const unmarkedFeatures = map.features.map(
    ({ change: _earlierMark, changedModules: _earlierModules, ...feature }) => feature,
  );
  if (!earlierMap) return { ...map, features: unmarkedFeatures };
  const earlierFeatureById = matchEarlierFeatures(map, earlierMap);
  const findChangeMark = (feature: Feature): ChangeMark => {
    const earlierFeature = earlierFeatureById.get(feature.id);
    if (!earlierFeature || earlierFeature.change === 'new') return { change: 'new' };
    const isChanged = earlierFeature.change === 'changed' || hasChangedModule(feature, earlierFeature, changedFiles);
    if (!isChanged) return {};
    const changedModules = findChangedModules(feature, earlierFeature, changedFiles);
    return changedModules ? { change: 'changed', changedModules } : { change: 'changed' };
  };
  const features = unmarkedFeatures.map((feature) => ({ ...feature, ...findChangeMark(feature) }));
  return { ...map, features };
}

/** The mark of a feature that the user did not review. Empty: the feature has no mark. */
type ChangeMark = Pick<Feature, 'change' | 'changedModules'>;

/**
 * The files of a changed feature that changed: its modules now and its modules in the earlier map.
 * An earlier mark that the user did not review adds its files. `undefined`: each module counts,
 * because git does not know the earlier commit, or the earlier mark has no list.
 */
function findChangedModules(
  feature: Feature,
  earlierFeature: Feature,
  changedFiles: ReadonlySet<string> | undefined,
): string[] | undefined {
  const earlierModules = earlierFeature.change === 'changed' ? earlierFeature.changedModules : [];
  if (changedFiles === undefined || earlierModules === undefined) return undefined;
  const files = new Set(earlierModules);
  for (const file of [...feature.modules, ...earlierFeature.modules]) {
    if (changedFiles.has(file)) files.add(file);
  }
  return [...files].sort();
}
