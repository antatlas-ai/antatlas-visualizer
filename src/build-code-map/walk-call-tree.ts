import type { TreeNode } from '../code-map-contract/code-map-schema.ts';
import type { CallGraph, CodeFunction } from './read-call-graph/language.ts';

// Builds the tree of the code workflow: from the root of the graph down to the deepest function.
// The engine expands each function one time. Other nodes of the same function get a mark:
// - `recursion` when the function is already on the path from the root;
// - `repeat` when another branch expanded the function.
// Thus the size of the tree stays linear in the number of calls.
// A file (the load of a module) without branches is not in the tree: most modules only declare
// functions, and an empty node for each import is noise.
export async function walkCallTree(graph: CallGraph): Promise<TreeNode> {
  /** The id of the node that expanded each function. */
  const expandedNodeIds = new Map<string, string>();
  /** The id of the node of each function on the path from the root to the current node. */
  const pathNodeIds = new Map<string, string>();
  /** The functions of the files without branches. */
  const emptyFileIds = new Set<string>();
  let nodeCount = 0;

  const createNode = (codeFunction: CodeFunction): TreeNode => ({
    id: `n${nodeCount++}`,
    name: codeFunction.name,
    kind: codeFunction.kind,
    file: codeFunction.file,
    line: codeFunction.line,
    ...(codeFunction.isAbstract ? { isAbstract: true } : {}),
    children: [],
  });

  const expandFunction = async (codeFunction: CodeFunction, node: TreeNode): Promise<void> => {
    expandedNodeIds.set(codeFunction.id, node.id);
    pathNodeIds.set(codeFunction.id, node.id);
    const addedCallees = new Set<string>();
    for (const callee of await graph.findCallees(codeFunction)) {
      if (addedCallees.has(callee.id) || emptyFileIds.has(callee.id)) continue;
      addedCallees.add(callee.id);
      const child = createNode(callee);
      node.children.push(child);
      const ancestorNodeId = pathNodeIds.get(callee.id);
      const firstNodeId = expandedNodeIds.get(callee.id);
      if (ancestorNodeId !== undefined) {
        child.mark = 'recursion';
        child.ref = ancestorNodeId;
      } else if (firstNodeId !== undefined) {
        child.mark = 'repeat';
        child.ref = firstNodeId;
      } else {
        await expandFunction(callee, child);
        if (callee.kind === 'file' && child.children.length === 0) {
          node.children.pop();
          expandedNodeIds.delete(callee.id);
          emptyFileIds.add(callee.id);
        }
      }
    }
    pathNodeIds.delete(codeFunction.id);
  };

  const root = createNode(graph.root);
  await expandFunction(graph.root, root);
  return root;
}
