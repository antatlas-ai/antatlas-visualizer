import { collectFeatures } from '../../src/build-code-map/collect-features.ts';
import type { NodeFeature } from '../../src/build-code-map/find-features.ts';
import type { Feature, TreeNode } from '../../src/code-map-contract/code-map-schema.ts';

// A test writes the feature of a node next to the node: then a small tree with its features fits
// into a few lines. The map keeps the features in a list next to the tree (S15): the code under test
// reads only that list. The field `feature` of a test node is data of the test only.

/** A node of a test tree: a tree node that can have its feature. */
export interface FeatureTreeNode extends TreeNode {
  feature?: NodeFeature;
  children: FeatureTreeNode[];
}

/** The features of a test tree by the id of the feature node, as `findFeatures` gives them. */
export function findTestFeatures(root: FeatureTreeNode): Map<string, NodeFeature> {
  const featureByNodeId = new Map<string, NodeFeature>();
  const visit = (node: FeatureTreeNode): void => {
    if (node.feature) featureByNodeId.set(node.id, node.feature);
    node.children.forEach(visit);
  };
  visit(root);
  return featureByNodeId;
}

/** The list of the features of a test tree, as the map has it. */
export function collectTestFeatures(root: FeatureTreeNode): Feature[] {
  return collectFeatures(root, findTestFeatures(root));
}
