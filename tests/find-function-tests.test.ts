import { describe, expect, it } from 'vitest';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import { findFunctionCallers } from '../src/code-map-contract/find-function-callers.ts';
import { findFunctionTests } from '../src/code-map-contract/find-function-tests.ts';
import { FUNCTION_CALL_TESTS, FUNCTION_CALL_TREE } from './support/function-call-tree.ts';

// The test files that call a function (S56b), on the tree of `tests/support/function-call-tree.ts`.
const index = indexNodes(FUNCTION_CALL_TREE);

/** The ids of the nodes of a function without a mark: a test points to them, not to a mark. */
const findUnmarkedNodeIds = (functionKey: string): Set<string> =>
  new Set(
    findFunctionCallers(index, new Set([functionKey]))
      .filter(({ call }) => call.mark === undefined)
      .map(({ call }) => call.id),
  );

describe('findFunctionTests', () => {
  it('gives the test files that hold the function, in the order of the map, each file one time', () => {
    const tagsIds = findUnmarkedNodeIds('tags.ts:1:tags');
    expect(tagsIds).toEqual(new Set(['n3']));
    expect(findFunctionTests(FUNCTION_CALL_TESTS, tagsIds).map(({ file }) => file)).toEqual([
      'tests/app.e2e.ts',
      'tests/tags.test.ts',
    ]);
    // `tests/app.e2e.ts` holds two of the ids, and it is in the list one time.
    expect(findFunctionTests(FUNCTION_CALL_TESTS, new Set(['n6', 'n3', 'n2']))).toEqual([
      FUNCTION_CALL_TESTS[0],
      FUNCTION_CALL_TESTS[2],
      FUNCTION_CALL_TESTS[3],
    ]);
  });

  it('gives an empty list for a function that no test calls', () => {
    const walkIds = findUnmarkedNodeIds('tags.ts:20:walk');
    expect(walkIds).toEqual(new Set(['n4']));
    expect(findFunctionTests(FUNCTION_CALL_TESTS, walkIds)).toEqual([]);
    expect(findFunctionTests(FUNCTION_CALL_TESTS, new Set())).toEqual([]);
  });

  it('gives an empty list for a map without `tests`', () => {
    expect(findFunctionTests(undefined, new Set(['n3']))).toEqual([]);
  });
});
