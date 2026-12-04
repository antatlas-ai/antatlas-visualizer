import type { CodeMap, TreeNode } from '../code-map-contract/code-map-schema.ts';
import { findInnermostFunctions, toFunctionKey } from '../code-map-contract/find-function-at-line.ts';
import { type DiffPartRange, shiftFunctionRanges } from '../code-map-contract/shift-function-ranges.ts';

// From the edited lines of a file in the working tree to the functions of the map (S58b). The map tells the lines at
// the commit of the map, and the parts of the diff from that commit tell how the uncommitted edits moved them.

/** The functions of the map that hold the edited lines, and the edited lines that no function of the map holds. */
export interface EditedFunctions {
  /**
   * The keys of the edited functions: `toFunctionKey` with the lines of the map. They are in the order of the map: the
   * order of the first node of each key.
   */
  functionKeys: Set<string>;
  /** The edited lines that no function of the map holds: new code since the map, or top-level code. In line order. */
  newCodeLines: number[];
}

/**
 * The innermost functions of the map that hold each edited line now. `editedLines` are the lines of the file in the
 * working tree, and `parts` are the parts of the diff between the commit of the map and the working tree. Each line
 * alone, as in `findChangedFunctions` (S52): two or more functions with the same current range give all of their keys.
 * A file that is not on the map, or a map without `endLine` (before S52), gives no function: each line is new code.
 * `removalPoints` are the lines before the removals of an edit (qa of S60a). As in `findChangedFunctions`, a removal
 * belongs to the innermost function that holds the line before it and the line after it. Else it is outside each
 * function: it is not new code, and the function just above it did not change.
 */
export function findEditedFunctions(
  map: Pick<CodeMap, 'root' | 'unreached'>,
  file: string,
  editedLines: readonly number[],
  parts: readonly DiffPartRange[],
  removalPoints: readonly number[] = [],
): EditedFunctions {
  const functions = listFileFunctions(map, file);
  /** The original node of the map for each copy with the current lines. */
  const originalByCurrent = new Map<TreeNode, TreeNode>();
  for (const { node, current } of shiftFunctionRanges(functions, parts)) {
    if (current) originalByCurrent.set({ ...node, line: current.line, endLine: current.endLine }, node);
  }
  const currentFunctions = [...originalByCurrent.keys()];
  const editedKeys = new Set<string>();
  const newCodeLines: number[] = [];
  for (const line of [...new Set(editedLines)].sort((first, second) => first - second)) {
    const holders = findInnermostFunctions(currentFunctions, line, line);
    if (holders.length === 0) newCodeLines.push(line);
    for (const holder of holders) editedKeys.add(toFunctionKey(originalByCurrent.get(holder) ?? holder));
  }
  for (const point of removalPoints) {
    for (const holder of findInnermostFunctions(currentFunctions, point, point + 1)) {
      editedKeys.add(toFunctionKey(originalByCurrent.get(holder) ?? holder));
    }
  }
  // Each key at the first node of the map with the key, also when only a later node with the key holds an edit (qa of
  // S58b): `findFunctionImpact` gives the first item of the key at that node too.
  const functionKeys = new Set(functions.map(toFunctionKey).filter((key) => editedKeys.has(key)));
  return { functionKeys, newCodeLines };
}

/**
 * The functions of one file in the order of the map, the tree first and then `unreached`: the nodes of the kind
 * `function` or `method` without a mark and with `endLine`, one for each id of a node. Not `listFunctionsByFile`: it
 * keeps one node for each key, and a getter and a setter with one key and other lines then lose a range.
 */
function listFileFunctions({ root, unreached = [] }: Pick<CodeMap, 'root' | 'unreached'>, file: string): TreeNode[] {
  const functionById = new Map<string, TreeNode>();
  const visit = (node: TreeNode): void => {
    const isFunction = node.kind === 'function' || node.kind === 'method';
    if (isFunction && node.mark === undefined && node.endLine !== undefined && node.file === file) {
      if (!functionById.has(node.id)) functionById.set(node.id, node);
    }
    node.children.forEach(visit);
  };
  visit(root);
  for (const unreachedFile of unreached) unreachedFile.nodes.forEach(visit);
  return [...functionById.values()];
}
