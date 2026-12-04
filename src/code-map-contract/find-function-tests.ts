import type { TestFile } from './code-map-schema.ts';

// The test files that call a function (S56b). No `node:` modules: the page and the server can use this file.

/**
 * The test files of the map whose `nodes` hold one of the ids, in the order of the map, each file one time. A test
 * points to the node of a function without a mark: give the ids of the nodes without a mark. A map without `tests`
 * gives an empty list.
 */
export function findFunctionTests(tests: readonly TestFile[] | undefined, nodeIds: ReadonlySet<string>): TestFile[] {
  return (tests ?? []).filter(({ nodes }) => nodes.some((id) => nodeIds.has(id)));
}
