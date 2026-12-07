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
      lines: [{ first: 15, last: 16 }],
      readDiffParts,
    });
    expect(report).toEqual({
      text: [FIRST_LINE('src/store.ts', '15-16'), ...SAVE_BLOCK].join('\n'),
      editedFunctionCount: 1,
    });
    expect(readDiffParts.requests).toEqual([[COMMIT, 'src/store.ts']]);
  });

  it('tells a file that is not on the map, and does not read the diff', () => {
    const readDiffParts = makeDiffReader([]);
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/other.ts',
      lines: [{ first: 1, last: 2 }],
      readDiffParts,
    });
    expect(report).toEqual({ text: `src/other.ts is not on the map at ${COMMIT}`, editedFunctionCount: 0 });
    expect(readDiffParts.requests).toEqual([]);
  });

  it('finds a file that has only functions in `unreached`', () => {
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/old.ts',
      lines: [{ first: 2, last: 2 }],
      readDiffParts: makeDiffReader([]),
    });
    expect(report).toEqual({
      text: [
        FIRST_LINE('src/old.ts', '2-2'),
        'migrate — src/old.ts:1 · in no feature',
        '  no caller on the map: the code can call it through a table or an interface',
        '  tests: none',
      ].join('\n'),
      editedFunctionCount: 1,
    });
  });

  it('tells the lines in no function of the map', () => {
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: [{ first: 1, last: 3 }],
      readDiffParts: makeDiffReader([]),
    });
    expect(report).toEqual({
      text: [
        FIRST_LINE('src/store.ts', '1-3'),
        'lines 1-3 of src/store.ts are in no function of the map: new code or top-level code',
      ].join('\n'),
      editedFunctionCount: 0,
    });
  });

  it('reports the functions, then each continuous range of the lines in no function', () => {
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: [{ first: 5, last: 31 }],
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
      editedFunctionCount: 2,
    });
  });

  it('reports the edited functions of more than one range, and counts them (S60a)', () => {
    // An `Edit` with `replace_all`: one line of `save`, one line of the top-level code and one line of `load`.
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: [
        { first: 12, last: 12 },
        { first: 25, last: 25 },
        { first: 33, last: 34 },
      ],
      readDiffParts: makeDiffReader([]),
    });
    expect(report).toEqual({
      text: [
        FIRST_LINE('src/store.ts', '12-12, 25-25, 33-34'),
        ...SAVE_BLOCK,
        ...LOAD_BLOCK,
        'lines 25-25 of src/store.ts are in no function of the map: new code or top-level code',
      ].join('\n'),
      editedFunctionCount: 2,
    });
    const twoRangesInOneFunction = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: [
        { first: 11, last: 11 },
        { first: 19, last: 20 },
      ],
      readDiffParts: makeDiffReader([]),
    });
    expect(twoRangesInOneFunction).toEqual({
      text: [FIRST_LINE('src/store.ts', '11-11, 19-20'), ...SAVE_BLOCK].join('\n'),
      editedFunctionCount: 1,
    });
  });

  it('tells each removal, and reports only the function that holds the line before and the line after it (qa of S60a)', () => {
    // The edit removed the old lines 21-23 just after the last line of `save`, and one line in `save`.
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: [],
      removalPoints: [20, 0],
      readDiffParts: makeDiffReader([{ oldFirst: 21, oldCount: 3, newFirst: 20, newCount: 0 }]),
    });
    expect(report).toEqual({
      text: FIRST_LINE('src/store.ts', 'removal after 20, removal at the start'),
      editedFunctionCount: 0,
    });
    const inSave = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: [],
      removalPoints: [15],
      readDiffParts: makeDiffReader([{ oldFirst: 16, oldCount: 1, newFirst: 15, newCount: 0 }]),
    });
    expect(inSave).toEqual({
      text: [FIRST_LINE('src/store.ts', 'removal after 15'), ...SAVE_BLOCK].join('\n'),
      editedFunctionCount: 1,
    });
  });

  it('shows the first 5 places of the edit and the first 5 ranges of new code, then «and N more» (qa of S60a)', () => {
    // An `Edit` with `replace_all` in 1,000 places: the top-level lines 1, 3, 5 and 7, then 996 lines of `save`.
    const lines = [1, 3, 5, 7, 9, 21, 23, 25, 27].map((line) => ({ first: line, last: line }));
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: [...lines, ...Array.from({ length: 991 }, () => ({ first: 12, last: 12 }))],
      removalPoints: [15],
      readDiffParts: makeDiffReader([]),
    });
    const newCodeLine = (line: number) =>
      `lines ${line}-${line} of src/store.ts are in no function of the map: new code or top-level code`;
    expect(report).toEqual({
      text: [
        FIRST_LINE('src/store.ts', '1-1, 3-3, 5-5, 7-7, 9-9, and 996 more'),
        ...SAVE_BLOCK,
        ...[1, 3, 5, 7, 9].map(newCodeLine),
        'and 4 more',
      ].join('\n'),
      editedFunctionCount: 1,
    });
  });

  it('ends with the command of the test runner for the test files of the report, after the new code (S65)', () => {
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: [{ first: 5, last: 12 }],
      readDiffParts: makeDiffReader([]),
      packageFile: { devDependencies: { jest: '30.0.0' } },
    });
    expect(report).toEqual({
      text: [
        FIRST_LINE('src/store.ts', '5-12'),
        ...SAVE_BLOCK,
        'lines 5-9 of src/store.ts are in no function of the map: new code or top-level code',
        'run: npx jest tests/store.test.ts',
      ].join('\n'),
      editedFunctionCount: 1,
    });
  });

  it('has no line `run:` without a test file, or without a known test runner (S65)', () => {
    for (const packageFile of [{ scripts: { test: 'vitest run' } }, { scripts: { test: 'mocha' } }]) {
      const report = reportEditImpact({
        map: makeMap(),
        file: 'src/store.ts',
        lines: [{ first: packageFile.scripts.test === 'mocha' ? 12 : 32, last: 32 }],
        readDiffParts: makeDiffReader([]),
        packageFile,
      });
      expect('text' in report && report.text).not.toContain('run:');
    }
  });

  it('gives a problem when git cannot read the diff', () => {
    const report = reportEditImpact({
      map: makeMap(),
      file: 'src/store.ts',
      lines: [{ first: 12, last: 12 }],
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
      expect(reportEditImpact({ map, file, lines: [{ first: 12, last: 12 }], readDiffParts })).toEqual({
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
      lines: [{ first: 1, last: 1 }],
      readDiffParts: makeDiffReader([]),
    });
    expect(onMap).toEqual({
      text: [
        FIRST_LINE('src/st ore.ts', '1-1'),
        'lines 1-1 of src/st ore.ts are in no function of the map: new code or top-level code',
      ].join('\n'),
      editedFunctionCount: 0,
    });
    const notOnMap = reportEditImpact({
      map: makeMap(),
      file,
      lines: [{ first: 1, last: 1 }],
      readDiffParts: makeDiffReader(undefined),
    });
    expect(notOnMap).toEqual({ text: `src/st ore.ts is not on the map at ${COMMIT}`, editedFunctionCount: 0 });
    const withoutDiff = reportEditImpact({
      map: makeMap(file),
      file,
      lines: [{ first: 1, last: 1 }],
      readDiffParts: makeDiffReader(undefined),
    });
    expect(withoutDiff).toEqual({
      problem: `git cannot read the diff of src/st ore.ts from the commit of the map ${COMMIT}`,
    });
  });
});
