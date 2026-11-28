import type { TreeNode } from '../../src/code-map-contract/code-map-schema.ts';

/** The tree as indented lines: `name kind file:line`, `(abstract)` and the mark with the name of its target. */
export function renderTree(root: TreeNode): string[] {
  const names = new Map<string, string>();
  const index = (node: TreeNode): void => {
    names.set(node.id, node.name);
    node.children.forEach(index);
  };
  index(root);
  const lines: string[] = [];
  const visit = (node: TreeNode, depth: number): void => {
    const mark = node.mark ? ` (${node.mark} → ${names.get(node.ref ?? '')})` : '';
    const abstract = node.isAbstract ? ' (abstract)' : '';
    lines.push(`${'  '.repeat(depth)}${node.name} ${node.kind} ${node.file}:${node.line}${abstract}${mark}`);
    for (const child of node.children) visit(child, depth + 1);
  };
  visit(root, 0);
  return lines;
}
