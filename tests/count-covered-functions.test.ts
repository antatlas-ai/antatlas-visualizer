import { describe, expect, it } from 'vitest';
import type { TreeNode, UnreachedFile } from '../src/code-map-contract/code-map-schema.ts';
import {
  countCoveredFunctions,
  formatCoveragePercent,
  formatCoveredFunctionCount,
} from '../src/show-code-map/web-page/map-view/count-covered-functions.ts';

const node = (id: string, children: TreeNode[] = [], other: Partial<TreeNode> = {}): TreeNode => ({
  id,
  name: `${id}()`,
  kind: 'function',
  file: 'a.ts',
  line: 1,
  children,
  ...other,
});

const countCovered = (root: TreeNode, nodes: string[], unreached: UnreachedFile[] = []) =>
  countCoveredFunctions(root, unreached, [{ nodes }]);

describe('countCoveredFunctions', () => {
  it('counts the functions that a test calls and the functions below them, not the functions above', () => {
    const root = node('n0', [node('n1', [node('n2', [node('n3')])]), node('n4')]);
    expect(countCovered(root, ['n2'])).toEqual({ coveredCount: 2, functionCount: 5 });
    expect(countCovered(root, [])).toEqual({ coveredCount: 0, functionCount: 5 });
  });

  it('counts a function one time when more than one test runs it', () => {
    const root = node('n0', [node('n1', [node('n2')])]);
    const tests = [{ nodes: ['n1'] }, { nodes: ['n2', 'n1'] }];
    expect(countCoveredFunctions(root, [], tests)).toEqual({ coveredCount: 2, functionCount: 3 });
  });

  it('follows the code that another branch expands', () => {
    const repeat = node('n2', [], { mark: 'repeat', ref: 'n3' });
    const root = node('n0', [node('n1', [repeat]), node('n3', [node('n4')])]);
    expect(countCovered(root, ['n1'])).toEqual({ coveredCount: 3, functionCount: 4 });
  });

  it('stops at a recursion: the function above it also runs', () => {
    const recursion = node('n3', [], { mark: 'recursion', ref: 'n1' });
    const root = node('n0', [node('n1', [node('n2', [recursion]), node('n4')])]);
    expect(countCovered(root, ['n2'])).toEqual({ coveredCount: 3, functionCount: 4 });
  });

  it('does not count the load of a file and a function without code, but counts the functions below a load', () => {
    const load = node('n2', [node('n3', [], { kind: 'method' })], { kind: 'file' });
    const root = node('n0', [node('n1', [load, node('n4', [], { isAbstract: true })])], { kind: 'file' });
    expect(countCovered(root, ['n1'])).toEqual({ coveredCount: 2, functionCount: 2 });
  });

  it('counts the functions that no code reaches, and the code of the tree that they call', () => {
    const root = node('n0', [node('n1')]);
    const call = node('u2', [], { mark: 'repeat', ref: 'n1' });
    const unreached: UnreachedFile[] = [{ file: 'b.ts', nodes: [node('u1', [call]), node('u3')] }];
    expect(countCovered(root, ['u1'], unreached)).toEqual({ coveredCount: 2, functionCount: 4 });
  });
});

describe('the words of the test coverage', () => {
  it('rounds the percent down: only full coverage is 100%', () => {
    expect(formatCoveragePercent({ coveredCount: 426, functionCount: 662 })).toBe('64%');
    expect(formatCoveragePercent({ coveredCount: 999, functionCount: 1000 })).toBe('99%');
    expect(formatCoveragePercent({ coveredCount: 1000, functionCount: 1000 })).toBe('100%');
    expect(formatCoveragePercent({ coveredCount: 0, functionCount: 0 })).toBe('0%');
  });

  it('tells the numbers of the percent', () => {
    expect(formatCoveredFunctionCount({ coveredCount: 426, functionCount: 662 })).toBe(
      '426 of 662 functions run in a test',
    );
    expect(formatCoveredFunctionCount({ coveredCount: 1, functionCount: 1 })).toBe('1 of 1 function runs in a test');
  });
});
