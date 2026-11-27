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
