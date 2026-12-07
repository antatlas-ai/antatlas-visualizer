import { describe, expect, it } from 'vitest';
import { CodeMapSchema, type TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { findSearchedFunctions } from '../src/report-function-impact/index.ts';

// The functions of the map with a searched name (S63a). The entry `src/main.ts` calls `save` and the method
// `Store.load`; `Store.load` calls `save` again (a node `repeat`, with another file to show that it gives no key).
// `migrate` of `src/old.ts` is in `unreached`, and `noEnd` has no `endLine` (a map before S52).

function node(
  id: string,
  name: string,
  file: string,
  line: number,
  endLine: number | undefined,
  extra: Partial<TreeNode> = {},
): TreeNode {
  return {
    id,
    name,
    kind: 'function',
    file,
    line,
    ...(endLine === undefined ? {} : { endLine }),
    children: [],
    ...extra,
  };
}

const MAP = CodeMapSchema.parse({
  repo: 'sample',
  language: 'typescript',
  entry: 'src/main.ts',
  root: node('main', 'src/main.ts', 'src/main.ts', 1, undefined, {
    kind: 'file',
    children: [
      node('save', 'save', 'src/store.ts', 10, 20),
      node('load', 'Store.load', 'src/store.ts', 30, 40, {
        kind: 'method',
        children: [node('save-again', 'save', 'src/other.ts', 10, 20, { mark: 'repeat', ref: 'save' })],
      }),
      node('no-end', 'noEnd', 'src/store.ts', 50, undefined),
    ],
  }),
  features: [],
  unreached: [{ file: 'src/old.ts', nodes: [node('migrate', 'migrate', 'src/old.ts', 1, 5)] }],
});

describe('findSearchedFunctions', () => {
  it('finds a function by its name, and a method by its last part after a dot', () => {
    expect([...findSearchedFunctions(MAP, ['load', 'save'])]).toEqual([
      'src/store.ts:10:save',
      'src/store.ts:30:Store.load',
    ]);
    expect([...findSearchedFunctions(MAP, ['Store.load'])]).toEqual(['src/store.ts:30:Store.load']);
  });

  it('finds a function of unreached after the functions of the tree', () => {
    expect([...findSearchedFunctions(MAP, ['migrate', 'save'])]).toEqual([
      'src/store.ts:10:save',
      'src/old.ts:1:migrate',
    ]);
  });

  it('gives no key for a marked node, a node without endLine, a file or an unknown name', () => {
    expect(findSearchedFunctions(MAP, ['noEnd', 'src/main.ts', 'missing', 'Store']).size).toBe(0);
    expect(findSearchedFunctions(MAP, []).size).toBe(0);
  });
});
