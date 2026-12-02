import type { CodeMap, TreeNode } from '../code-map-contract/code-map-schema.ts';
import type { Target } from './read-call-graph/find-target.ts';
import type { CodeFunction } from './read-call-graph/language.ts';

/** The result of the comparison of the code with a map. */
export interface FunctionCoverage {
  /** The number of the functions with a name in the code of the repo. */
  functionCount: number;
  /** The functions of the code that are not on the map. */
  missing: Pick<CodeFunction, 'name' | 'file' | 'line'>[];
}

/**
 * Compares the functions of the working tree with a map: the tree and the functions that no code
 * reaches (S40b). A function is on the map when a node without a mark has its file, its line and its
 * name.
 */
export async function findMissingFunctions(
  target: Target,
  map: Pick<CodeMap, 'root' | 'unreached'>,
): Promise<FunctionCoverage> {
  const graph = await target.language.openCallGraph(target.repoPath, target.entryFiles);
  try {
    const functions = await graph.listFunctions();
    const countByKey = countNodes(map);
    const missing = functions.filter((codeFunction) => {
      const key = formatKey(codeFunction);
      const count = countByKey.get(key) ?? 0;
      countByKey.set(key, count - 1);
      return count <= 0;
    });
    return { functionCount: functions.length, missing };
  } finally {
    graph.close();
  }
}

/** The number of the nodes without a mark for each key: two functions on one line can have the same name. */
function countNodes({ root, unreached = [] }: Pick<CodeMap, 'root' | 'unreached'>): Map<string, number> {
  const countByKey = new Map<string, number>();
  const visit = (node: TreeNode): void => {
    if (!node.mark) countByKey.set(formatKey(node), (countByKey.get(formatKey(node)) ?? 0) + 1);
    node.children.forEach(visit);
  };
  visit(root);
  for (const { nodes } of unreached) nodes.forEach(visit);
  return countByKey;
}

function formatKey({ file, line, name }: Pick<CodeFunction, 'name' | 'file' | 'line'>): string {
  return `${file}\n${line}\n${name}`;
}
