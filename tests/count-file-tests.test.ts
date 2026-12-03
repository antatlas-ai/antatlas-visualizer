import { describe, expect, it } from 'vitest';
import type { TreeNode, UnreachedFile } from '../src/code-map-contract/code-map-schema.ts';
import { countFileTests } from '../src/show-code-map/web-page/map-view/count-file-tests.ts';

const node = (id: string, file: string, children: TreeNode[] = []): TreeNode => ({
  id,
  name: id,
  kind: 'function',
  file,
  line: 1,
  children,
});

// n0 (main.ts) → n1 (a.ts) → n2 (a.ts)
//              → n3 (b.ts)
const ROOT = node('n0', 'main.ts', [node('n1', 'a.ts', [node('n2', 'a.ts')]), node('n3', 'b.ts')]);

describe('countFileTests', () => {
  it('counts the test files that call the functions of each file themselves, each test one time for a file', () => {
    const tests = [{ nodes: ['n1', 'n2'] }, { nodes: ['n2', 'n3'] }, { nodes: [] }];
    expect(countFileTests(ROOT, [], tests)).toEqual(
      new Map([
        ['a.ts', 2],
        ['b.ts', 1],
      ]),
    );
  });

  it('counts a function that no code reaches, and ignores an id that is not on the map', () => {
    const unreached: UnreachedFile[] = [{ file: 'old.ts', nodes: [node('u1', 'old.ts')] }];
    expect(countFileTests(ROOT, unreached, [{ nodes: ['u1', 'missing'] }])).toEqual(new Map([['old.ts', 1]]));
  });
});
