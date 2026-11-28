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

/** The branch of a feature: `nodes` are the feature node first, then its parts (see `Feature.nodes`). */
export function findFeatureBranch(
  { nodeById, parentById }: NodeIndex,
  { nodes }: Pick<Feature, 'nodes'>,
): FeatureBranch {
  const highlighted = new Set<string>();
  const featureNodes = new Set<string>();
  const sharedNodes = new Set<string>();
  const [featureNodeId, ...partIds] = nodes;
  const featureNode = featureNodeId === undefined ? undefined : nodeById.get(featureNodeId);
  if (!featureNode) return { highlighted, featureNodes, sharedNodes };
  const repeatTargetIds: string[] = [];
  const collectNodes = (node: TreeNode, into: Set<string>): void => {
    into.add(node.id);
    if (node.mark === 'repeat' && node.ref) repeatTargetIds.push(node.ref);
    for (const child of node.children) collectNodes(child, into);
  };
  collectNodes(featureNode, featureNodes);
  for (const partId of partIds) {
    const part = nodeById.get(partId);
    if (part) collectNodes(part, featureNodes);
  }
  for (let node: TreeNode | undefined = featureNode; node; node = parentById.get(node.id)) highlighted.add(node.id);
  for (const id of featureNodes) highlighted.add(id);
  // A target can have more `repeat` nodes below it: follow them too, one time each.
  for (let targetId = repeatTargetIds.pop(); targetId !== undefined; targetId = repeatTargetIds.pop()) {
    const target = nodeById.get(targetId);
    if (target && !highlighted.has(targetId) && !sharedNodes.has(targetId)) collectNodes(target, sharedNodes);
  }
  for (const id of highlighted) sharedNodes.delete(id);
  return { highlighted, featureNodes, sharedNodes };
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
