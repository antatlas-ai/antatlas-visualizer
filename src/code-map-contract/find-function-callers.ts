import type { TreeNode } from './code-map-schema.ts';
import type { NodeIndex } from './find-feature-branch.ts';
import { toFunctionKey } from './find-function-at-line.ts';

// The callers of a function (S56b): one rule for «who calls a function». The panel «Changes» of the page finds the
// features that call a changed function with it. No `node:` modules: the page and the server can use this file.
//
// A reference without a call (S40a) is also a call on the map: the code names the function in an object, a table or
// a condition, and the map puts the function below that code. The map has such an edge only from the first code that
// names the function, and only when no call reaches the function.

/** One call of a function on the map. */
export interface FunctionCall {
  /** The key of the called function (`toFunctionKey`): the file, the first line and the name. */
  functionKey: string;
  /** The node of the function: the expanded node, a `repeat` node or a `recursion` node. */
  call: TreeNode;
  /** The parent of `call`. A node of a file is the top-level code of the file. */
  caller: TreeNode;
}

/**
 * Each call of the functions with these keys, in the order of the tree: one pass over the index. A node of a file
 * is never a call: it is not a function. The query reads only the index that it gets: `indexNodes(root)` does not
 * hold the functions of `unreached`.
 */
export function findFunctionCallers(index: NodeIndex, functionKeys: ReadonlySet<string>): FunctionCall[] {
  const calls: FunctionCall[] = [];
  for (const call of index.nodeById.values()) {
    if (call.kind !== 'function' && call.kind !== 'method') continue;
    const functionKey = toFunctionKey(call);
    const caller = index.parentById.get(call.id);
    if (caller && functionKeys.has(functionKey)) calls.push({ functionKey, call, caller });
  }
  return calls;
}
