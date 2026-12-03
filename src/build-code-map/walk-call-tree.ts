import type { TreeNode, UnreachedFile } from '../code-map-contract/code-map-schema.ts';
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
// The second walk (S40a) adds the functions that the code only names: a function in an object, a
// table or a condition, or a method that runs only through an interface. Each one goes below the
// first code that names it. The second walk starts after the first one, across the entry points: the
// tree of the calls stays as it is, and a call wins over a name.
// The functions that the two walks do not reach (the migrations, dead code) are next to the tree, by
// file (S40b): each one with its calls, as in the tree. Thus the result has each function of the list
// of the graph one time without a mark.

/** The tree from the entry points, and the functions that no code of the tree reaches. */
export interface CallTree {
  root: TreeNode;
  unreached: UnreachedFile[];
  /** The id of the node without a mark of each function of the tree and of `unreached`. */
  nodeIdByFunctionId: ReadonlyMap<string, string>;
}

/** A function that the walk expanded, its node, and the function whose branch holds it. */
interface ExpandedFunction {
  codeFunction: CodeFunction;
  node: TreeNode;
  above: ExpandedFunction | undefined;
  /** The files without branches that the function loads: the second walk reads their names. */
  emptyFiles: CodeFunction[];
}

export async function walkCallTree(graph: CallGraph, repoName: string): Promise<CallTree> {
  /** The id of the node that expanded each function. */
  const expandedNodeIds = new Map<string, string>();
  /** The id of the node of each function on the path from the root to the current node. */
  const pathNodeIds = new Map<string, string>();
  /** The functions of the files without branches. */
  const emptyFileIds = new Set<string>();
  /** The expanded functions, in the order of the walk. */
  const expandedFunctions: ExpandedFunction[] = [];
  /** The number of the expanded functions whose named functions are in the tree. */
  let checkedNameCount = 0;
  let nodeCount = 0;

  const createNode = (codeFunction: CodeFunction): TreeNode => ({
    id: `n${nodeCount++}`,
    name: codeFunction.name,
    kind: codeFunction.kind,
    file: codeFunction.file,
    line: codeFunction.line,
    ...(codeFunction.endLine !== undefined && { endLine: codeFunction.endLine }),
    ...(codeFunction.isAbstract ? { isAbstract: true } : {}),
    children: [],
  });

  const expandFunction = async (
    codeFunction: CodeFunction,
    node: TreeNode,
    above: ExpandedFunction | undefined,
  ): Promise<void> => {
    expandedNodeIds.set(codeFunction.id, node.id);
    pathNodeIds.set(codeFunction.id, node.id);
    const expanded: ExpandedFunction = { codeFunction, node, above, emptyFiles: [] };
    expandedFunctions.push(expanded);
    const addedCallees = new Set<string>();
    for (const callee of await graph.findCallees(codeFunction)) {
      if (addedCallees.has(callee.id)) continue;
      addedCallees.add(callee.id);
      if (emptyFileIds.has(callee.id)) {
        expanded.emptyFiles.push(callee);
        continue;
      }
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
        await expandFunction(callee, child, expanded);
        if (callee.kind === 'file' && child.children.length === 0) {
          node.children.pop();
          expandedNodeIds.delete(callee.id);
          expandedFunctions.pop();
          emptyFileIds.add(callee.id);
          expanded.emptyFiles.push(callee);
        }
      }
    }
    pathNodeIds.delete(codeFunction.id);
  };

  /** Adds the functions that an expanded function names, and that no branch has. */
  const addNamedFunctions = async (expanded: ExpandedFunction): Promise<void> => {
    const { codeFunction, node, emptyFiles } = expanded;
    const namedFunctions = await graph.findNamedFunctions(codeFunction);
    pathNodeIds.clear();
    for (let current: ExpandedFunction | undefined = expanded; current; current = current.above)
      pathNodeIds.set(current.codeFunction.id, current.node.id);
    // A file without branches stays in `emptyFileIds`: its node can be empty after the second walk
    // too, thus no mark can point to it.
    for (const callee of [...emptyFiles, ...namedFunctions]) {
      if (expandedNodeIds.has(callee.id)) continue;
      const child = createNode(callee);
      node.children.push(child);
      await expandFunction(callee, child, expanded);
    }
  };

  const addAllNamedFunctions = async (): Promise<void> => {
    // The list grows during the loop: the added functions come after all of the functions of the
    // first walk, thus the code of the first walk names its functions first.
    for (; checkedNameCount < expandedFunctions.length; checkedNameCount++) {
      const expanded = expandedFunctions[checkedNameCount];
      if (expanded) await addNamedFunctions(expanded);
    }
  };

  /** The functions that no branch has, by file. A function below another one of them comes one time only. */
  const findUnreachedFiles = async (): Promise<UnreachedFile[]> => {
    const nodesByFile = new Map<string, TreeNode[]>();
    for (const codeFunction of await graph.listFunctions()) {
      if (expandedNodeIds.has(codeFunction.id)) continue;
      const node = createNode(codeFunction);
      nodesByFile.set(codeFunction.file, [...(nodesByFile.get(codeFunction.file) ?? []), node]);
      pathNodeIds.clear();
      await expandFunction(codeFunction, node, undefined);
      await addAllNamedFunctions();
    }
    return [...nodesByFile].map(([file, nodes]) => ({ file, nodes }));
  };

  const removeEmptyFiles = (): void => {
    // The last file comes first: a file can hold only other files without branches.
    for (const { codeFunction, node, above } of expandedFunctions.toReversed()) {
      if (codeFunction.kind !== 'file' || node.children.length > 0 || !above) continue;
      above.node.children.splice(above.node.children.indexOf(node), 1);
    }
  };

  const addOtherFunctions = async (root: TreeNode): Promise<CallTree> => {
    await addAllNamedFunctions();
    const unreached = await findUnreachedFiles();
    removeEmptyFiles();
    return { root, unreached, nodeIdByFunctionId: expandedNodeIds };
  };

  const [onlyRoot] = graph.roots;
  if (graph.roots.length === 1 && onlyRoot) {
    const root = createNode(onlyRoot);
    await expandFunction(onlyRoot, root, undefined);
    return addOtherFunctions(root);
  }
  const repoNode: TreeNode = { id: `n${nodeCount++}`, name: repoName, kind: 'repo', file: '.', line: 1, children: [] };
  for (const entryFunction of graph.roots) {
    const entryNode = createNode(entryFunction);
    repoNode.children.push(entryNode);
    // An entry point stays in the tree also without branches: the map tells each entry point.
    const firstNodeId = expandedNodeIds.get(entryFunction.id);
    if (firstNodeId === undefined) {
      await expandFunction(entryFunction, entryNode, undefined);
    } else {
      entryNode.mark = 'repeat';
      entryNode.ref = firstNodeId;
    }
  }
  return addOtherFunctions(repoNode);
}
