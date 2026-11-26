import type { TreeNode } from '../shared/map.ts';
import type { CallGraph, CodeFunction } from './language.ts';

// Builds the tree of the code workflow: from the root of the graph down to the deepest function.
// The engine expands each function one time. Other nodes of the same function get a mark:
// - `recursion` when the function is already on the path from the root;
// - `repeat` when another branch expanded the function.
// Thus the size of the tree stays linear in the number of calls.
// A file (the load of a module) without branches is not in the tree: most modules only declare
// functions, and an empty node for each import is noise.
export async function walkCallTree(graph: CallGraph): Promise<TreeNode> {
  const expanded = new Map<string, string>();
  const onPath = new Map<string, string>();
  const emptyFiles = new Set<string>();
  let count = 0;

  const toNode = (fn: CodeFunction): TreeNode => ({
    id: `n${count++}`,
    name: fn.name,
    kind: fn.kind,
    file: fn.file,
    line: fn.line,
    children: [],
  });

  const expand = async (fn: CodeFunction, node: TreeNode): Promise<void> => {
    expanded.set(fn.id, node.id);
    onPath.set(fn.id, node.id);
    const seen = new Set<string>();
    for (const callee of await graph.callsOf(fn)) {
      if (seen.has(callee.id) || emptyFiles.has(callee.id)) continue;
      seen.add(callee.id);
      const child = toNode(callee);
      node.children.push(child);
      const ancestor = onPath.get(callee.id);
      const first = expanded.get(callee.id);
      if (ancestor !== undefined) {
        child.mark = 'recursion';
        child.ref = ancestor;
      } else if (first !== undefined) {
        child.mark = 'repeat';
        child.ref = first;
      } else {
        await expand(callee, child);
        if (callee.kind === 'file' && child.children.length === 0) {
          node.children.pop();
          expanded.delete(callee.id);
          emptyFiles.add(callee.id);
        }
      }
    }
    onPath.delete(fn.id);
  };

  const root = toNode(graph.root);
  await expand(graph.root, root);
  return root;
}
