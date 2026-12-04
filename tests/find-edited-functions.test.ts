import { describe, expect, it } from 'vitest';
import type { CodeMap, TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import type { DiffPartRange } from '../src/code-map-contract/shift-function-ranges.ts';
import { findEditedFunctions } from '../src/report-function-impact/index.ts';

// From the edited lines to the changed functions of the map (S58b). At the commit of the map, `src/app.ts` has
// `alpha` at the lines 10-20 with the nested function `inner` at the lines 14-17, `beta` at the lines 22-30, and
// `gamma` at the lines 40-45 in `unreached`. The entry `src/main.ts` calls `beta`, then `alpha`: the order of the map is
// not the order of the lines. A part is the head `@@ -oldFirst,oldCount +newFirst,newCount @@`.
type MapTrees = Pick<CodeMap, 'root' | 'unreached'>;

function node(id: string, line: number, endLine: number, extra: Partial<TreeNode> = {}): TreeNode {
  return { id, name: id, kind: 'function', file: 'src/app.ts', line, endLine, children: [], ...extra };
}

function part(oldFirst: number, oldCount: number, newFirst: number, newCount: number): DiffPartRange {
  return { oldFirst, oldCount, newFirst, newCount };
}

function entry(children: TreeNode[]): TreeNode {
  return { id: 'main', name: 'src/main.ts', kind: 'file', file: 'src/main.ts', line: 1, children };
}

const MAP: MapTrees = {
  root: entry([
    node('beta', 22, 30),
    node('alpha', 10, 20, {
      children: [node('inner', 14, 17), node('beta-again', 22, 22, { mark: 'repeat', ref: 'beta' })],
    }),
  ]),
  unreached: [{ file: 'src/app.ts', nodes: [node('gamma', 40, 45)] }],
};

const ALPHA = 'src/app.ts:10:alpha';
const INNER = 'src/app.ts:14:inner';
const BETA = 'src/app.ts:22:beta';

/** The keys as a list, in the order of the set, and the new code lines. */
function findEdits(editedLines: number[], parts: DiffPartRange[] = [], map: MapTrees = MAP, file = 'src/app.ts') {
  const { functionKeys, newCodeLines } = findEditedFunctions(map, file, editedLines, parts);
  return { keys: [...functionKeys], newCodeLines };
}

describe('findEditedFunctions', () => {
  it('gives the key of the function that holds an edited line, also of a function in `unreached`', () => {
    expect(findEdits([12])).toEqual({ keys: [ALPHA], newCodeLines: [] });
    expect(findEdits([42])).toEqual({ keys: ['src/app.ts:40:gamma'], newCodeLines: [] });
  });

  it('gives only the key of the inner function for an edit in a nested function', () => {
    expect(findEdits([15, 16])).toEqual({ keys: [INNER], newCodeLines: [] });
  });

  it('puts an edit in top-level code into `newCodeLines`', () => {
    expect(findEdits([5, 21])).toEqual({ keys: [], newCodeLines: [5, 21] });
  });

  it('puts an edit in a new function since the map into `newCodeLines`', () => {
    // 5 new lines after the line 21: `beta` moves to the lines 27-35.
    expect(findEdits([22, 23, 24, 25, 26], [part(21, 0, 22, 5)])).toEqual({
      keys: [],
      newCodeLines: [22, 23, 24, 25, 26],
    });
    // 6 new lines just after the last line of `beta`.
    expect(findEdits([31, 36], [part(30, 0, 31, 6)])).toEqual({ keys: [], newCodeLines: [31, 36] });
  });

  it('gives the old function for an edit in a new nested function in it', () => {
    // 4 new lines after the line 17, the last line of `inner`: `alpha` now ends at the line 24.
    expect(findEdits([18, 19, 20, 21], [part(17, 0, 18, 4)])).toEqual({ keys: [ALPHA], newCodeLines: [] });
  });

  it('finds the functions after a shift of 3 lines, with the keys of the lines at the commit of the map', () => {
    // 3 new lines at the start of the file: `alpha` is at the lines 13-23, and `inner` at the lines 17-20.
    expect(findEdits([1, 2, 3, 15, 18], [part(0, 0, 1, 3)])).toEqual({ keys: [ALPHA, INNER], newCodeLines: [1, 2, 3] });
    expect(findEdits([25], [part(0, 0, 1, 3)])).toEqual({ keys: [BETA], newCodeLines: [] });
  });

  it('gives the two keys in the order of the map for an edit over two functions, and each line one time', () => {
    expect(findEdits([24, 23, 22, 21, 20, 19, 18, 21])).toEqual({ keys: [BETA, ALPHA], newCodeLines: [21] });
  });

  it('keeps the function after an edit of its signature', () => {
    // The line 22 of `beta` is now the lines 22-23.
    expect(findEdits([22, 23], [part(22, 1, 22, 2)])).toEqual({ keys: [BETA], newCodeLines: [] });
  });

  it('gives the two keys of two functions with other names and the same range', () => {
    // `withAuth(function onRequest() {` gives two functions with the same lines.
    const map: MapTrees = { root: entry([node('withAuth', 50, 60), node('onRequest', 50, 60)]) };
    expect(findEdits([55], [], map)).toEqual({
      keys: ['src/app.ts:50:withAuth', 'src/app.ts:50:onRequest'],
      newCodeLines: [],
    });
  });

  it('keeps the range of each function for a getter and a setter with one key and other ranges', () => {
    // The setter comes first in the map: with one node for each key, the getter (the line 5 only) wins.
    const setter = node('set-value', 5, 9, { name: 'value', kind: 'method', file: 'src/store.ts' });
    const getter = node('get-value', 5, 5, { name: 'value', kind: 'method', file: 'src/store.ts' });
    const map: MapTrees = { root: entry([setter, getter]) };
    expect(findEdits([5, 7], [], map, 'src/store.ts')).toEqual({ keys: ['src/store.ts:5:value'], newCodeLines: [] });
  });

  it('puts a key at the first node of the map with the key, also when only a later node holds the edit', () => {
    // The map has the setter, then `save`, then the getter. Only the getter (the line 5) and `save` hold an edit.
    const setter = node('set-value', 5, 9, { name: 'value', kind: 'method', file: 'src/store.ts' });
    const save = node('save', 20, 25, { kind: 'method', file: 'src/store.ts' });
    const getter = node('get-value', 5, 5, { name: 'value', kind: 'method', file: 'src/store.ts' });
    const map: MapTrees = { root: entry([setter, save, getter]) };
    expect(findEdits([5, 22], [], map, 'src/store.ts')).toEqual({
      keys: ['src/store.ts:5:value', 'src/store.ts:20:save'],
      newCodeLines: [],
    });
  });

  it('tells two functions with one name on other lines apart', () => {
    const map: MapTrees = {
      root: entry([node('handle-a', 5, 8, { name: 'handle' }), node('handle-b', 20, 25, { name: 'handle' })]),
    };
    expect(findEdits([22], [], map)).toEqual({ keys: ['src/app.ts:20:handle'], newCodeLines: [] });
  });

  it('gives the function that holds the line before and the line after a removal (qa of S60a)', () => {
    const findRemovals = (removalPoints: number[], parts: DiffPartRange[] = []) => [
      ...findEditedFunctions(MAP, 'src/app.ts', [], parts, removalPoints).functionKeys,
    ];
    // A removal in `alpha` above `inner`, and a removal in `inner`.
    expect(findRemovals([13])).toEqual([ALPHA]);
    expect(findRemovals([15])).toEqual([INNER]);
    // The edit removed the old line 21 just after the last line of `alpha`: `alpha` did not change. `beta` is now at
    // the lines 21-29.
    expect(findRemovals([20], [part(21, 1, 20, 0)])).toEqual([]);
    expect(findRemovals([21], [part(21, 1, 20, 0)])).toEqual([BETA]);
    // A removal of the first line of the file is top-level code, and is not new code.
    expect(findEditedFunctions(MAP, 'src/app.ts', [], [], [0])).toEqual({ functionKeys: new Set(), newCodeLines: [] });
  });

  it('puts each edited line of a file that is not on the map into `newCodeLines`', () => {
    expect(findEdits([7, 3, 7], [part(0, 0, 1, 2)], MAP, 'src/other.ts')).toEqual({ keys: [], newCodeLines: [3, 7] });
  });

  it('puts each edited line into `newCodeLines` with a map without `endLine`', () => {
    const withoutEndLine = (tree: TreeNode): TreeNode => {
      const { endLine: _endLine, ...rest } = tree;
      return { ...rest, children: tree.children.map(withoutEndLine) };
    };
    const map: MapTrees = { root: withoutEndLine(MAP.root) };
    expect(findEdits([10, 12, 22], [], map)).toEqual({ keys: [], newCodeLines: [10, 12, 22] });
  });
});
