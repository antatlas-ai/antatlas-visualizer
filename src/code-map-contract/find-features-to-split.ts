import type { CodeMap, Feature, TreeNode } from './code-map-schema.ts';
import { findFeatureBranch, findFeaturesBelow, indexNodes, type NodeIndex } from './find-feature-branch.ts';

// A large feature is hard to read: one box holds much code (S32). The engine finds the features only
// from the names of the code, thus it does not find the parts of a React page or of a large module.
// The namer then asks the model to choose the sub-features. The update of the map uses the same
// rule: it runs the namer when a feature needs a split. The rule has no limit of depth (S34): a
// sub-feature with much code of its own gets its sub-features too.

/** The fewest functions of its own that a feature has when the namer splits it (S34). */
export const MIN_FUNCTIONS_TO_SPLIT = 10;

/**
 * The number of the functions with code in the branch of a feature, without the branches of the
 * features below it. These nodes do not count: the load of a file (it holds only top-level code), a
 * node with a mark (`repeat`, `recursion`: another node expands its function) and a function without
 * code (`isAbstract`).
 */
export function countOwnFunctions(index: NodeIndex, features: readonly Feature[], feature: Feature): number {
  return [...findOwnFeatureNodes(index, features, feature)].filter((id) => {
    const node = index.nodeById.get(id);
    return node !== undefined && isFunctionWithCode(node);
  }).length;
}

/** The ids of the nodes of the branch of a feature, without the branches of the features below it. */
export function findOwnFeatureNodes(index: NodeIndex, features: readonly Feature[], feature: Feature): Set<string> {
  const featureById = new Map(features.map((other) => [other.id, other]));
  const nodesBelow = new Set(
    [...findFeaturesBelow(features, feature.id)].flatMap((id) => featureById.get(id)?.nodes ?? []),
  );
  return findFeatureBranch(index, feature, nodesBelow).featureNodes;
}

/**
 * The features with `MIN_FUNCTIONS_TO_SPLIT` functions of their own or more, in the order of the
 * list. A feature that has features below it is in the list too when the rest of its code is large:
 * the namer then adds sub-features in that rest. After a split, a large sub-feature is in this list
 * too: the next round of the namer splits it.
 */
export function findFeaturesToSplit(map: Pick<CodeMap, 'root' | 'features'>): Feature[] {
  const index = indexNodes(map.root);
  return map.features.filter((feature) => countOwnFunctions(index, map.features, feature) >= MIN_FUNCTIONS_TO_SPLIT);
}

/** A function or a method with code: no mark (another node expands a marked one) and not `isAbstract`. */
export function isFunctionWithCode(node: TreeNode): boolean {
  return (node.kind === 'function' || node.kind === 'method') && node.mark === undefined && !node.isAbstract;
}
