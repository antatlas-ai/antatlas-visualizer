import type { Feature, TreeNode } from '../../../code-map-contract/code-map-schema.ts';
import type { FeatureModules } from '../../../code-map-contract/split-feature-modules.ts';
import type { FeatureTests } from './add-feature-tests.ts';
import type { FeatureEdits } from './find-edited-features.ts';

/** One line of the feature list: a feature of the map and the text that the page shows for it. */
export interface FeatureListItem extends Feature, FeatureEdits, FeatureTests, FeatureModules {
  /** The names of the features from the top, through `parent`: `['user', 'login']`. */
  namePath: string[];
  /** The name of the node at the top of the feature, for example `UserController.login`. */
  nodeName: string;
  /** The file and the line of the node at the top of the feature: `controllers/user.js:10`. */
  location: string;
}

/** The marks of an item of the map that the page shows as words: a feature, or «Not reached». */
export type MarkedItem = Pick<FeatureListItem, 'change' | 'isStale' | 'editedFiles' | 'tests' | 'testCount'>;

/**
 * An item of the map with a tooltip: a feature, «Not reached» with edits (S39a), or a station of «Code calls».
 * `testNames` are the test files of the function of a station of «Code calls» (S73).
 */
export type TooltipItem = MarkedItem &
  Pick<FeatureListItem, 'id' | 'name' | 'namePath' | 'description' | 'outsideFiles'> & {
    testNames?: readonly string[] | undefined;
  };

/** The features of the map, in the order of the tree, with the path of their names. */
export function listFeatures(root: TreeNode, features: readonly Feature[]): FeatureListItem[] {
  const nodeById = new Map<string, TreeNode>();
  const indexNode = (node: TreeNode): void => {
    nodeById.set(node.id, node);
    node.children.forEach(indexNode);
  };
  indexNode(root);
  const featureById = new Map(features.map((feature) => [feature.id, feature]));
  const findNamePath = (feature: Feature): string[] => {
    const parent = feature.parent === undefined ? undefined : featureById.get(feature.parent);
    return parent ? [...findNamePath(parent), feature.name] : [feature.name];
  };
  return features.map((feature) => {
    const node = nodeById.get(feature.id);
    return {
      ...feature,
      namePath: findNamePath(feature),
      nodeName: node?.name ?? feature.name,
      location: !node ? '' : node.kind === 'file' ? node.file : `${node.file}:${node.line}`,
    };
  });
}

/** The text of a feature in the list and in the search field. */
export function formatFeaturePath(item: FeatureListItem): string {
  return item.namePath.join(' › ');
}

/** The features whose label, node name or file has the query in it. Case does not matter. */
export function filterFeatures(items: readonly FeatureListItem[], query: string): FeatureListItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery === '') return [...items];
  return items.filter((item) =>
    [formatFeaturePath(item), item.nodeName, item.location].some((text) =>
      text.toLowerCase().includes(normalizedQuery),
    ),
  );
}

/** The first part of the text that is equal to the query, as the search finds it. */
export function findMatchRange(text: string, query: string): { start: number; end: number } | undefined {
  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery === '') return undefined;
  const start = text.toLowerCase().indexOf(normalizedQuery);
  return start < 0 ? undefined : { start, end: start + normalizedQuery.length };
}
