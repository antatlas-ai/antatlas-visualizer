import type { FeatureSource, TreeNode } from '../../map/code-map.ts';

/** One line of the feature list. */
export interface FeatureListItem {
  /** The id of the node at the top of the feature. */
  nodeId: string;
  /** The names of the features from the top: `['user', 'login']`. */
  namePath: string[];
  /** The name of the node at the top of the feature, for example `UserController.login`. */
  nodeName: string;
  /** The file and the line of the node at the top of the feature: `controllers/user.js:10`. */
  location: string;
  source: FeatureSource;
  /** What the feature does (from the feature file). */
  description?: string | undefined;
}

/** All of the features of the tree, in the order of the tree. */
export function listFeatures(root: TreeNode): FeatureListItem[] {
  const items: FeatureListItem[] = [];
  const visit = (node: TreeNode, parentNamePath: string[]): void => {
    const namePath = node.feature ? [...parentNamePath, node.feature.name] : parentNamePath;
    if (node.feature) {
      items.push({
        nodeId: node.id,
        namePath,
        nodeName: node.name,
        location: node.kind === 'file' ? node.file : `${node.file}:${node.line}`,
        source: node.feature.source,
        description: node.feature.description,
      });
    }
    for (const child of node.children) visit(child, namePath);
  };
  visit(root, []);
  return items;
}

/** The text of a feature in the list and in the search field. */
export function formatFeaturePath(item: FeatureListItem): string {
  return item.namePath.join(' › ');
}

/** The features whose label or node name has the query in it. Case does not matter. */
export function filterFeatures(items: readonly FeatureListItem[], query: string): FeatureListItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery === '') return [...items];
  return items.filter(
    (item) =>
      formatFeaturePath(item).toLowerCase().includes(normalizedQuery) ||
      item.nodeName.toLowerCase().includes(normalizedQuery),
  );
}
