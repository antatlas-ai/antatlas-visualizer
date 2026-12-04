import { describe, expect, it } from 'vitest';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import { toFunctionKey } from '../src/code-map-contract/find-function-at-line.ts';
import { type FunctionCall, findFunctionCallers } from '../src/code-map-contract/find-function-callers.ts';
import { findNodeFeatures } from '../src/code-map-contract/find-node-features.ts';
import { collectTestFeatures } from './support/feature-tree.ts';
import { FUNCTION_CALL_TREE } from './support/function-call-tree.ts';

// The callers of a function (S56b), on the tree of `tests/support/function-call-tree.ts`.
const index = indexNodes(FUNCTION_CALL_TREE);
const TAGS = 'tags.ts:1:tags';
const WALK = 'tags.ts:20:walk';

/** The ids of each call: the key, the node of the call and its caller. */
const toIds = (calls: FunctionCall[]) =>
  calls.map(({ functionKey, call, caller }) => ({ functionKey, call: call.id, caller: caller.id }));

describe('findFunctionCallers', () => {
  it('gives each call of a function with two callers in two features, in the order of the tree', () => {
    const calls = findFunctionCallers(index, new Set([TAGS]));
    expect(toIds(calls)).toEqual([
      { functionKey: TAGS, call: 'n3', caller: 'n2' },
      { functionKey: TAGS, call: 'n7', caller: 'n6' },
      { functionKey: TAGS, call: 'n9', caller: 'n8' },
    ]);
    // `panel` of «Panel» and `report` of «Report» call `tags`.
    const featureByNode = findNodeFeatures(index, collectTestFeatures(FUNCTION_CALL_TREE));
    expect(calls.slice(0, 2).map(({ caller }) => featureByNode.get(caller.id))).toEqual(['n2', 'n6']);
  });

  it('gives a `repeat` node as the call, and its caller', () => {
    const [, repeatCall] = findFunctionCallers(index, new Set([TAGS]));
    expect(repeatCall?.call).toMatchObject({ id: 'n7', mark: 'repeat', ref: 'n3' });
    expect(repeatCall?.caller.id).toBe('n6');
  });

  it('gives a recursion: the expanded node and the `recursion` node below it', () => {
    const calls = findFunctionCallers(index, new Set([WALK]));
    expect(toIds(calls)).toEqual([
      { functionKey: WALK, call: 'n4', caller: 'n3' },
      { functionKey: WALK, call: 'n5', caller: 'n4' },
    ]);
    expect(calls[1]?.call.mark).toBe('recursion');
  });

  it('gives the top-level code of a file as the caller, but a node of a file is never a call', () => {
    const [, , topLevelCall] = findFunctionCallers(index, new Set([TAGS]));
    expect(topLevelCall?.caller).toMatchObject({ id: 'n8', kind: 'file' });
    const fileKeys = ['n0', 'n8'].map((id) => toFunctionKey(index.nodeById.get(id) ?? FUNCTION_CALL_TREE));
    expect(fileKeys).toEqual(['index.ts:1:index.ts', 'config.ts:1:config.ts']);
    expect(findFunctionCallers(index, new Set(fileKeys))).toEqual([]);
  });

  it('gives the calls of more than one function in one pass, in the order of the tree', () => {
    expect(toIds(findFunctionCallers(index, new Set([WALK, TAGS]))).map(({ call }) => call)).toEqual([
      'n3',
      'n4',
      'n5',
      'n7',
      'n9',
    ]);
  });

  it('gives no call for a key that is not on the map, or for no key', () => {
    expect(findFunctionCallers(index, new Set(['tags.ts:5:tags', 'app.ts:1:Main']))).toEqual([]);
    expect(findFunctionCallers(index, new Set())).toEqual([]);
  });
});
