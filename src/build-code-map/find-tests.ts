import type { TestFile } from '../code-map-contract/code-map-schema.ts';
import type { CallGraph, CodeFunction } from './read-call-graph/language.ts';

/**
 * The test files of the repo, and the functions of the map that each one calls (S42a). A call of the
 * code of the tests, for example of a helper, gives the calls of that code. The code that the functions
 * of the map call is not in the list: the test calls it only through them. `nodeIdByFunctionId` has the
 * node of each function of the map.
 */
export async function findTests(
  graph: Pick<CallGraph, 'listTests' | 'findCallees'>,
  nodeIdByFunctionId: ReadonlyMap<string, string>,
): Promise<TestFile[]> {
  const tests: TestFile[] = [];
  for (const { code, type } of await graph.listTests()) {
    const nodes = await findTestedNodes(graph, code, nodeIdByFunctionId);
    tests.push({ file: code.file, type, nodes });
  }
  return tests;
}

async function findTestedNodes(
  graph: Pick<CallGraph, 'findCallees'>,
  test: CodeFunction,
  nodeIdByFunctionId: ReadonlyMap<string, string>,
): Promise<string[]> {
  const nodeIds = new Set<string>();
  const testCode = new Map([[test.id, test]]);
  // The map grows during the loop: a helper adds the helpers that it calls.
  for (const caller of testCode.values()) {
    for (const callee of await graph.findCallees(caller)) {
      const nodeId = nodeIdByFunctionId.get(callee.id);
      if (nodeId === undefined) testCode.set(callee.id, callee);
      // A load of a module and a function without code are not a tested function.
      else if (callee.kind !== 'file' && !callee.isAbstract) nodeIds.add(nodeId);
    }
  }
  return [...nodeIds];
}
