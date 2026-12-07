import type { Feature, TreeNode, UnreachedFile } from './code-map-schema.ts';
import { findFeatureNodes, indexNodes } from './find-feature-branch.ts';

// The two lists of the files of a feature (S47): the page shows them in the panel, and the card of a feature for a
// coding agent tells them (S68a). No `node:` modules: the page and the server use this file.

/** The modules of a feature on the page (S47): the two lists together are its `modules`. */
export interface FeatureModules {
  /** The modules that only this feature (with the features below it) includes. Absent: none. */
  ownModules?: readonly string[] | undefined;
  /** The modules that other code includes too, or that the feature only runs. Absent: none. */
  otherModules?: readonly string[] | undefined;
}

/**
 * The features of the page with their modules in two lists (S47). A module is only in a feature when
 * the feature has code in it, and no code outside the feature and the features below it is in the
 * module or calls a function of it. A function without code (`isAbstract`: an interface member) is not
 * code: other code can implement it. Only a direct call counts: else each caller of a feature includes
 * all of its modules. A call of the feature itself (its node or a part) does not count. The map has the
 * calls, not the imports: a constant that other code takes from a module is not a use of it.
 * `root` is the tree of the map, not the tree of the page.
 */
export function splitFeatureModules<Item extends Pick<Feature, 'nodes' | 'modules'>>(
  root: TreeNode,
  unreached: readonly UnreachedFile[],
  features: readonly Item[],
): (Item & FeatureModules)[] {
  const tree = indexNodes(root);
  const nodesByFile = groupNodesByFile(tree.nodeById.values(), unreached);
  return features.map((feature) => {
    // The shared code behind a `repeat` node is not necessary here.
    const featureNodes = findFeatureNodes(tree, feature);
    const startNodes = new Set(feature.nodes);
    const isOwnModule = (file: string): boolean => {
      const nodes = nodesByFile.get(file) ?? [];
      const hasCode = nodes.some((node) => node.mark === undefined && !node.isAbstract && featureNodes.has(node.id));
      const isCallOfFeature = (node: TreeNode): boolean => node.ref !== undefined && startNodes.has(node.ref);
      return hasCode && nodes.every((node) => featureNodes.has(node.id) || isCallOfFeature(node));
    };
    const ownModules = feature.modules.filter(isOwnModule);
    const otherModules = feature.modules.filter((file) => !ownModules.includes(file));
    return {
      ...feature,
      ...(ownModules.length > 0 && { ownModules }),
      ...(otherModules.length > 0 && { otherModules }),
    };
  });
}

/** The nodes of each file: in the tree, and in the functions that no code of the tree reaches. */
function groupNodesByFile(
  treeNodes: Iterable<TreeNode>,
  unreached: readonly UnreachedFile[],
): ReadonlyMap<string, readonly TreeNode[]> {
  const nodesByFile = new Map<string, TreeNode[]>();
  const addNode = (node: TreeNode): void => {
    const nodes = nodesByFile.get(node.file);
    if (nodes) nodes.push(node);
    else nodesByFile.set(node.file, [node]);
  };
  const addBranch = (node: TreeNode): void => {
    addNode(node);
    node.children.forEach(addBranch);
  };
  for (const node of treeNodes) addNode(node);
  for (const { nodes } of unreached) nodes.forEach(addBranch);
  return nodesByFile;
}
