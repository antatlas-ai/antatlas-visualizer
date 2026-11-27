import type { Feature, TreeNode } from '../map/code-map.ts';

// The branch of a feature: the path from the entry point, the feature node and its parts with the
// nodes below them, the code that the feature also runs through a `repeat` node, and the modules
// that it touches. The page highlights the branch. These rules do not depend on the page, so the
// namer and the AI agent can use them too.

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

/** The branch of a feature: `nodes` are the feature node first, then its parts (see `Feature.nodes`). */
export function findFeatureBranch(root: TreeNode, { nodes }: Pick<Feature, 'nodes'>): FeatureBranch {
  const nodeById = new Map<string, TreeNode>();
  const indexNode = (node: TreeNode): void => {
    nodeById.set(node.id, node);
    node.children.forEach(indexNode);
  };
  indexNode(root);
  const highlighted = new Set<string>();
  const featureNodes = new Set<string>();
  const sharedNodes = new Set<string>();
  const [featureNodeId, ...partIds] = nodes;
  const path = featureNodeId === undefined ? undefined : findPathTo(root, featureNodeId);
  if (!path) return { highlighted, featureNodes, sharedNodes };
  const repeatTargetIds: string[] = [];
  const collectNodes = (node: TreeNode, into: Set<string>): void => {
    into.add(node.id);
    if (node.mark === 'repeat' && node.ref) repeatTargetIds.push(node.ref);
    for (const child of node.children) collectNodes(child, into);
  };
  const featureNode = path[path.length - 1] as TreeNode;
  collectNodes(featureNode, featureNodes);
  for (const partId of partIds) {
    const part = nodeById.get(partId);
    if (part) collectNodes(part, featureNodes);
  }
  for (const node of path) highlighted.add(node.id);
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
export function listFeatureModules(root: TreeNode, { featureNodes, sharedNodes }: FeatureBranch): string[] {
  const files = new Set<string>();
  const visit = (node: TreeNode): void => {
    if (featureNodes.has(node.id) || sharedNodes.has(node.id)) files.add(node.file);
    node.children.forEach(visit);
  };
  visit(root);
  return [...files].sort();
}

/** The nodes from the root to the node with the id, or `undefined` when no node has the id. */
function findPathTo(node: TreeNode, id: string): TreeNode[] | undefined {
  if (node.id === id) return [node];
  for (const child of node.children) {
    const found = findPathTo(child, id);
    if (found) return [node, ...found];
  }
  return undefined;
}
