import type { CodeMap, Feature, TreeNode } from './code-map-schema.ts';

// A description is old when the code of its feature changed after it. The tool finds the changed
// files with git, between the commit of the earlier map and the new commit. The ids of the nodes
// change from one build to the next: a feature of the earlier map is the feature of the new map with
// the same file and the same name of its node.

/**
 * The map with `isStale: true` on each feature whose description is older than its code:
 * - a feature with a new description (not the one of the earlier map) is current: someone wrote it
 *   for the code of now;
 * - a feature with the same description keeps the mark of the earlier map;
 * - a feature with a file of `modules` in `changedFiles` gets the mark.
 * Without an earlier map, each description is old: the tool does not know its code. Without
 * `changedFiles`, git does not know the earlier commit: each file can be changed.
 */
export function markStaleFeatures(
  map: CodeMap,
  earlierMap: CodeMap | undefined,
  changedFiles: ReadonlySet<string> | undefined,
): CodeMap {
  const earlierFeatureByKey = earlierMap ? indexFeaturesByKey(earlierMap) : new Map<string, Feature>();
  const keyById = findFeatureKeys(map);
  const isStale = (feature: Feature): boolean => {
    if (feature.description === undefined) return false;
    if (!earlierMap) return true;
    const earlierFeature = earlierFeatureByKey.get(keyById.get(feature.id) ?? '');
    if (earlierFeature && earlierFeature.description !== feature.description) return false;
    if (earlierFeature?.isStale) return true;
    return changedFiles === undefined || feature.modules.some((file) => changedFiles.has(file));
  };
  const features = map.features.map(({ isStale: _earlierMark, ...feature }) =>
    isStale(feature) ? { ...feature, isStale: true } : feature,
  );
  return { ...map, features };
}

/**
 * True when the feature has a description for the code of now. A guessed feature has no
 * description; a feature with `isStale` has an old one. The namer gives a text to the other features.
 */
export function hasCurrentDescription(feature: Feature): boolean {
  return feature.description !== undefined && feature.isStale !== true;
}

function indexFeaturesByKey(map: CodeMap): Map<string, Feature> {
  const keyById = findFeatureKeys(map);
  return new Map(map.features.map((feature) => [keyById.get(feature.id) ?? '', feature]));
}

/** The key of each feature: the file and the name of its node. It does not change when the ids change. */
function findFeatureKeys(map: CodeMap): Map<string, string> {
  const featureIds = new Set(map.features.map((feature) => feature.id));
  const keyById = new Map<string, string>();
  const visit = (node: TreeNode): void => {
    if (featureIds.has(node.id)) keyById.set(node.id, `${node.file}\n${node.kind === 'file' ? '' : node.name}`);
    node.children.forEach(visit);
  };
  visit(map.root);
  return keyById;
}
