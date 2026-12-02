import type { TestFile, TreeNode, UnreachedFile } from '../../../code-map-contract/code-map-schema.ts';
import { isFunctionWithCode } from '../../../code-map-contract/find-features-to-split.ts';

/** The functions of the map that the tests run (S44). The number comes from the code: no test runs for it. */
export interface CoveredFunctionCount {
  /** The functions that a test calls itself, and the functions below them on the map, at each depth. */
  coveredCount: number;
  /** All of the functions with code of the map, also the functions that no code reaches. */
  functionCount: number;
}

/**
 * The test coverage of the map. A call through an interface does not tell the code that runs: it counts nothing.
 * A function that the code only names (S40a) counts: the code gives it to an interface or to a callback.
 */
export function countCoveredFunctions(
  root: TreeNode,
  unreached: readonly UnreachedFile[],
  tests: readonly Pick<TestFile, 'nodes'>[],
): CoveredFunctionCount {
  const nodeById = new Map<string, TreeNode>();
  const addNodes = (node: TreeNode): void => {
    nodeById.set(node.id, node);
    node.children.forEach(addNodes);
  };
  addNodes(root);
  for (const { nodes } of unreached) nodes.forEach(addNodes);

  const visitedIds = new Set<string>();
  let coveredCount = 0;
  const nextIds = tests.flatMap(({ nodes }) => nodes);
  for (let id = nextIds.pop(); id !== undefined; id = nextIds.pop()) {
    const node = nodeById.get(id);
    if (!node || visitedIds.has(id)) continue;
    visitedIds.add(id);
    if (isFunctionWithCode(node)) coveredCount++;
    // A node with a mark has no children: another node expands its function.
    if (node.ref !== undefined) nextIds.push(node.ref);
    for (const child of node.children) nextIds.push(child.id);
  }
  return { coveredCount, functionCount: [...nodeById.values()].filter(isFunctionWithCode).length };
}

/** «64%». The percent is rounded down: only full coverage is «100%». */
export function formatCoveragePercent({ coveredCount, functionCount }: CoveredFunctionCount): string {
  return `${functionCount === 0 ? 0 : Math.floor((coveredCount * 100) / functionCount)}%`;
}

/** «426 of 662 functions run in a test»: the numbers of the percent. */
export function formatCoveredFunctionCount({ coveredCount, functionCount }: CoveredFunctionCount): string {
  return `${coveredCount} of ${functionCount} ${functionCount === 1 ? 'function runs' : 'functions run'} in a test`;
}
