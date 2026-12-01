import type { TreeNode } from '../code-map-contract/code-map-schema.ts';
import type { CallGraph, CodeFunction } from './read-call-graph/language.ts';

// Builds the tree of the code workflow: from the entry points of the graph down to the deepest
// function. With one entry point, its node is the root. With more than one, the root is a node
// `repo` with the name of the repo, and each entry point is a child of it (S28b).
// The engine expands each function one time, also across the entry points: the code that two
// entry points share expands in the first one. Other nodes of the same function get a mark:
// - `recursion` when the function is already on the path from the root;
// - `repeat` when another branch expanded the function.
// Thus the size of the tree stays linear in the number of calls.
// A file (the load of a module) without branches is not in the tree: most modules only declare
// functions, and an empty node for each import is noise.
export async function walkCallTree(graph: CallGraph, repoName: string): Promise<TreeNode> {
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

  const [onlyRoot] = graph.roots;
  if (graph.roots.length === 1 && onlyRoot) {
    const root = createNode(onlyRoot);
    await expandFunction(onlyRoot, root);
    return root;
  }
  const repoNode: TreeNode = { id: `n${nodeCount++}`, name: repoName, kind: 'repo', file: '.', line: 1, children: [] };
  for (const entryFunction of graph.roots) {
    const entryNode = createNode(entryFunction);
    repoNode.children.push(entryNode);
    // An entry point stays in the tree also without branches: the map tells each entry point.
    const firstNodeId = expandedNodeIds.get(entryFunction.id);
    if (firstNodeId === undefined) {
      await expandFunction(entryFunction, entryNode);
    } else {
      entryNode.mark = 'repeat';
      entryNode.ref = firstNodeId;
    }
  }
  return repoNode;
}
