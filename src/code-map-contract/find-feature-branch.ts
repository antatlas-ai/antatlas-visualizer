import type { Feature, TreeNode } from './code-map-schema.ts';

// The branch of a feature: the path from the entry point, the feature node and its parts with the
// nodes below them, the code that the feature also runs through a `repeat` node, and the modules
// that it touches. The page highlights the branch. These rules do not depend on the page, so the
// namer and the AI agent can use them too.

/**
 * The nodes of a tree by their id, and the parent of each node. Make it one time for a tree: then
 * the branch of each feature costs only the nodes of that branch, not the full tree.
 */
export interface NodeIndex {
  nodeById: ReadonlyMap<string, TreeNode>;
  /** The parent of each node. The root has no parent. */
  parentById: ReadonlyMap<string, TreeNode>;
}

/** The nodes to highlight for a feature. */
export interface FeatureBranch {
  /** The path from the entry point to the feature, and all of the nodes of the feature. */
  highlighted: Set<string>;
  /** The nodes of the feature (`Feature.nodes`) and all of the nodes below them: a part of `highlighted`. */
  featureNodes: Set<string>;
  /**
   * Code that the feature also runs, which another branch expands: the target of each `repeat` node
   * below the feature, and the nodes below that target.
   */
  sharedNodes: Set<string>;
}

export function indexNodes(root: TreeNode): NodeIndex {
  const nodeById = new Map<string, TreeNode>();
  const parentById = new Map<string, TreeNode>();
  const visit = (node: TreeNode): void => {
    nodeById.set(node.id, node);
    for (const child of node.children) {
      parentById.set(child.id, node);
      visit(child);
    }
  };
  visit(root);
  return { nodeById, parentById };
}

/**
 * The branch of a feature: `nodes` are the feature node first, then its parts (see `Feature.nodes`).
 * `excludedNodes`: the branch does not hold these nodes and the nodes below them, for example the
 * nodes of the features below the feature. The shared code that the feature runs stays complete.
 */
export function findFeatureBranch(
  { nodeById, parentById }: NodeIndex,
  { nodes }: Pick<Feature, 'nodes'>,
  excludedNodes: ReadonlySet<string> = new Set(),
): FeatureBranch {
  const highlighted = new Set<string>();
  const featureNodes = new Set<string>();
  const sharedNodes = new Set<string>();
  const [featureNodeId, ...partIds] = nodes;
  const featureNode = featureNodeId === undefined ? undefined : nodeById.get(featureNodeId);
  if (!featureNode) return { highlighted, featureNodes, sharedNodes };
  const repeatTargetIds: string[] = [];
  const collectNodes = (node: TreeNode, into: Set<string>, skippedNodes: ReadonlySet<string>): void => {
    if (skippedNodes.has(node.id)) return;
    into.add(node.id);
    if (node.mark === 'repeat' && node.ref) repeatTargetIds.push(node.ref);
    for (const child of node.children) collectNodes(child, into, skippedNodes);
  };
  collectNodes(featureNode, featureNodes, excludedNodes);
  for (const partId of partIds) {
    const part = nodeById.get(partId);
    if (part) collectNodes(part, featureNodes, excludedNodes);
  }
  for (let node: TreeNode | undefined = featureNode; node; node = parentById.get(node.id)) highlighted.add(node.id);
  for (const id of featureNodes) highlighted.add(id);
  // A target can have more `repeat` nodes below it: follow them too, one time each.
  for (let targetId = repeatTargetIds.pop(); targetId !== undefined; targetId = repeatTargetIds.pop()) {
    const target = nodeById.get(targetId);
    if (target && !highlighted.has(targetId) && !sharedNodes.has(targetId))
      collectNodes(target, sharedNodes, new Set());
  }
  for (const id of highlighted) sharedNodes.delete(id);
  return { highlighted, featureNodes, sharedNodes };
}

/**
 * The ids of the features below a feature, at each depth, through `parent`. The feature itself is not
 * in the set.
 */
export function findFeaturesBelow(features: readonly Pick<Feature, 'id' | 'parent'>[], featureId: string): Set<string> {
  const childIdsByParent = new Map<string, string[]>();
  for (const feature of features) {
    if (feature.parent === undefined) continue;
    childIdsByParent.set(feature.parent, [...(childIdsByParent.get(feature.parent) ?? []), feature.id]);
  }
  const featuresBelow = new Set<string>();
  const parentIds = [featureId];
  for (let parentId = parentIds.pop(); parentId !== undefined; parentId = parentIds.pop()) {
    for (const childId of childIdsByParent.get(parentId) ?? []) {
      if (featuresBelow.has(childId)) continue;
      featuresBelow.add(childId);
      parentIds.push(childId);
    }
  }
  return featuresBelow;
}

/**
 * The modules that a feature touches: the files of the nodes of the feature (with its parts) and of
 * the shared code that it runs, each file one time, in alphabetical order. The path from the entry point to the
 * feature is not in the list: it is the code that calls the feature.
 */
export function listFeatureModules({ nodeById }: NodeIndex, { featureNodes, sharedNodes }: FeatureBranch): string[] {
  const files = new Set<string>();
  for (const id of [...featureNodes, ...sharedNodes]) {
    const node = nodeById.get(id);
    if (node) files.add(node.file);
  }
  return [...files].sort();
}
