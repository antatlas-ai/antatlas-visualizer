import { describe, expect, it } from 'vitest';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import { type EditImpactMap, reportSearchImpact } from '../src/report-function-impact/index.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

// The report after a search for the name of a function (S63a). The entry `src/main.ts` («App») calls `save` («Store»,
// the lines 10-20 of `src/store.ts`) and `load` (the lines 30-40). `migrate` of `src/old.ts` is in `unreached`.
// `tests/store.test.ts` calls `save`.

const COMMIT = 'abcdef0123456789abcdef0123456789abcdef01';

function node(
  id: string,
  name: string,
  file: string,
  line: number,
  endLine: number,
  extra: Partial<FeatureTreeNode> = {},
): FeatureTreeNode {
  return { id, name, kind: 'function', file, line, endLine, children: [], ...extra };
}

function makeMap(commit = COMMIT): EditImpactMap {
  const root = node('main', 'src/main.ts', 'src/main.ts', 1, 1, {
    kind: 'file',
    feature: { name: 'App', source: 'file' },
    children: [
      node('save', 'save', 'src/store.ts', 10, 20, { feature: { name: 'Store', source: 'file' } }),
      node('load', 'load', 'src/store.ts', 30, 40),
    ],
  });
  const map = CodeMapSchema.parse({
    repo: 'sample',
    language: 'typescript',
    entry: 'src/main.ts',
    root,
    features: collectTestFeatures(root),
    unreached: [{ file: 'src/old.ts', nodes: [node('migrate', 'migrate', 'src/old.ts', 1, 5)] }],
    tests: [{ file: 'tests/store.test.ts', type: 'unit', nodes: ['save'] }],
  });
  return { ...map, commit };
}

const SAVE_BLOCK = [
  'save — src/store.ts:10 · «Store»',
  '  called by 1:',
  '    top-level code — src/main.ts · «App»',
  '  other features 1: «App»',
  '  tests 1:',
  '    tests/store.test.ts (unit)',
];

describe('reportSearchImpact', () => {
  it('reports each function of the map with a searched name, in the order of the map', () => {
    expect(reportSearchImpact({ map: makeMap(), names: ['migrate', 'save', 'save'] })).toEqual({
      text: [
        'The functions of the map with the searched name migrate, save (the map at abcdef0):',
        ...SAVE_BLOCK,
        'migrate — src/old.ts:1 · in no feature',
        '  no caller on the map: the code can call it through a table or an interface',
        '  tests: none',
      ].join('\n'),
      searchedFunctionCount: 2,
    });
  });

  it('gives only the first line and the count 0 when no function has the name', () => {
    expect(reportSearchImpact({ map: makeMap(), names: ['missing'] })).toEqual({
      text: 'The functions of the map with the searched name missing (the map at abcdef0):',
      searchedFunctionCount: 0,
    });
  });

  it('shows the first 5 names, then «and N more»', () => {
    const report = reportSearchImpact({ map: makeMap(), names: ['a', 'b', 'c', 'd', 'e', 'f', 'save'] });
    expect('text' in report && report.text.split('\n')[0]).toBe(
      'The functions of the map with the searched name a, b, c, d, e, and 2 more (the map at abcdef0):',
    );
  });

  it('keeps the limit of 2,048 bytes of the blocks', () => {
    const map = makeMap();
    const many = Array.from({ length: 60 }, (_, index) =>
      node(`f${index}`, 'many', 'src/many.ts', index * 3 + 1, index * 3 + 2),
    );
    map.root.children.push(...many);
    const report = reportSearchImpact({ map, names: ['many'] });
    expect('text' in report && report.searchedFunctionCount).toBe(60);
    const blocks = 'text' in report ? report.text.split('\n').slice(1).join('\n') : '';
    expect(new TextEncoder().encode(blocks).length).toBeLessThanOrEqual(2048);
  });

  it('refuses a commit of the map that is not a full commit id', () => {
    expect(reportSearchImpact({ map: makeMap('abc\nfalse line'), names: ['save'] })).toEqual({
      problem: 'the commit of the stored map is not a full commit id',
    });
  });
});
