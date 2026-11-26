import type { TreeNode } from '../../shared/map.ts';

/** The tree that the page shows, and the number of nodes below each collapsed node. */
export interface VisibleTree {
  root: TreeNode;
  /** For each collapsed node: the number of the nodes below it that the page does not show. */
  hidden: Map<string, number>;
}

/**
 * The tree without the nodes below each collapsed node. A collapsed node without children stays a
 * normal node. The function does not change the full tree.
 */
export function visibleTree(root: TreeNode, collapsed: ReadonlySet<string>): VisibleTree {
  const hidden = new Map<string, number>();
  const visit = (node: TreeNode): TreeNode => {
    if (collapsed.has(node.id) && node.children.length > 0) {
      hidden.set(node.id, countBelow(node));
      return { ...node, children: [] };
    }
    return { ...node, children: node.children.map(visit) };
  };
  return { root: visit(root), hidden };
}

/** «Collapse all»: each node with children, except the root. The page then shows the root and its children. */
export function allBranches(root: TreeNode): Set<string> {
  const ids = new Set<string>();
  const visit = (node: TreeNode): void => {
    if (node !== root && node.children.length > 0) ids.add(node.id);
    node.children.forEach(visit);
  };
  visit(root);
  return ids;
}

/**
 * Each feature with children: the features and their actions. When they are collapsed, the page
 * shows the parts of the app, and the user expands one part at a time.
 */
export function featureBranches(root: TreeNode): Set<string> {
  const ids = new Set<string>();
  const visit = (node: TreeNode): void => {
    if (node.feature && node.children.length > 0) ids.add(node.id);
    node.children.forEach(visit);
  };
  visit(root);
  return ids;
}

/** The nodes from the root to each of the ids, with the ids. */
export function pathsTo(root: TreeNode, ids: ReadonlySet<string>): Set<string> {
  const result = new Set<string>();
  const visit = (node: TreeNode): boolean => {
    let found = ids.has(node.id);
    for (const child of node.children) if (visit(child)) found = true;
    if (found) result.add(node.id);
    return found;
  };
  visit(root);
  return result;
}

/** The set without the ids. */
export function without(collapsed: ReadonlySet<string>, ids: Iterable<string>): Set<string> {
  const result = new Set(collapsed);
  for (const id of ids) result.delete(id);
  return result;
}

/** The set with the id when it was not in it, else without the id. */
export function toggle(collapsed: ReadonlySet<string>, id: string): Set<string> {
  const result = new Set(collapsed);
  if (!result.delete(id)) result.add(id);
  return result;
}

function countBelow(node: TreeNode): number {
  return node.children.reduce((sum, child) => sum + 1 + countBelow(child), 0);
}
