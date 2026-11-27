import type { Feature, TreeNode } from '../map/code-map.ts';
import { findFeatureBranch, listFeatureModules } from './feature-branch.ts';

// The list of the features of the map (S15): one entry for each node with a feature, in the order
// of the tree. A feature holds its node, its parts and the nodes below them. Thus the parent of a
// feature is the nearest feature above it, also through a part: the entry loads
// `src/namer/main.ts` (a feature), and the actions of the namer are below the call `runNamer` (a
// part of that feature). The namer finds its groups with the same rule.

/** The features of the tree, in the order of the tree. */
export function collectFeatures(root: TreeNode): Feature[] {
  const features: Feature[] = [];
  /** `holderId` — the id of the feature that holds `node`, or `undefined` when no feature holds it. */
  const visit = (node: TreeNode, holderId: string | undefined): void => {
    if (node.feature) {
      const { name, source, description, parts = [] } = node.feature;
      features.push({
        id: node.id,
        name,
        source,
        ...(description === undefined ? {} : { description }),
        nodes: [node.id, ...parts],
        ...(holderId === undefined ? {} : { parent: holderId }),
        modules: listFeatureModules(root, findFeatureBranch(root, node.id)),
      });
    }
    const holderOfChildren = node.feature ? node.id : holderId;
    // A part of a feature is a sibling of the feature node: the feature holds it.
    const featureIdOfPart = new Map<string, string>();
    for (const child of node.children) {
      for (const partId of child.feature?.parts ?? []) featureIdOfPart.set(partId, child.id);
    }
    for (const child of node.children) visit(child, featureIdOfPart.get(child.id) ?? holderOfChildren);
  };
  visit(root, undefined);
  return features;
}
