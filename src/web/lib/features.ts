import type { FeatureSource, TreeNode } from '../../shared/map.ts';

/** One line of the feature list. */
export interface FeatureItem {
  /** The id of the node at the top of the feature. */
  nodeId: string;
  /** The names of the features from the top: `['user', 'login']`. */
  path: string[];
  /** The name of the node at the top of the feature, for example `UserController.login`. */
  node: string;
  /** The file and the line of the node at the top of the feature: `controllers/user.js:10`. */
  where: string;
  source: FeatureSource;
  /** What the feature does (from the feature file). */
  description?: string | undefined;
}

/** All of the features of the tree, in the order of the tree. */
export function listFeatures(root: TreeNode): FeatureItem[] {
  const items: FeatureItem[] = [];
  const visit = (node: TreeNode, path: string[]): void => {
    const here = node.feature ? [...path, node.feature.name] : path;
    if (node.feature) {
      items.push({
        nodeId: node.id,
        path: here,
        node: node.name,
        where: node.kind === 'file' ? node.file : `${node.file}:${node.line}`,
        source: node.feature.source,
        description: node.feature.description,
      });
    }
    for (const child of node.children) visit(child, here);
  };
  visit(root, []);
  return items;
}

/** The text of a feature in the list and in the search field. */
export function featureLabel(item: FeatureItem): string {
  return item.path.join(' › ');
}

/** The features whose label or node name has the query in it. Case does not matter. */
export function filterFeatures(items: readonly FeatureItem[], query: string): FeatureItem[] {
  const text = query.trim().toLowerCase();
  if (text === '') return [...items];
  return items.filter(
    (item) => featureLabel(item).toLowerCase().includes(text) || item.node.toLowerCase().includes(text),
  );
}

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
