import type { TreeNode } from '../shared/map.ts';

// The branch of a feature: the path from the entry point, the nodes below the feature, the code
// that the feature also runs through a `repeat` node, and the modules that it touches. The page
// highlights the branch. These rules do not depend on the page, so the namer and the AI agent can
// use them too.

/** The nodes to highlight for a feature. */
export interface FeatureHighlight {
  /** The path from the entry point to the feature, and all of the nodes below the feature. */
  lit: Set<string>;
  /** The feature node and all of the nodes below it: a part of `lit`. */
  below: Set<string>;
  /**
   * Code that the feature also runs, which another branch expands: the target of each `repeat` node
   * below the feature, and the nodes below that target.
   */
  shared: Set<string>;
}

export function highlightOf(root: TreeNode, nodeId: string): FeatureHighlight {
  const byId = new Map<string, TreeNode>();
  const index = (node: TreeNode): void => {
    byId.set(node.id, node);
    node.children.forEach(index);
  };
  index(root);
  const lit = new Set<string>();
  const below = new Set<string>();
  const shared = new Set<string>();
  const path = pathTo(root, nodeId);
  if (!path) return { lit, below, shared };
  const refs: string[] = [];
  const collect = (node: TreeNode, into: Set<string>): void => {
    into.add(node.id);
    if (node.mark === 'repeat' && node.ref) refs.push(node.ref);
    for (const child of node.children) collect(child, into);
  };
  collect(path[path.length - 1] as TreeNode, below);
  for (const node of path) lit.add(node.id);
  for (const id of below) lit.add(id);
  // A target can have more `repeat` nodes below it: follow them too, one time each.
  for (let ref = refs.pop(); ref !== undefined; ref = refs.pop()) {
    const target = byId.get(ref);
    if (target && !lit.has(ref) && !shared.has(ref)) collect(target, shared);
  }
  for (const id of lit) shared.delete(id);
  return { lit, below, shared };
}

/**
 * The modules that a feature touches: the files of the nodes below the feature and of the shared
 * code that it runs, each file one time, in alphabetical order. The path from the entry point to the
 * feature is not in the list: it is the code that calls the feature.
 */
export function modulesOf(root: TreeNode, { below, shared }: FeatureHighlight): string[] {
  const files = new Set<string>();
  const visit = (node: TreeNode): void => {
    if (below.has(node.id) || shared.has(node.id)) files.add(node.file);
    node.children.forEach(visit);
  };
  visit(root);
  return [...files].sort();
}

/** The nodes from the root to the node with the id, or `undefined` when no node has the id. */
function pathTo(node: TreeNode, id: string): TreeNode[] | undefined {
  if (node.id === id) return [node];
  for (const child of node.children) {
    const found = pathTo(child, id);
    if (found) return [node, ...found];
  }
  return undefined;
}
