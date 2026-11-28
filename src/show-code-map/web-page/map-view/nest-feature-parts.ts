import type { Feature, TreeNode } from '../../../code-map-contract/code-map-schema.ts';
import {
  type FeatureBranch,
  findFeatureBranch,
  type NodeIndex,
} from '../../../code-map-contract/find-feature-branch.ts';

// The page draws one box for each feature. In the map, a feature on the load of a module has parts:
// the calls of the parent into that module, for example `runNamer` next to the load of
// `src/name-and-describe-features/index.ts`. A part is a sibling of the feature node, because the
// parent calls it. Thus the page moves each part below the box of its feature. The map does not change.

/**
 * A copy of the tree in which each part of a feature is a child of the feature node, after the
 * children of that node. The function does not change the tree.
 */
export function nestFeatureParts(root: TreeNode, features: readonly Pick<Feature, 'nodes'>[]): TreeNode {
  const partIdsByFeatureId = new Map<string, string[]>();
  for (const [featureId, ...partIds] of features.map((feature) => feature.nodes)) {
    if (featureId !== undefined && partIds.length > 0) partIdsByFeatureId.set(featureId, partIds);
  }
  if (partIdsByFeatureId.size === 0) return root;
  const nest = (node: TreeNode): TreeNode => {
    const childById = new Map(node.children.map((child) => [child.id, child]));
    const findParts = (child: TreeNode): TreeNode[] =>
      (partIdsByFeatureId.get(child.id) ?? []).flatMap((id) => childById.get(id) ?? []);
    const movedIds = new Set(node.children.flatMap(findParts).map((part) => part.id));
    const children = node.children
      .filter((child) => !movedIds.has(child.id))
      .map((child) => {
        const nested = nest(child);
        const parts = findParts(child).map(nest);
        return parts.length === 0 ? nested : { ...nested, children: [...nested.children, ...parts] };
      });
    return { ...node, children };
  };
  return nest(root);
}

/**
 * The branch of a feature on the page. The tree of the map gives the nodes of the feature and the
 * shared code. In the nested tree, the load of a module also holds its parts: a `repeat` node of that
 * load would add the calls of another node to the shared code. The nested tree gives the path from
 * the entry point to the feature: the page shows and expands that path.
 */
export function findNestedFeatureBranch(
  mapIndex: NodeIndex,
  nestedIndex: NodeIndex,
  feature: Pick<Feature, 'nodes'>,
): FeatureBranch {
  const { featureNodes, sharedNodes } = findFeatureBranch(mapIndex, feature);
  const highlighted = new Set(featureNodes);
  const [featureNodeId] = feature.nodes;
  const featureNode = featureNodeId === undefined ? undefined : nestedIndex.nodeById.get(featureNodeId);
  for (let node = featureNode; node; node = nestedIndex.parentById.get(node.id)) highlighted.add(node.id);
  for (const id of highlighted) sharedNodes.delete(id);
  return { highlighted, featureNodes, sharedNodes };
}
