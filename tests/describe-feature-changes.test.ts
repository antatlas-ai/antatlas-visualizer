import { describe, expect, it } from 'vitest';
import type { DiffPart, FeatureChangeGroup } from '../src/code-map-contract/feature-changes-schema.ts';
import {
  canShowChanges,
  cutDiffParts,
  describeChangeMark,
  describeChangeRange,
  describeChangesProblem,
  describeFunctionName,
  describeLastChange,
  describeLineCounts,
  describePartHead,
  findCodeLanguage,
  listChangedModules,
  numberDiffLines,
} from '../src/show-code-map/web-page/map-view/describe-feature-changes.ts';

// The texts of the changes of a feature (S50, S53).

const LAST_VIEW = '27018b5'.padEnd(40, '0');
const COMMIT = '41c62be'.padEnd(40, '0');

const group = (overrides: Partial<FeatureChangeGroup>): FeatureChangeGroup => ({
  featureId: 'n1',
  featureName: 'Page',
  change: 'changed',
  changedSince: LAST_VIEW,
  functions: [],
  files: [],
  ...overrides,
});

const change = (file: string, name: string) => ({
  file,
  name,
  line: 1,
  state: 'modified' as const,
  addedLineCount: 1,
  removedLineCount: 0,
  parts: [],
});

describe('the line of the mark in the panel of the feature', () => {
  it('tells the number of the changed functions of the rule by function (S52)', () => {
    const changedFunctions = [
      { file: 'a.ts', name: 'App', line: 1 },
      { file: 'b.ts', name: 'save', line: 4 },
    ];
    expect(describeChangeMark({ change: 'changed', changedModules: ['a.ts', 'b.ts'], changedFunctions })).toBe(
      '2 functions of this feature changed since your last view.',
    );
    expect(
      describeChangeMark({
        change: 'changed',
        changedModules: ['a.ts'],
        changedFunctions: changedFunctions.slice(0, 1),
      }),
    ).toBe('1 function of this feature changed since your last view.');
  });

  it('tells the files of a mark of the rule by file, and the new and the changed files of a new feature', () => {
    expect(describeChangeMark({ change: 'changed', changedModules: ['a.ts', 'b.ts'] })).toBe(
      'The code of this feature changed in 2 files since your last view.',
    );
    expect(
      describeChangeMark({ change: 'new', changedModules: ['a.ts', 'b.ts', 'c.ts'], newModules: ['a.ts', 'b.ts'] }),
    ).toBe('New feature: it is not in the earlier map. 2 new files, 1 changed file.');
    expect(describeChangeMark({ change: 'changed' })).toBe(
      'The code of this feature changed. The map does not tell which files.',
    );
  });

  it('gives the button «Show the changes» only to a feature with its own mark «changed» (S54)', () => {
    expect(canShowChanges({ change: 'changed' })).toBe(true);
    expect(canShowChanges({ change: 'new' })).toBe(false);
    expect(canShowChanges({})).toBe(false);
  });
});

describe('the texts of the panel «Changes» (S53)', () => {
  it('tells the commit of the last view and the commit of the map, or why each file shows only its last commit', () => {
    expect(describeChangeRange(group({}), COMMIT)).toBe(
      'Since your last view at commit 27018b5. The map is at 41c62be.',
    );
    expect(describeChangesProblem(group({}))).toBeUndefined();
    expect(describeChangeRange(group({ problem: 'commit-unknown' }), COMMIT)).toBeUndefined();
    expect(describeChangesProblem(group({ problem: 'commit-unknown' }))).toBe(
      'Git does not have commit 27018b5 of your last view. Each file shows its last commit. Mark the feature as viewed: then the panel shows all of the next changes.',
    );
    const lastChange = { commit: 'e45559b'.padEnd(40, '0'), subject: 'stage(S50b): Show the changed lines' };
    expect(describeLastChange({ lastChange })).toBe(
      'Last commit of the file: e45559b · stage(S50b): Show the changed lines',
    );
  });

  it('lists each changed module with its changed functions, and names the top-level code of a file', () => {
    const groups = [
      group({ functions: [change('App.tsx', 'App'), change('App.tsx', 'App.tsx')] }),
      group({ featureId: 'n2', featureName: 'Panel', functions: [change('FeaturePanel.tsx', 'FeaturePanel')] }),
      group({ featureId: 'n3', featureName: 'Old mark', files: [{ file: 'old.ts', state: 'modified' }] }),
    ];
    expect(listChangedModules(groups)).toEqual([
      {
        file: 'App.tsx',
        functions: [
          { name: 'App()', featureName: 'Page' },
          { name: 'the code at the top of the file', featureName: 'Page' },
        ],
      },
      { file: 'FeaturePanel.tsx', functions: [{ name: 'FeaturePanel()', featureName: 'Panel' }] },
      { file: 'old.ts', functions: [] },
    ]);
    expect(describeFunctionName(change('App.tsx', 'App.tsx'))).toBe('the code at the top of the file');
  });

  it('tells the counts of the lines, the head of a part and the language of a file', () => {
    expect(describeLineCounts({ addedLineCount: 12, removedLineCount: 1, parts: [] })).toEqual({
      text: '+12 −1',
      label: '12 lines added, 1 line removed',
    });
    expect(describePartHead({ oldLine: 180, newLine: 186, heading: 'function FeatureCard({', lines: [] })).toBe(
      'line 186 · function FeatureCard({',
    );
    expect(['a.tsx', 'a.ts', 'a.mts', 'a.jsx', 'a.js'].map(findCodeLanguage)).toEqual([
      'tsx',
      'typescript',
      'typescript',
      'jsx',
      'javascript',
    ]);
  });
});

describe('the lines of the parts', () => {
  const part = (oldLine: number, count: number): DiffPart => ({
    oldLine,
    newLine: oldLine,
    lines: Array.from({ length: count }, (_, index) => ({ kind: 'context' as const, text: `${oldLine + index}` })),
  });

  it('cuts the parts after the limit of the lines', () => {
    const parts = [part(1, 150), part(300, 100), part(500, 10)];
    expect(cutDiffParts(parts, 200).map((shownPart) => shownPart.lines.length)).toEqual([150, 50]);
    expect(cutDiffParts(parts, 400)).toEqual(parts);
  });

  it('gives each line its old and new number, as an editor shows them, and a different key', () => {
    const numbered = numberDiffLines({
      oldLine: 10,
      newLine: 12,
      lines: [
        { kind: 'context', text: 'a' },
        { kind: 'removed', text: 'b' },
        { kind: 'added', text: 'c' },
        { kind: 'added', text: 'd' },
        { kind: 'context', text: 'e' },
      ],
    });
    expect(numbered.map(({ key, oldNumber, newNumber }) => [key, oldNumber, newNumber])).toEqual([
      ['10-12', 10, 12],
      ['11-13', 11, undefined],
      ['12-13', undefined, 13],
      ['12-14', undefined, 14],
      ['12-15', 12, 15],
    ]);
  });
});
