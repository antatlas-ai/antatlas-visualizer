import type { TestFile } from '../code-map-contract/code-map-schema.ts';
import type { CallGraph, CodeFunction } from './read-call-graph/language.ts';

/**
 * The test files of the repo, and the functions of the product that each one calls (S42a). A call of the
 * code of the tests, for example of a helper, gives the calls of that code. The code that the functions of
 * the product call, and the code that a load of their module runs, are not in the list: the test does not
 * call them itself. `nodeIdByFunctionId` has the node of each function of the map: with an entry file that
 * is a test, the map has the code of the tests too (S41).
 */
export async function findTests(
  graph: Pick<CallGraph, 'listTests' | 'findCallees'>,
  nodeIdByFunctionId: ReadonlyMap<string, string>,
  isTestFile: (file: string) => boolean,
): Promise<TestFile[]> {
  const tests: TestFile[] = [];
  for (const { code, type } of await graph.listTests()) {
    const nodes = await findTestedNodes(graph, code, nodeIdByFunctionId, isTestFile);
    tests.push({ file: code.file, type, nodes });
  }
  return tests;
}

async function findTestedNodes(
  graph: Pick<CallGraph, 'findCallees'>,
  test: CodeFunction,
  nodeIdByFunctionId: ReadonlyMap<string, string>,
  isTestFile: (file: string) => boolean,
): Promise<string[]> {
  const nodeIds = new Set<string>();
  const testCode = new Map([[test.id, test]]);
  // The map grows during the loop: a helper adds the helpers that it calls.
  for (const caller of testCode.values()) {
    for (const callee of await graph.findCallees(caller)) {
      if (isTestFile(callee.file)) {
        testCode.set(callee.id, callee);
        continue;
      }
      const nodeId = nodeIdByFunctionId.get(callee.id);
      // A load of a module and a function without code are not a tested function.
      if (nodeId !== undefined && callee.kind !== 'file' && !callee.isAbstract) nodeIds.add(nodeId);
    }
  }
  return [...nodeIds];
}
