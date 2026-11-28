import type { Feature, TreeNode } from '../code-map-contract/code-map-schema.ts';
import { findFeatureBranch, indexNodes, listFeatureModules } from '../code-map-contract/find-feature-branch.ts';
import type { NodeFeature } from './find-features.ts';

// The list of the features of the map (S15): one entry for each feature that `findFeatures` found,
// in the order of the tree. A feature holds its node, its parts and the nodes below them. Thus the
// parent of a feature is the nearest feature above it, also through a part: the entry loads
// `src/name-and-describe-features/index.ts` (a feature), and the actions of the namer are below the
// call `runNamer` (a part of that feature).

/** The features of the tree, in the order of the tree. */
export function collectFeatures(root: TreeNode, featureByNodeId: ReadonlyMap<string, NodeFeature>): Feature[] {
  const features: Feature[] = [];
  const tree = indexNodes(root);
  /** `holderId` — the id of the feature that holds `node`, or `undefined` when no feature holds it. */
  const visit = (node: TreeNode, holderId: string | undefined): void => {
    const nodeFeature = featureByNodeId.get(node.id);
    if (nodeFeature) {
      const { name, source, description, parts = [] } = nodeFeature;
      const nodes = [node.id, ...parts];
      features.push({
        id: node.id,
        name,
        source,
        ...(description === undefined ? {} : { description }),
        nodes,
        ...(holderId === undefined ? {} : { parent: holderId }),
        modules: listFeatureModules(tree, findFeatureBranch(tree, { nodes })),
      });
    }
    const holderOfChildren = nodeFeature ? node.id : holderId;
    // A part of a feature is a sibling of the feature node: the feature holds it.
    const featureIdOfPart = new Map<string, string>();
    for (const child of node.children) {
      for (const partId of featureByNodeId.get(child.id)?.parts ?? []) featureIdOfPart.set(partId, child.id);
    }
    for (const child of node.children) visit(child, featureIdOfPart.get(child.id) ?? holderOfChildren);
  };
  visit(root, undefined);
  return features;
}
