import type { TestFile, TreeNode, UnreachedFile } from '../../../code-map-contract/code-map-schema.ts';
import { type FeatureTests, findTestFileNames, type TestedFunction } from './add-feature-tests.ts';

/** The features and the functions that a test file calls itself (S42a): the page tells that the test covers them. */
export interface TestCoverage<Item> {
  test: TestFile;
  /** The name of the file on the page. */
  name: string;
  /** The features with their own functions that the test calls, in the order of `features`. */
  features: { feature: Item; functions: readonly TestedFunction[] }[];
  /** The functions that are in no feature, also the functions that no code reaches. */
  otherFunctions: TestedFunction[];
}

/** The nodes of «Classic» to highlight for a selected test. */
export interface TestBranch {
  /** The path from the root to each covered function. */
  highlighted: Set<string>;
  /** The nodes above the covered functions: the page opens them. The code below a function stays as it is. */
  openedIds: Set<string>;
}

/** The coverage of each test (S43b). `features` have their tests (`addFeatureTests`). */
export function findTestCoverages<Item extends FeatureTests>(
  root: TreeNode,
  unreached: readonly UnreachedFile[],
  features: readonly Item[],
  tests: readonly TestFile[],
): TestCoverage<Item>[] {
  const nameById = new Map<string, string>();
  const addNames = (node: TreeNode): void => {
    nameById.set(node.id, node.name);
    node.children.forEach(addNames);
  };
  addNames(root);
  for (const { nodes } of unreached) nodes.forEach(addNames);
  const fileNames = findTestFileNames(tests);
  return tests.map((test) => {
    const testedFeatures = features.flatMap((feature) => {
      const ownTest = feature.tests?.find(({ file }) => file === test.file);
      return ownTest ? [{ feature, functions: ownTest.functions }] : [];
    });
    const functionIds = new Set(testedFeatures.flatMap(({ functions }) => functions.map(({ id }) => id)));
    const otherFunctions = test.nodes.flatMap((id) => {
      const name = nameById.get(id);
      return name === undefined || functionIds.has(id) ? [] : [{ id, name }];
    });
    return { test, name: fileNames.get(test.file) ?? test.file, features: testedFeatures, otherFunctions };
  });
}

/** The ids of the functions of a coverage, in the order of the list of the tests. */
export function listCoveredNodes({ features, otherFunctions }: TestCoverage<unknown>): string[] {
  return [...features.flatMap(({ functions }) => functions), ...otherFunctions].map(({ id }) => id);
}

/** The file of the selected test on a new map. Absent: the test is gone, or it calls no function of the map. */
export function keepSelectedTest(file: string | undefined, tests: readonly TestFile[]): string | undefined {
  return tests.find((test) => test.file === file && test.nodes.length > 0)?.file;
}

/** The functions that a test calls on a new map, and that it did not call on the earlier map of the same tree. */
export function findNewCoveredNodes(
  file: string | undefined,
  earlierTests: readonly TestFile[],
  tests: readonly TestFile[],
): ReadonlySet<string> {
  const findNodes = (list: readonly TestFile[]): readonly string[] =>
    list.find((test) => test.file === file)?.nodes ?? [];
  const earlierNodes = new Set(findNodes(earlierTests));
  return new Set(findNodes(tests).filter((id) => !earlierNodes.has(id)));
}

/** The items with `isCovered` on the covered ones: the same items without them. */
export function markCoveredItems<Item extends { id: string }>(
  items: readonly Item[],
  coveredIds: ReadonlySet<string>,
): readonly Item[] {
  if (coveredIds.size === 0) return items;
  return items.map((item) => (coveredIds.has(item.id) ? { ...item, isCovered: true } : item));
}

/** The paths from the root of «Classic» to the nodes. */
export function findTestBranch<Node extends { id: string; children: Node[] }>(
  root: Node,
  nodeIds: ReadonlySet<string>,
): TestBranch {
  const highlighted = new Set<string>();
  const openedIds = new Set<string>();
  const visit = (node: Node): boolean => {
    let hasCoveredBelow = false;
    for (const child of node.children) if (visit(child)) hasCoveredBelow = true;
    if (hasCoveredBelow) openedIds.add(node.id);
    const isOnPath = hasCoveredBelow || nodeIds.has(node.id);
    if (isOnPath) highlighted.add(node.id);
    return isOnPath;
  };
  visit(root);
  return { highlighted, openedIds };
}

/** «17 functions · 16 features». */
export function formatCoverage(coverage: TestCoverage<unknown>): string {
  const functionCount = listCoveredNodes(coverage).length;
  if (functionCount === 0) return 'No function on the map';
  return `${formatCount(functionCount, 'function')} · ${formatCount(coverage.features.length, 'feature')}`;
}

/** What a screen reader tells about a selected test. */
export function formatCoverageStatus(coverage: TestCoverage<unknown>): string {
  const functionCount = listCoveredNodes(coverage).length;
  return `${coverage.name} covers ${formatCount(functionCount, 'function')} in ${formatCount(coverage.features.length, 'feature')}.`;
}

function formatCount(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
