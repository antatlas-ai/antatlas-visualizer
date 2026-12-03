import type { CodeMap, TreeNode } from './code-map-schema.ts';

// The function that holds a line of a file (S52, S53): the update of the map finds the changed functions with
// it, and the server finds the parts of the changes of each changed function. No `node:` modules: the page can
// use it too.

/**
 * The key of a function: its file, its first line and its name. Two functions can start on the same line (qa of
 * S53): `withAuth(function onRequest() {`.
 */
export function toFunctionKey(node: Pick<TreeNode, 'file' | 'line' | 'name'>): string {
  return `${node.file}:${node.line}:${node.name}`;
}

/** The function nodes of each file with their last line (`endLine`), one node for each key. */
export function listFunctionsByFile({
  root,
  unreached = [],
}: Pick<CodeMap, 'root' | 'unreached'>): Map<string, TreeNode[]> {
  const byFile = new Map<string, Map<string, TreeNode>>();
  const visit = (node: TreeNode): void => {
    if (node.mark === undefined && node.kind !== 'file' && node.endLine !== undefined) {
      const functions = byFile.get(node.file) ?? new Map<string, TreeNode>();
      functions.set(toFunctionKey(node), node);
      byFile.set(node.file, functions);
    }
    node.children.forEach(visit);
  };
  visit(root);
  for (const file of unreached) file.nodes.forEach(visit);
  return new Map([...byFile].map(([file, functions]) => [file, [...functions.values()]]));
}

/**
 * The innermost functions whose lines hold the lines from `first` to `last`: the latest first line, then the
 * earliest last line. More than one function only when they have the same first and last lines: the lines
 * cannot tell which of them changed. Empty: the lines are top-level code of the file.
 */
export function findInnermostFunctions(functions: readonly TreeNode[], first: number, last: number): TreeNode[] {
  let innermost: TreeNode[] = [];
  for (const node of functions) {
    const endLine = node.endLine ?? node.line;
    if (node.line > first || endLine < last) continue;
    const [current] = innermost;
    const currentEndLine = current && (current.endLine ?? current.line);
    if (!current || node.line > current.line || (node.line === current.line && endLine < (currentEndLine ?? 0))) {
      innermost = [node];
    } else if (node.line === current.line && endLine === currentEndLine) {
      innermost.push(node);
    }
  }
  return innermost;
}
