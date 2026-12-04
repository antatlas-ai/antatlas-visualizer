import { describe, expect, it } from 'vitest';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import type { DiffPartRange } from '../src/code-map-contract/shift-function-ranges.ts';
import { type DiffPartsReader, type EditImpactMap, reportEditImpact } from '../src/report-function-impact/index.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

// The report for the edited lines of a file (S59). At the commit of the map, the entry `src/main.ts` («App») calls
// `save` («Store», the lines 10-20 of `src/store.ts`) and `load` (the lines 30-40). `src/store.ts` has top-level code
// at the lines 1-9 and 21-29. `migrate` of `src/old.ts` is in `unreached`. `tests/store.test.ts` calls `save`.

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

function makeMap(storeFile = 'src/store.ts'): EditImpactMap {
  const root = node('main', 'src/main.ts', 'src/main.ts', 1, 1, {
    kind: 'file',
    feature: { name: 'App', source: 'file' },
    children: [
      node('save', 'save', storeFile, 10, 20, { feature: { name: 'Store', source: 'file' } }),
      node('load', 'load', storeFile, 30, 40),
    ],
  });
  const map = CodeMapSchema.parse({
    repo: 'sample',
    language: 'typescript',
    entry: 'src/main.ts',
    branch: 'main',
    commit: COMMIT,
    root,
    features: collectTestFeatures(root),
    unreached: [{ file: 'src/old.ts', nodes: [node('migrate', 'migrate', 'src/old.ts', 1, 5)] }],
    tests: [{ file: 'tests/store.test.ts', type: 'unit', nodes: ['save'] }],
  });
  return { ...map, commit: COMMIT };
}

/** A fake reader of git: it gives the parts, or `undefined` as git that cannot read the diff, and keeps each request. */
function makeDiffReader(parts: DiffPartRange[] | undefined): DiffPartsReader & { requests: string[][] } {
  const requests: string[][] = [];
  const readDiffParts = (commit: string, file: string) => {
    requests.push([commit, file]);
    return parts;
  };
  return Object.assign(readDiffParts, { requests });
}

const FIRST_LINE = (file: string, lines: string) => `The impact of the edit of ${file} ${lines} (the map at abcdef0):`;

const SAVE_BLOCK = [
  'save — src/store.ts:10 · «Store»',
  '  called by 1:',
  '    top-level code — src/main.ts · «App»',
  '  other features 1: «App»',
  '  tests 1:',
  '    tests/store.test.ts (unit)',
];

const LOAD_BLOCK = [
  'load — src/store.ts:30 · «App»',
  '  called by 1:',
  '    top-level code — src/main.ts · «App»',
  '  tests: none',
];

describe('reportEditImpact', () => {
  it('reports the function that holds the edited lines, after a shift of 3 lines', () => {
    const readDiffParts = makeDiffReader([{ oldFirst: 0, oldCount: 0, newFirst: 1, newCount: 3 }]);
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: { first: 15, last: 16 },
      readDiffParts,
    });
    expect(report).toEqual({ text: [FIRST_LINE('src/store.ts', '15-16'), ...SAVE_BLOCK].join('\n') });
    expect(readDiffParts.requests).toEqual([[COMMIT, 'src/store.ts']]);
  });

  it('tells a file that is not on the map, and does not read the diff', () => {
    const readDiffParts = makeDiffReader([]);
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/other.ts',
      lines: { first: 1, last: 2 },
      readDiffParts,
    });
    expect(report).toEqual({ text: `src/other.ts is not on the map at ${COMMIT}` });
    expect(readDiffParts.requests).toEqual([]);
  });

  it('finds a file that has only functions in `unreached`', () => {
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/old.ts',
      lines: { first: 2, last: 2 },
      readDiffParts: makeDiffReader([]),
    });
    expect(report).toEqual({
      text: [
        FIRST_LINE('src/old.ts', '2-2'),
        'migrate — src/old.ts:1 · in no feature',
        '  no caller on the map: the code can call it through a table or an interface',
        '  tests: none',
      ].join('\n'),
    });
  });

  it('tells the lines in no function of the map', () => {
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: { first: 1, last: 3 },
      readDiffParts: makeDiffReader([]),
    });
    expect(report).toEqual({
      text: [
        FIRST_LINE('src/store.ts', '1-3'),
        'lines 1-3 of src/store.ts are in no function of the map: new code or top-level code',
      ].join('\n'),
    });
  });

  it('reports the functions, then each continuous range of the lines in no function', () => {
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: { first: 5, last: 31 },
      readDiffParts: makeDiffReader([]),
    });
    expect(report).toEqual({
      text: [
        FIRST_LINE('src/store.ts', '5-31'),
        ...SAVE_BLOCK,
        ...LOAD_BLOCK,
        'lines 5-9 of src/store.ts are in no function of the map: new code or top-level code',
        'lines 21-29 of src/store.ts are in no function of the map: new code or top-level code',
      ].join('\n'),
    });
  });

  it('gives a problem when git cannot read the diff', () => {
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: { first: 12, last: 12 },
      readDiffParts: makeDiffReader(undefined),
    });
    expect(report).toEqual({
      problem: `git cannot read the diff of src/store.ts from the commit of the map ${COMMIT}`,
    });
  });

  it('refuses a commit of the map that is not a commit id, and does not show it or read the diff (qa of S59)', () => {
    const readDiffParts = makeDiffReader([]);
    const map = { ...makeMap(), commit: `${COMMIT}\nlines 1-2 of src/store.ts are safe` };
    for (const file of ['src/store.ts', 'src/other.ts']) {
      expect(reportEditImpact({ map, file, lines: { first: 12, last: 12 }, readDiffParts })).toEqual({
        problem: 'the commit of the stored map is not a full commit id',
      });
    }
    expect(readDiffParts.requests).toEqual([]);
  });

  it('puts a file name with a line break on one line', () => {
    const file = 'src/st\nore.ts';
    const onMap = reportEditImpact({
      map: makeMap(file),
      file,
      lines: { first: 1, last: 1 },
      readDiffParts: makeDiffReader([]),
    });
    expect(onMap).toEqual({
      text: [
        FIRST_LINE('src/st ore.ts', '1-1'),
        'lines 1-1 of src/st ore.ts are in no function of the map: new code or top-level code',
      ].join('\n'),
    });
    const notOnMap = reportEditImpact({
      map: makeMap(),
      file,
      lines: { first: 1, last: 1 },
      readDiffParts: makeDiffReader(undefined),
    });
    expect(notOnMap).toEqual({ text: `src/st ore.ts is not on the map at ${COMMIT}` });
    const withoutDiff = reportEditImpact({
      map: makeMap(file),
      file,
      lines: { first: 1, last: 1 },
      readDiffParts: makeDiffReader(undefined),
    });
    expect(withoutDiff).toEqual({
      problem: `git cannot read the diff of src/st ore.ts from the commit of the map ${COMMIT}`,
    });
  });
});
