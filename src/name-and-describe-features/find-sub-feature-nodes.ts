import { findNamedFeatureNode } from '../analysed-repo/find-named-feature-node.ts';
import type { TreeNode } from '../code-map-contract/code-map-schema.ts';
import type { FeatureGroup } from './find-feature-groups.ts';

// The nodes where a sub-feature of a large feature can start (S32). The model chooses from them. A
// sub-feature becomes a new entry of the feature file: the engine finds its node by the file, the
// name and the line of the entry, and makes a feature there. A feature that has sub-features gets new
// ones only in the rest of its code (S34).

/**
 * The nodes below the feature node and below its parts, in the order of the tree. These nodes do
 * not count:
 * - a node with a mark: another node expands its function;
 * - a function without code (`isAbstract`): it is never a feature;
 * - the load of a file: it holds only the top-level code of the module;
 * - a node that an entry of the feature file does not find (`findNamedFeatureNode`);
 * - a node of a smaller feature of the group, and the nodes below it: that code has its feature;
 * - a node above a node of a smaller feature: a new feature there changes the parent of that
 *   feature (S34). A new sub-feature of a feature with sub-features is only in the rest of its code.
 */
export function findSubFeatureNodes(root: TreeNode, group: FeatureGroup): TreeNode[] {
  const smallerFeatureNodeIds = new Set(
    group.features.filter((feature) => feature.id !== group.topFeature.id).flatMap((feature) => feature.nodes),
  );
  const nodesAboveFeatures = new Set<TreeNode>();
  const findNodesAboveFeatures = (node: TreeNode): boolean => {
    if (node.mark) return false;
    if (smallerFeatureNodeIds.has(node.id)) return true;
    let isAboveFeature = false;
    for (const child of node.children) if (findNodesAboveFeatures(child)) isAboveFeature = true;
    if (isAboveFeature) nodesAboveFeatures.add(node);
    return isAboveFeature;
  };
  const tops = [group.top, ...group.parts];
  tops.forEach(findNodesAboveFeatures);
  const nodes: TreeNode[] = [];
  const visit = (node: TreeNode): void => {
    if (node.mark || smallerFeatureNodeIds.has(node.id)) return;
    const isStart = node.kind !== 'file' && !node.isAbstract && !nodesAboveFeatures.has(node);
    if (isStart && isFoundByEntry(root, node)) nodes.push(node);
    node.children.forEach(visit);
  };
  for (const top of tops) top.children.forEach(visit);
  return nodes;
}

/**
 * True when the entry of the feature file with the file, the name and the line of the node finds
 * that node. An entry has the line only when another node has the same file and name: then the
 * line finds the correct one.
 */
function isFoundByEntry(root: TreeNode, node: TreeNode): boolean {
  const entry = { name: node.name, file: node.file, function: node.name, line: node.line };
  return findNamedFeatureNode(root, entry) === node;
}

/** True when one of the nodes is in the branch of another one: then it is not a sub-feature of the feature. */
export function hasNodeBelowAnother(nodes: readonly TreeNode[]): boolean {
  const ids = new Set(nodes.map((node) => node.id));
  const isBelow = (node: TreeNode): boolean => node.children.some((child) => ids.has(child.id) || isBelow(child));
  return nodes.some(isBelow);
}

/**
 * True when two of the nodes are not in the branch of each other: the model can then choose 2
 * sub-features from them. The nodes are in the order of the tree. Thus, when each node is below the
 * node before it, all of the nodes are on one path, and the check of these pairs is sufficient.
 */
export function hasSeparateNodes(nodes: readonly TreeNode[]): boolean {
  return nodes.some((node, index) => index > 0 && !hasNodeBelowAnother([nodes[index - 1] as TreeNode, node]));
}
