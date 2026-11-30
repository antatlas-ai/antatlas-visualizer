import type { CodeMap, Feature, TreeNode } from './code-map-schema.ts';

// A description is old when the code of its feature changed after it. The tool finds the changed
// files with git, between the commit of the earlier map and the new commit. The ids of the nodes
// change from one build to the next: a feature of the earlier map is the feature of the new map with
// the same anchor (`findFeatureAnchors`).

/**
 * The map with `isStale: true` on each feature whose description is older than its code:
 * - a feature that the namer described now (`describedFeatures`, by anchor) is current, also when
 *   the model gave the same text again;
 * - a feature with a new description (not the one of the earlier map) is current: someone wrote it
 *   for the code of now;
 * - a feature with the same description keeps the mark of the earlier map;
 * - a feature with a file of `modules` in `changedFiles` gets the mark.
 * Without an earlier map, each other description is old: the tool does not know its code. Without
 * `changedFiles`, git does not know the earlier commit: each file can be changed.
 */
export function markStaleFeatures(
  map: CodeMap,
  earlierMap: CodeMap | undefined,
  changedFiles: ReadonlySet<string> | undefined,
  describedFeatures: ReadonlySet<string> = new Set(),
): CodeMap {
  const earlierFeatureByAnchor = earlierMap ? indexFeaturesByAnchor(earlierMap) : new Map<string, Feature>();
  const anchorById = findFeatureAnchors(map);
  const isStale = (feature: Feature): boolean => {
    if (feature.description === undefined) return false;
    const anchor = anchorById.get(feature.id) ?? '';
    if (describedFeatures.has(anchor)) return false;
    if (!earlierMap) return true;
    const earlierFeature = earlierFeatureByAnchor.get(anchor);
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

/**
 * The anchor of each feature, by the id of the feature: the file and the name of its node. When
 * another node of the tree has the same file and the same name, the anchor has the line of the node
 * too. The anchor does not change when the ids change. When the code of the file changes, the line
 * can change: then the file is in the changed files of git, and the description gets the mark.
 */
export function findFeatureAnchors(map: CodeMap): Map<string, string> {
  const featureIds = new Set(map.features.map((feature) => feature.id));
  const findNameKey = (node: TreeNode): string => `${node.file}\n${node.kind === 'file' ? '' : node.name}`;
  const nodeCountByNameKey = new Map<string, number>();
  const featureNodes: TreeNode[] = [];
  const visit = (node: TreeNode): void => {
    // A node with a mark is one more node of a function that the tree already has.
    if (!node.mark) nodeCountByNameKey.set(findNameKey(node), (nodeCountByNameKey.get(findNameKey(node)) ?? 0) + 1);
    if (featureIds.has(node.id)) featureNodes.push(node);
    node.children.forEach(visit);
  };
  visit(map.root);
  return new Map(
    featureNodes.map((node) => {
      const nameKey = findNameKey(node);
      return [node.id, (nodeCountByNameKey.get(nameKey) ?? 0) > 1 ? `${nameKey}\n${node.line}` : nameKey];
    }),
  );
}

/** The features of the map by their anchor (`findFeatureAnchors`). */
export function indexFeaturesByAnchor(map: CodeMap): Map<string, Feature> {
  const anchorById = findFeatureAnchors(map);
  return new Map(map.features.map((feature) => [anchorById.get(feature.id) ?? '', feature]));
}
