import type { CodeMap, Feature, TreeNode } from './code-map-schema.ts';

// A description is old when the code of its feature changed after it. The tool finds the changed
// files with git, between the commit of the earlier map and the new commit. The ids of the nodes
// change from one build to the next: `matchEarlierFeatures` finds the feature of the earlier map by
// its anchor (`findFeatureAnchors`).

/**
 * The map with `isStale: true` on each feature whose description is older than its code:
 * - a feature that the namer described now (`describedFeatures`, by anchor) is current, also when
 *   the model gave the same text again;
 * - a feature with a new description (not the one of the earlier map) is current: someone wrote it
 *   for the code of now;
 * - a feature with the same description keeps the mark of the earlier map;
 * - a feature with a file of `modules` in `changedFiles` gets the mark. The modules of the feature in
 *   the earlier map count too: a change can remove a module from the feature.
 * Without an earlier map, each other description is old: the tool does not know its code. Without
 * `changedFiles`, git does not know the earlier commit: each file can be changed.
 */
export function markStaleFeatures(
  map: CodeMap,
  earlierMap: CodeMap | undefined,
  changedFiles: ReadonlySet<string> | undefined,
  describedFeatures: ReadonlySet<string> = new Set(),
): CodeMap {
  const earlierFeatureById = earlierMap ? matchEarlierFeatures(map, earlierMap) : new Map<string, Feature>();
  const anchorById = findFeatureAnchors(map);
  const isStale = (feature: Feature): boolean => {
    if (feature.description === undefined) return false;
    if (describedFeatures.has(anchorById.get(feature.id) ?? '')) return false;
    if (!earlierMap) return true;
    const earlierFeature = earlierFeatureById.get(feature.id);
    if (earlierFeature && earlierFeature.description !== feature.description) return false;
    if (earlierFeature?.isStale) return true;
    return hasChangedModule(feature, earlierFeature, changedFiles);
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
 * True when a file of the feature changed: a file of its `modules` now, or of its `modules` in the
 * earlier map. Without `changedFiles`, git does not know the earlier commit: each file can be changed.
 */
export function hasChangedModule(
  feature: Feature,
  earlierFeature: Feature | undefined,
  changedFiles: ReadonlySet<string> | undefined,
): boolean {
  if (changedFiles === undefined) return true;
  return [...feature.modules, ...(earlierFeature?.modules ?? [])].some((file) => changedFiles.has(file));
}

/**
 * The anchor of each feature, by the id of the feature: the file and the name of its node. When
 * another node of the tree has the same file and the same name, the anchor has the line of the node
 * too. The anchor does not change when the ids change. When the code of the file changes, the line
 * can change: then the file is in the changed files of git, and the description gets the mark.
 */
export function findFeatureAnchors(map: CodeMap): Map<string, string> {
  return findNodeAnchors(map.root, new Set(map.features.map((feature) => feature.id)));
}

/**
 * The anchor of each of these nodes, by the id of the node, as `findFeatureAnchors` gives it for a
 * feature on the node. The namer uses it for a new sub-feature (S32): the map does not have it yet.
 */
export function findNodeAnchors(root: TreeNode, nodeIds: ReadonlySet<string>): Map<string, string> {
  return new Map([...findNodeKeys(root, nodeIds)].map(([id, keys]) => [id, keys.anchor]));
}

/**
 * The feature of the earlier map for each feature of the map, by the id of the feature. A feature
 * with the same anchor comes first. When a node with the same file and name comes or goes, the
 * anchor of a feature gets or loses its line: then the feature of the earlier map with the same file
 * and name and the nearest line is the match. A feature without a match is new.
 */
export function matchEarlierFeatures(map: CodeMap, earlierMap: CodeMap): Map<string, Feature> {
  const keysById = findFeatureNodeKeys(map);
  const earlierKeysById = findFeatureNodeKeys(earlierMap);
  const earlierFeatureByAnchor = new Map(
    earlierMap.features.map((feature) => [earlierKeysById.get(feature.id)?.anchor ?? '', feature]),
  );
  const matches = new Map<string, Feature>();
  const matchedEarlierIds = new Set<string>();
  for (const feature of map.features) {
    const earlierFeature = earlierFeatureByAnchor.get(keysById.get(feature.id)?.anchor ?? '');
    if (!earlierFeature) continue;
    matches.set(feature.id, earlierFeature);
    matchedEarlierIds.add(earlierFeature.id);
  }
  // The pairs of the features without a match that have the same file and name, the nearest lines first.
  const pairs = map.features.flatMap((feature) => {
    const keys = keysById.get(feature.id);
    if (matches.has(feature.id) || !keys) return [];
    return earlierMap.features.flatMap((earlierFeature) => {
      const earlierKeys = earlierKeysById.get(earlierFeature.id);
      if (matchedEarlierIds.has(earlierFeature.id) || earlierKeys?.nameKey !== keys.nameKey) return [];
      return [{ feature, earlierFeature, distance: Math.abs(earlierKeys.line - keys.line) }];
    });
  });
  for (const { feature, earlierFeature } of pairs.sort((first, second) => first.distance - second.distance)) {
    if (matches.has(feature.id) || matchedEarlierIds.has(earlierFeature.id)) continue;
    matches.set(feature.id, earlierFeature);
    matchedEarlierIds.add(earlierFeature.id);
  }
  return matches;
}

/** The keys of the node of each feature, by the id of the feature: its anchor, its file and name, its line. */
function findFeatureNodeKeys(map: CodeMap): Map<string, NodeKeys> {
  return findNodeKeys(map.root, new Set(map.features.map((feature) => feature.id)));
}

interface NodeKeys {
  anchor: string;
  nameKey: string;
  line: number;
}

/** The keys of each of these nodes, by the id of the node. */
function findNodeKeys(root: TreeNode, nodeIds: ReadonlySet<string>): Map<string, NodeKeys> {
  const findNameKey = (node: TreeNode): string => `${node.file}\n${node.kind === 'file' ? '' : node.name}`;
  const nodeCountByNameKey = new Map<string, number>();
  const keyedNodes: TreeNode[] = [];
  const visit = (node: TreeNode): void => {
    // A node with a mark is one more node of a function that the tree already has.
    if (!node.mark) nodeCountByNameKey.set(findNameKey(node), (nodeCountByNameKey.get(findNameKey(node)) ?? 0) + 1);
    if (nodeIds.has(node.id)) keyedNodes.push(node);
    node.children.forEach(visit);
  };
  visit(root);
  return new Map(
    keyedNodes.map((node) => {
      const nameKey = findNameKey(node);
      const anchor = (nodeCountByNameKey.get(nameKey) ?? 0) > 1 ? `${nameKey}\n${node.line}` : nameKey;
      return [node.id, { anchor, nameKey, line: node.line }];
    }),
  );
}
