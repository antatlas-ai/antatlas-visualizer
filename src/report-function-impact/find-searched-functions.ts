import type { CodeMap, TreeNode } from '../code-map-contract/code-map-schema.ts';
import { toFunctionKey } from '../code-map-contract/find-function-at-line.ts';

// From the names that a coding agent searched for to the functions of the map (S63a). An agent that searches for the
// name of a function wants its callers: the map knows them.

/**
 * The keys (`toFunctionKey`) of the functions of the map whose name is a searched name, or whose last part after `.`
 * is a searched name: `TypeScriptCallGraph.findCallees` for `findCallees`. The functions are the same nodes as for
 * `findEditedFunctions`: the nodes of the kind `function` or `method` without a mark and with `endLine`, in the tree
 * and in `unreached`. The keys are in the order of the map: the tree first, then `unreached`.
 */
export function findSearchedFunctions(
  { root, unreached = [] }: Pick<CodeMap, 'root' | 'unreached'>,
  names: readonly string[],
): Set<string> {
  const searchedNames = new Set(names);
  const functionKeys = new Set<string>();
  const visit = (node: TreeNode): void => {
    const isFunction = node.kind === 'function' || node.kind === 'method';
    if (isFunction && node.mark === undefined && node.endLine !== undefined && hasSearchedName(node, searchedNames)) {
      functionKeys.add(toFunctionKey(node));
    }
    node.children.forEach(visit);
  };
  visit(root);
  for (const unreachedFile of unreached) unreachedFile.nodes.forEach(visit);
  return functionKeys;
}

/** True when the name of the node, or its last part after `.`, is a searched name. */
function hasSearchedName({ name }: Pick<TreeNode, 'name'>, searchedNames: ReadonlySet<string>): boolean {
  return searchedNames.has(name) || searchedNames.has(name.slice(name.lastIndexOf('.') + 1));
}
