import type { Feature, TreeNode } from '../../../code-map-contract/code-map-schema.ts';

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
