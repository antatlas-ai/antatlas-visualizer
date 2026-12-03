import type { CodeMap, TreeNode } from './code-map-schema.ts';

// The function that holds a line of a file (S52, S53): the update of the map finds the changed functions with
// it, and the server finds the parts of the changes of each changed function. No `node:` modules: the page can
// use it too.

/** The key of a function: its file and its first line. */
export function toFunctionKey(node: Pick<TreeNode, 'file' | 'line'>): string {
  return `${node.file}:${node.line}`;
}

/** The function nodes of each file with their last line (`endLine`), one node for each first line. */
export function listFunctionsByFile({
  root,
  unreached = [],
}: Pick<CodeMap, 'root' | 'unreached'>): Map<string, TreeNode[]> {
  const byFile = new Map<string, Map<number, TreeNode>>();
  const visit = (node: TreeNode): void => {
    if (node.mark === undefined && node.kind !== 'file' && node.endLine !== undefined) {
      const functions = byFile.get(node.file) ?? new Map<number, TreeNode>();
      functions.set(node.line, node);
      byFile.set(node.file, functions);
    }
    node.children.forEach(visit);
  };
  visit(root);
  for (const file of unreached) file.nodes.forEach(visit);
  return new Map([...byFile].map(([file, functions]) => [file, [...functions.values()]]));
}

/**
 * The innermost function whose lines hold the lines from `first` to `last`: the latest first line, then the
 * earliest last line. `undefined`: the lines are top-level code of the file.
 */
export function findInnermostFunction(
  functions: readonly TreeNode[],
  first: number,
  last: number,
): TreeNode | undefined {
  let innermost: TreeNode | undefined;
  for (const node of functions) {
    const endLine = node.endLine ?? node.line;
    if (node.line > first || endLine < last) continue;
    const isInner =
      !innermost || node.line > innermost.line || (node.line === innermost.line && endLine < (innermost.endLine ?? 0));
    if (isInner) innermost = node;
  }
  return innermost;
}
