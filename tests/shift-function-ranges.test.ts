import { describe, expect, it } from 'vitest';
import type { TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { toFunctionKey } from '../src/code-map-contract/find-function-at-line.ts';
import { type DiffPartRange, shiftFunctionRanges } from '../src/code-map-contract/shift-function-ranges.ts';

// The lines of the functions in the working tree (S58a). At the commit of the map, `src/app.ts` has `alpha` at the
// lines 10-20 and `beta` at the lines 22-30. A part is the head `@@ -oldFirst,oldCount +newFirst,newCount @@`.
function node(name: string, line: number, endLine: number): TreeNode {
  return { id: name, name, kind: 'function', file: 'src/app.ts', line, endLine, children: [] };
}

function part(oldFirst: number, oldCount: number, newFirst: number, newCount: number): DiffPartRange {
  return { oldFirst, oldCount, newFirst, newCount };
}

const FUNCTIONS = [node('alpha', 10, 20), node('beta', 22, 30)];

/** The current lines of each function by its name: `[line, endLine]`, or `undefined` without a current range. */
function shiftRanges(parts: DiffPartRange[], functions: TreeNode[] = FUNCTIONS) {
  return Object.fromEntries(
    shiftFunctionRanges(functions, parts).map(({ node, current }) => [
      node.name,
      current && [current.line, current.endLine],
    ]),
  );
}

describe('shiftFunctionRanges', () => {
  it('moves the two lines of a function below a part, also below an insertion just above its first line', () => {
    expect(shiftRanges([part(3, 0, 4, 2)])).toEqual({ alpha: [12, 22], beta: [24, 32] });
    expect(shiftRanges([part(5, 3, 5, 1)])).toEqual({ alpha: [8, 18], beta: [20, 28] });
    expect(shiftRanges([part(9, 0, 10, 2)])).toEqual({ alpha: [12, 22], beta: [24, 32] });
  });

  it('moves only the last line of a function with a part inside it', () => {
    expect(shiftRanges([part(15, 2, 15, 5)])).toEqual({ alpha: [10, 23], beta: [25, 33] });
    expect(shiftRanges([part(12, 0, 13, 1)])).toEqual({ alpha: [10, 21], beta: [23, 31] });
  });

  it('changes nothing for a part below a function, also for an insertion just after its last line', () => {
    expect(shiftRanges([part(40, 2, 40, 0)])).toEqual({ alpha: [10, 20], beta: [22, 30] });
    expect(shiftRanges([part(20, 0, 21, 3)])).toEqual({ alpha: [10, 20], beta: [25, 33] });
  });

  it('moves the lower function below a new function, and the new lines are in no range', () => {
    const shifted = shiftFunctionRanges(FUNCTIONS, [part(21, 0, 22, 5)]);
    expect(shifted.map(({ current }) => current)).toEqual([
      { line: 10, endLine: 20 },
      { line: 27, endLine: 35 },
    ]);
    for (let line = 22; line <= 26; line += 1) {
      expect(shifted.some(({ current }) => current && current.line <= line && line <= current.endLine)).toBe(false);
    }
  });

  it('gives no current range to a function whose first line the diff removed without new lines', () => {
    expect(shiftRanges([part(22, 9, 21, 0)])).toEqual({ alpha: [10, 20], beta: undefined });
    expect(shiftRanges([part(22, 1, 21, 0)])).toEqual({ alpha: [10, 20], beta: undefined });
  });

  it('keeps a function after an edit of its signature: its first line is the first new line of the part', () => {
    expect(shiftRanges([part(10, 1, 10, 1)])).toEqual({ alpha: [10, 20], beta: [22, 30] });
    expect(shiftRanges([part(10, 1, 10, 3)])).toEqual({ alpha: [10, 22], beta: [24, 32] });
    expect(shiftRanges([part(8, 3, 8, 1)])).toEqual({ alpha: [8, 18], beta: [20, 28] });
  });

  it('puts the last line at the end of the new lines of a part that covers it, or at the line before a removal', () => {
    expect(shiftRanges([part(19, 2, 18, 0)])).toEqual({ alpha: [10, 18], beta: [20, 28] });
    expect(shiftRanges([part(19, 3, 19, 1)])).toEqual({ alpha: [10, 19], beta: [20, 28] });
    expect(shiftRanges([part(18, 3, 18, 6)])).toEqual({ alpha: [10, 23], beta: [25, 33] });
    // A part that covers the two lines of a function: the new lines of the part.
    expect(shiftRanges([part(8, 14, 8, 2)])).toEqual({ alpha: [8, 9], beta: [10, 18] });
  });

  it('keeps the last line at the first line or below it', () => {
    expect(shiftRanges([part(10, 1, 10, 1), part(11, 10, 10, 0)])).toEqual({ alpha: [10, 10], beta: [12, 20] });
  });

  it('shifts each of the nested functions by its own lines', () => {
    const nested = [node('outer', 10, 20), node('inner', 12, 15)];
    expect(shiftRanges([part(13, 1, 13, 3)], nested)).toEqual({ outer: [10, 22], inner: [12, 17] });
    expect(shiftRanges([part(17, 0, 18, 1)], nested)).toEqual({ outer: [10, 21], inner: [12, 15] });
  });

  it('adds the two edits of a function with an unchanged line between them', () => {
    expect(shiftRanges([part(12, 1, 12, 2), part(14, 2, 15, 0)])).toEqual({ alpha: [10, 19], beta: [21, 29] });
  });

  it('gives each moved function with its node of the map: the key of the map does not change', () => {
    const [, beta] = shiftFunctionRanges(FUNCTIONS, [part(3, 0, 4, 2)]);
    expect(beta?.node).toBe(FUNCTIONS[1]);
    expect(beta && toFunctionKey(beta.node)).toBe('src/app.ts:22:beta');
    expect(beta?.current).toEqual({ line: 24, endLine: 32 });
  });
});
