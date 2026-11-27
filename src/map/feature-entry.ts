import type { NamedFeature } from '../shared/feature-file.ts';
import type { TreeNode } from '../shared/map.ts';

/**
 * The node that an entry of the feature file points to: the first one in the order of the tree.
 * With `line`, only a node on that line counts. A marked node is not a match: another node expands it.
 * The engine uses it to add the named features, and the namer uses it to find the entry of a feature.
 */
export function nodeOfEntry(node: TreeNode, entry: NamedFeature): TreeNode | undefined {
  const match =
    entry.function === undefined ? node.kind === 'file' : node.kind !== 'file' && node.name === entry.function;
  const line = entry.line === undefined || node.line === entry.line;
  if (!node.mark && node.file === entry.file && match && line) return node;
  for (const child of node.children) {
    const found = nodeOfEntry(child, entry);
    if (found) return found;
  }
  return undefined;
}
