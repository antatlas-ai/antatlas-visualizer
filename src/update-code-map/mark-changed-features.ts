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
 * A marked feature gets `changedModules` (S24) and `newModules` (S25): the page makes the nodes of
 * the changed files blue and the nodes of the new files green. `addedFiles` is the part of
 * `changedFiles` that did not exist at the earlier commit. Without an earlier map, no feature has a
 * mark: the tool cannot compare. Without `changedFiles`, git does not know the earlier commit: each
 * file can be changed.
 */
export function markChangedFeatures(
  map: CodeMap,
  earlierMap: CodeMap | undefined,
  changedFiles: ReadonlySet<string> | undefined,
  addedFiles: ReadonlySet<string> = new Set(),
): CodeMap {
  const unmarkedFeatures = map.features.map(
    ({ change: _earlierMark, changedModules: _earlierModules, newModules: _earlierNewModules, ...feature }) => feature,
  );
  if (!earlierMap) return { ...map, features: unmarkedFeatures };
  const earlierFeatureById = matchEarlierFeatures(map, earlierMap);
  const findChangeMark = (feature: Feature): ChangeMark => {
    const earlierFeature = earlierFeatureById.get(feature.id);
    const findModules = () => findChangedModules(feature, earlierFeature, changedFiles, addedFiles);
    if (!earlierFeature || earlierFeature.change === 'new') return { change: 'new', ...findModules() };
    const isChanged = earlierFeature.change === 'changed' || hasChangedModule(feature, earlierFeature, changedFiles);
    return isChanged ? { change: 'changed', ...findModules() } : {};
  };
  const features = unmarkedFeatures.map((feature) => ({ ...feature, ...findChangeMark(feature) }));
  return { ...map, features };
}

/** The mark of a feature that the user did not review. Empty: the feature has no mark. */
type ChangeMark = Pick<Feature, 'change' | 'changedModules' | 'newModules'>;

/**
 * The files of a marked feature that changed (`changedModules`), and the part of them that is new
 * (`newModules`, only when it is not empty): its modules now and its modules in the earlier map. An
 * earlier mark that the user did not review adds its files. No list: each module counts, because
 * git does not know the earlier commit, or the earlier mark has no list.
 */
function findChangedModules(
  feature: Feature,
  earlierFeature: Feature | undefined,
  changedFiles: ReadonlySet<string> | undefined,
  addedFiles: ReadonlySet<string>,
): Pick<Feature, 'changedModules' | 'newModules'> {
  const earlierMark = earlierFeature?.change === undefined ? undefined : earlierFeature;
  const earlierModules = earlierMark ? earlierMark.changedModules : [];
  if (changedFiles === undefined || earlierModules === undefined) return {};
  const files = new Set(earlierModules);
  const newFiles = new Set(earlierMark?.newModules);
  for (const file of [...feature.modules, ...(earlierFeature?.modules ?? [])]) {
    if (!changedFiles.has(file)) continue;
    // A file of the earlier list that is not new existed at the last review: a commit removed it,
    // and this commit adds it again. It stays blue (qa of S25).
    const isOldFile = files.has(file) && !newFiles.has(file);
    files.add(file);
    if (addedFiles.has(file) && !isOldFile) newFiles.add(file);
  }
  return { changedModules: [...files].sort(), ...(newFiles.size > 0 && { newModules: [...newFiles].sort() }) };
}
