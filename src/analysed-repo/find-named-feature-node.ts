import type { TreeNode } from '../code-map-contract/code-map-schema.ts';
import type { NamedFeature } from './feature-file-schema.ts';

/**
 * The node that an entry of the feature file points to: the first one in the order of the tree.
 * With `line`, only a node on that line counts. A marked node is not a match: another node expands it.
 * The engine uses it to add the named features, and the namer uses it to find the entry of a feature.
 */
export function findNamedFeatureNode(node: TreeNode, namedFeature: NamedFeature): TreeNode | undefined {
  const isNameMatch =
    namedFeature.function === undefined
      ? node.kind === 'file'
      : node.kind !== 'file' && node.name === namedFeature.function;
  const isLineMatch = namedFeature.line === undefined || node.line === namedFeature.line;
  if (!node.mark && node.file === namedFeature.file && isNameMatch && isLineMatch) return node;
  for (const child of node.children) {
    const found = findNamedFeatureNode(child, namedFeature);
    if (found) return found;
  }
  return undefined;
}
