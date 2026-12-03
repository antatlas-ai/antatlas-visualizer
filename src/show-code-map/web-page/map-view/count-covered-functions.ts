import type { TestFile, TestType, TreeNode, UnreachedFile } from '../../../code-map-contract/code-map-schema.ts';
import { isFunctionWithCode } from '../../../code-map-contract/find-features-to-split.ts';
import { findTestFileNames, TEST_TYPES } from './add-feature-tests.ts';

/** The functions of the map that the tests run (S44). The number comes from the code: no test runs for it. */
export interface CoveredFunctionCount {
  /** The functions that a test calls itself, and the functions below them on the map, at each depth. */
  coveredCount: number;
  /** All of the functions with code of the map, also the functions that no code reaches. */
  functionCount: number;
}

/** The functions that the tests of one type run (S45). */
export interface TypeCoverage extends CoveredFunctionCount {
  type: TestType;
  /** The test files of this type with their names on the page (S46), in the order of the map. */
  tests: { file: string; name: string }[];
}

/** The test coverage of the map (S45): a function that more than one type runs counts one time in the total. */
export interface TestCoverage {
  total: CoveredFunctionCount;
  /** The types with tests, in the order of the page. */
  types: TypeCoverage[];
}

/** The total of the test coverage and the part of each type with tests (S45). */
export function countTestCoverage(
  root: TreeNode,
  unreached: readonly UnreachedFile[],
  tests: readonly TestFile[],
): TestCoverage {
  const fileNames = findTestFileNames(tests);
  const types = TEST_TYPES.flatMap((type) => {
    const testsOfType = tests.filter((test) => test.type === type);
    if (testsOfType.length === 0) return [];
    const namedTests = testsOfType.map(({ file }) => ({ file, name: fileNames.get(file) ?? file }));
    return [{ type, tests: namedTests, ...countCoveredFunctions(root, unreached, testsOfType) }];
  });
  return { total: countCoveredFunctions(root, unreached, tests), types };
}

/**
 * The functions of the map that the tests run. A call through an interface does not tell the code that runs: it counts nothing.
 * A function that the code only names (S40a) counts: the code gives it to an interface or to a callback.
 */
export function countCoveredFunctions(
  root: TreeNode,
  unreached: readonly UnreachedFile[],
  tests: readonly Pick<TestFile, 'nodes'>[],
): CoveredFunctionCount {
  const nodeById = indexMapNodes(root, unreached);
  return {
    coveredCount: collectCoveredFunctions(nodeById, tests).size,
    functionCount: [...nodeById.values()].filter(isFunctionWithCode).length,
  };
}

/** The ids of the nodes of the functions with code that the tests run, by the rule of `countCoveredFunctions` (S48). */
export function findCoveredFunctions(
  root: TreeNode,
  unreached: readonly UnreachedFile[],
  tests: readonly Pick<TestFile, 'nodes'>[],
): Set<string> {
  return collectCoveredFunctions(indexMapNodes(root, unreached), tests);
}

/** The nodes of the tree and of the functions that no code reaches, by their ids. */
function indexMapNodes(root: TreeNode, unreached: readonly UnreachedFile[]): Map<string, TreeNode> {
  const nodeById = new Map<string, TreeNode>();
  const addNodes = (node: TreeNode): void => {
    nodeById.set(node.id, node);
    node.children.forEach(addNodes);
  };
  addNodes(root);
  for (const { nodes } of unreached) nodes.forEach(addNodes);
  return nodeById;
}

function collectCoveredFunctions(
  nodeById: ReadonlyMap<string, TreeNode>,
  tests: readonly Pick<TestFile, 'nodes'>[],
): Set<string> {
  const visitedIds = new Set<string>();
  const coveredIds = new Set<string>();
  const nextIds = tests.flatMap(({ nodes }) => nodes);
  for (let id = nextIds.pop(); id !== undefined; id = nextIds.pop()) {
    const node = nodeById.get(id);
    if (!node || visitedIds.has(id)) continue;
    visitedIds.add(id);
    if (isFunctionWithCode(node)) coveredIds.add(id);
    // A node with a mark has no children: another node expands its function.
    if (node.ref !== undefined) nextIds.push(node.ref);
    for (const child of node.children) nextIds.push(child.id);
  }
  return coveredIds;
}

/** 64 for «64%». The percent is rounded down: only full coverage is 100. */
export function computeCoveragePercent({ coveredCount, functionCount }: CoveredFunctionCount): number {
  return functionCount === 0 ? 0 : Math.floor((coveredCount * 100) / functionCount);
}

/** «64%». */
export function formatCoveragePercent(count: CoveredFunctionCount): string {
  return `${computeCoveragePercent(count)}%`;
}

/** «426 of 662»: the numbers of the percent. */
export function formatCoveredFunctionCount({ coveredCount, functionCount }: CoveredFunctionCount): string {
  return `${coveredCount} of ${functionCount}`;
}
