import type { Feature, TreeNode } from '../../../code-map-contract/code-map-schema.ts';

/** A node of a tree, for the functions that use only the branches of the tree. */
interface BranchNode<Node> {
  id: string;
  children: Node[];
}

/** The tree that the page shows, and the number of nodes below each collapsed node. */
export interface VisibleTree<Node> {
  root: Node;
  /** For each collapsed node: the number of the nodes below it that the page does not show. */
  hiddenCounts: Map<string, number>;
}

/**
 * The tree without the nodes below each collapsed node. A collapsed node without children stays a
 * normal node. The function does not change the full tree.
 */
export function buildVisibleTree<Node extends BranchNode<Node>>(
  root: Node,
  collapsed: ReadonlySet<string>,
): VisibleTree<Node> {
  const hiddenCounts = new Map<string, number>();
  const visit = (node: Node): Node => {
    if (collapsed.has(node.id) && node.children.length > 0) {
      hiddenCounts.set(node.id, countNodesBelow(node));
      return { ...node, children: [] };
    }
    return { ...node, children: node.children.map(visit) };
  };
  return { root: visit(root), hiddenCounts };
}

/** «Collapse all»: each node with children, except the root. The page then shows the root and its children. */
export function findBranchesBelowRoot<Node extends BranchNode<Node>>(root: Node): Set<string> {
  const ids = new Set<string>();
  const visit = (node: Node): void => {
    if (node !== root && node.children.length > 0) ids.add(node.id);
    node.children.forEach(visit);
  };
  visit(root);
  return ids;
}

/**
 * The nodes of each feature (the feature node and its parts) that have children: the features and
 * their actions. When they are collapsed, the page shows the parts of the app, and the user expands
 * one part at a time.
 */
export function findCollapsibleFeatures(root: TreeNode, features: readonly Feature[]): Set<string> {
  const featureNodeIds = new Set(features.flatMap((feature) => feature.nodes));
  const ids = new Set<string>();
  const visit = (node: TreeNode): void => {
    if (featureNodeIds.has(node.id) && node.children.length > 0) ids.add(node.id);
    node.children.forEach(visit);
  };
  visit(root);
  return ids;
}

/** The nodes from the root to each of the ids, with the ids. */
export function findPathsTo(root: TreeNode, ids: ReadonlySet<string>): Set<string> {
  const pathIds = new Set<string>();
  const visit = (node: TreeNode): boolean => {
    let isOnPath = ids.has(node.id);
    for (const child of node.children) if (visit(child)) isOnPath = true;
    if (isOnPath) pathIds.add(node.id);
    return isOnPath;
  };
  visit(root);
  return pathIds;
}

/** The collapsed nodes without the ids: the page expands these nodes. */
export function removeIds(collapsed: ReadonlySet<string>, ids: Iterable<string>): Set<string> {
  const remaining = new Set(collapsed);
  for (const id of ids) remaining.delete(id);
  return remaining;
}

/** The collapsed nodes with the id when it was not in them, else without the id. */
export function toggleId(collapsed: ReadonlySet<string>, id: string): Set<string> {
  const toggled = new Set(collapsed);
  if (!toggled.delete(id)) toggled.add(id);
  return toggled;
}

function countNodesBelow<Node extends BranchNode<Node>>(node: Node): number {
  return node.children.reduce((sum, child) => sum + 1 + countNodesBelow(child), 0);
}
