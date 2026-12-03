import { describe, expect, it } from 'vitest';
import type { TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { findChangedFunctions } from '../src/update-code-map/find-changed-functions.ts';
import { parseChangedLines } from '../src/update-code-map/parse-file-diff.ts';

// The changed functions from the changed lines of a file (S52). `src/app.ts`: `App` at the lines 3-20 holds
// `onClick` at the lines 6-9; `helper` is at the lines 22-24. The lines 1-2 and 21 are top-level code.
function node(name: string, line: number, endLine: number, children: TreeNode[] = []): TreeNode {
  return { id: name, name, kind: 'function', file: 'src/app.ts', line, endLine, children };
}

const MAP = {
  root: {
    id: 'root',
    name: 'src/app.ts',
    kind: 'file' as const,
    file: 'src/app.ts',
    line: 1,
    children: [node('App', 3, 20, [node('onClick', 6, 9)]), node('helper', 22, 24)],
  },
};

const changedNames = (addedLines: number[], removalPoints: number[] = []) => {
  const code = findChangedFunctions(MAP, new Map([['src/app.ts', { addedLines, removalPoints }]]), new Set());
  return { functions: [...code.functionKeys], topLevel: [...code.topLevelFiles], only: [...code.topLevelOnlyFiles] };
};

describe('findChangedFunctions', () => {
  it('gives the innermost function of each changed line', () => {
    expect(changedNames([7])).toEqual({ functions: ['src/app.ts:6:onClick'], topLevel: [], only: [] });
    expect(changedNames([12, 23])).toEqual({
      functions: ['src/app.ts:3:App', 'src/app.ts:22:helper'],
      topLevel: [],
      only: [],
    });
  });

  it('gives a change outside each function to the top-level code, and tells a file with only such a change', () => {
    expect(changedNames([1, 7])).toEqual({ functions: ['src/app.ts:6:onClick'], topLevel: ['src/app.ts'], only: [] });
    expect(changedNames([21])).toEqual({ functions: [], topLevel: ['src/app.ts'], only: ['src/app.ts'] });
  });

  it('gives a removal to the function that holds the line before it and the line after it', () => {
    expect(changedNames([], [7])).toEqual({ functions: ['src/app.ts:6:onClick'], topLevel: [], only: [] });
  });

  it('gives a removal outside each function to the top-level code, but not to each function of the file (qa of S53)', () => {
    // Between `App` and `helper`: a removed function, constant or type. The code that used it changed too.
    expect(changedNames([], [20])).toEqual({ functions: [], topLevel: ['src/app.ts'], only: [] });
    // A changed constant and a removed function: each function of the file counts for the constant.
    expect(changedNames([1], [20])).toEqual({ functions: [], topLevel: ['src/app.ts'], only: ['src/app.ts'] });
  });

  it('tells two functions with the same first line apart by the last line, else gives both (qa of S53)', () => {
    // `withAuth` at the lines 3-9 holds `onRequest` at the lines 3-8; `first` and `second` are both at the line 11.
    const map = {
      root: {
        ...MAP.root,
        children: [node('withAuth', 3, 9, [node('onRequest', 3, 8)]), node('first', 11, 11), node('second', 11, 11)],
      },
    };
    const changedKeys = (addedLines: number[]) => [
      ...findChangedFunctions(map, new Map([['src/app.ts', { addedLines, removalPoints: [] }]]), new Set())
        .functionKeys,
    ];
    expect(changedKeys([5])).toEqual(['src/app.ts:3:onRequest']);
    expect(changedKeys([9])).toEqual(['src/app.ts:3:withAuth']);
    expect(changedKeys([11])).toEqual(['src/app.ts:11:first', 'src/app.ts:11:second']);
  });
});

describe('parseChangedLines', () => {
  it('gives the added and changed lines, and the places of the removed lines', () => {
    const output = [
      'diff --git a/x b/x',
      '@@ -1 +1 @@',
      '-a',
      '+b',
      '@@ -5,0 +6,2 @@',
      '+c',
      '+d',
      '@@ -10,3 +11,0 @@',
    ].join('\n');
    expect(parseChangedLines(output)).toEqual({ addedLines: [1, 6, 7], removalPoints: [11] });
  });
});
