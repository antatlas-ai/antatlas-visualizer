import type { TestFile, TreeNode, UnreachedFile } from '../../../code-map-contract/code-map-schema.ts';

/**
 * The number of the test files that call a function of each file of the code themselves (S49): the panel shows it
 * next to each file of a feature. A test file counts one time for each file. A file without tests is absent.
 */
export function countFileTests(
  root: TreeNode,
  unreached: readonly UnreachedFile[],
  tests: readonly Pick<TestFile, 'nodes'>[],
): Map<string, number> {
  const fileById = new Map<string, string>();
  const addNodes = (node: TreeNode): void => {
    fileById.set(node.id, node.file);
    node.children.forEach(addNodes);
  };
  addNodes(root);
  for (const { nodes } of unreached) nodes.forEach(addNodes);

  const countByFile = new Map<string, number>();
  for (const { nodes } of tests) {
    const files = new Set(nodes.flatMap((id) => fileById.get(id) ?? []));
    for (const file of files) countByFile.set(file, (countByFile.get(file) ?? 0) + 1);
  }
  return countByFile;
}
