import { describe, expect, it } from 'vitest';
import type { DiffPart, FeatureChanges } from '../src/code-map-contract/feature-changes-schema.ts';
import {
  cutDiffParts,
  describeChangeMark,
  describeChangeRange,
  describeChangesProblem,
  describeLastChange,
  describeLineCounts,
  describePartHead,
  hasChangedFiles,
  listKeyedDiffLines,
} from '../src/show-code-map/web-page/map-view/describe-feature-changes.ts';

// The texts of the changes of a new or changed feature (S50).

const LAST_VIEW = '27018b5'.padEnd(40, '0');
const COMMIT = '41c62be'.padEnd(40, '0');

describe('the line of the mark in the panel', () => {
  it('tells the number of the changed files since the last view, and the new and the changed files of a new feature', () => {
    const changedModules = ['a.ts', 'b.ts', 'c.ts', 'd.ts', 'e.ts', 'f.ts'];
    expect(describeChangeMark({ change: 'changed', changedModules })).toBe(
      'The code of this feature changed in 6 files since your last view.',
    );
    expect(describeChangeMark({ change: 'changed', changedModules: ['a.ts'] })).toBe(
      'The code of this feature changed in 1 file since your last view.',
    );
    expect(
      describeChangeMark({ change: 'new', changedModules: ['a.ts', 'b.ts', 'c.ts'], newModules: ['a.ts', 'b.ts'] }),
    ).toBe('New feature: it is not in the earlier map. 2 new files, 1 changed file.');
    expect(describeChangeMark({ change: 'new', changedModules: [] })).toBe(
      'New feature: it is not in the earlier map. No file of it changed.',
    );
  });

  it('tells that the map does not know the files, and shows the button only with changed files', () => {
    expect(describeChangeMark({ change: 'changed' })).toBe(
      'The code of this feature changed. The map does not tell which files.',
    );
    expect(describeChangeMark({ change: 'new' })).toBe('New feature: it is not in the earlier map.');
    expect(hasChangedFiles({ change: 'changed', changedModules: ['a.ts'] })).toBe(true);
    expect(hasChangedFiles({ change: 'changed' })).toBe(false);
    expect(hasChangedFiles({ change: 'new', changedModules: [] })).toBe(false);
    expect(hasChangedFiles({ changedModules: ['a.ts'] })).toBe(false);
  });
});

describe('the texts of the dialog «Changes in …»', () => {
  const changes: FeatureChanges = { featureId: 'n1', changedSince: LAST_VIEW, commit: COMMIT, files: [] };

  it('tells the commit of the last view and the commit of the map, or why the files have no lines', () => {
    expect(describeChangeRange(changes)).toBe('Since your last view at commit 27018b5. The map is at 41c62be.');
    expect(describeChangesProblem(changes)).toBeUndefined();
    const unknownCommit = { ...changes, problem: 'commit-unknown' as const };
    expect(describeChangeRange(unknownCommit)).toBeUndefined();
    expect(describeChangesProblem(unknownCommit)).toBe(
      'Git does not have commit 27018b5 of your last view. Each file shows its last commit. Mark the feature as viewed: then the dialog shows all of the next changes.',
    );
    expect(describeChangesProblem({ featureId: 'n1', commit: COMMIT, files: [], problem: 'last-view-unknown' })).toBe(
      'The map does not know the commit of your last view. Each file shows its last commit. Mark the feature as viewed: then the dialog shows all of the next changes.',
    );
  });

  it('tells the last commit of a file without the commit of the last view (fix of S50)', () => {
    const lastChange = { commit: 'e45559b'.padEnd(40, '0'), subject: 'stage(S50b): Show the changed lines' };
    expect(describeLastChange({ file: 'a.ts', state: 'modified', lastChange })).toBe(
      'Last commit of the file: e45559b · stage(S50b): Show the changed lines',
    );
    expect(describeLastChange({ file: 'a.ts', state: 'modified' })).toBeUndefined();
  });

  it('tells the counts of the lines, and the first line and the line of git of a part', () => {
    expect(describeLineCounts({ addedLineCount: 12, removedLineCount: 1, parts: [] })).toEqual({
      text: '+12 −1',
      label: '12 lines added, 1 line removed',
    });
    const part: DiffPart = { oldLine: 180, newLine: 186, heading: 'function FeatureCard({', lines: [] };
    expect(describePartHead(part)).toBe('line 186 · function FeatureCard({');
    expect(describePartHead({ oldLine: 1, newLine: 0, lines: [] })).toBe('line 1');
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
    const cut = cutDiffParts(parts, 200);
    expect(cut.map((shownPart) => shownPart.lines.length)).toEqual([150, 50]);
    expect(cut[1]?.lines.at(-1)?.text).toBe('349');
    expect(cutDiffParts(parts, 400)).toEqual(parts);
  });

  it('gives each line of a part a different key from its old line and its new line', () => {
    const keys = listKeyedDiffLines({
      oldLine: 10,
      newLine: 12,
      lines: [
        { kind: 'context', text: 'a' },
        { kind: 'removed', text: 'b' },
        { kind: 'added', text: 'c' },
        { kind: 'added', text: 'd' },
        { kind: 'context', text: 'e' },
      ],
    }).map(({ key }) => key);
    expect(keys).toEqual(['10-12', '11-13', '12-13', '12-14', '12-15']);
  });
});
