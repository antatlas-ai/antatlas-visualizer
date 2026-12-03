import { mkdtempSync, readFileSync, rmSync, statSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAP_FILE_PATH, readMapFile, type StoredCodeMap, writeMapFile } from '../src/analysed-repo/map-file.ts';
import type { Feature, TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import type { DiffPart, FileChange } from '../src/code-map-contract/feature-changes-schema.ts';
import {
  type FileChangesReader,
  markAllFeaturesReviewed,
  markFeatureReviewed,
  readFeatureChanges,
} from '../src/review-feature-changes/index.ts';

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

const COMMIT = 'a'.repeat(40);
const MAP_CHANGED = 'The stored map changed after the page loaded it. Reload the page.';

// The entry calls `login` (new) and `report` (changed).
const MAP: StoredCodeMap = {
  repo: 'my-repo',
  language: 'typescript',
  entry: 'index.ts',
  branch: 'main',
  commit: COMMIT,
  root: {
    id: 'n0',
    name: 'index.ts',
    kind: 'file',
    file: 'index.ts',
    line: 1,
    children: [
      { id: 'n1', name: 'login', kind: 'function', file: 'user.ts', line: 1, children: [] },
      { id: 'n2', name: 'report', kind: 'function', file: 'report.ts', line: 1, children: [] },
    ],
  },
  features: [
    { id: 'n1', name: 'Login', source: 'file', nodes: ['n1'], modules: ['user.ts'], change: 'new' },
    {
      id: 'n2',
      name: 'Report',
      source: 'file',
      nodes: ['n2'],
      modules: ['report.ts'],
      change: 'changed',
      changedModules: ['report.ts'],
      newModules: ['report.ts'],
    },
  ],
};

function makeRepoWithMap(): string {
  const repo = mkdtempSync(join(tmpdir(), 'antatlas-review-'));
  folders.push(repo);
  writeMapFile(repo, MAP);
  return repo;
}

const readChanges = (repo: string) => readMapFile(repo)?.features.map((feature) => [feature.name, feature.change]);

describe('the review of a new or changed feature', () => {
  it('removes the mark of the reviewed feature only, at the same commit', () => {
    const repo = makeRepoWithMap();
    expect(markFeatureReviewed(repo, { commit: COMMIT, entries: ['index.ts'], featureId: 'n1' })).toEqual({
      isReviewed: true,
    });
    expect(readChanges(repo)).toEqual([
      ['Login', undefined],
      ['Report', 'changed'],
    ]);
    expect(readMapFile(repo)?.commit).toBe(COMMIT);
  });

  it('removes the marks of the features below the reviewed feature too: the user saw its full branch (qa of S25)', () => {
    const repo = mkdtempSync(join(tmpdir(), 'antatlas-review-'));
    folders.push(repo);
    // `login` (n1) calls `save` (n3): the feature «Save» is below «Login».
    const save: TreeNode = { id: 'n3', name: 'save', kind: 'function', file: 'db.ts', line: 1, children: [] };
    const root: TreeNode = {
      ...MAP.root,
      children: MAP.root.children.map((node) => (node.id === 'n1' ? { ...node, children: [save] } : node)),
    };
    const saveFeature: Feature = {
      id: 'n3',
      name: 'Save',
      source: 'file',
      nodes: ['n3'],
      parent: 'n1',
      modules: ['db.ts'],
      change: 'changed',
    };
    const features = MAP.features.map((feature) =>
      feature.id === 'n1' ? { ...feature, modules: ['db.ts', 'user.ts'] } : feature,
    );
    writeMapFile(repo, { ...MAP, root, features: [...features, saveFeature] });
    markFeatureReviewed(repo, { commit: COMMIT, entries: ['index.ts'], featureId: 'n1' });
    expect(readChanges(repo)).toEqual([
      ['Login', undefined],
      ['Report', 'changed'],
      ['Save', undefined],
    ]);
  });

  it('removes the changed and the new modules of the reviewed feature with its mark (S24, S25)', () => {
    const repo = makeRepoWithMap();
    expect(readMapFile(repo)?.features[1]?.changedModules).toEqual(['report.ts']);
    markFeatureReviewed(repo, { commit: COMMIT, entries: ['index.ts'], featureId: 'n2' });
    const report = readMapFile(repo)?.features[1];
    expect(report).not.toHaveProperty('change');
    expect(report).not.toHaveProperty('changedModules');
    expect(report).not.toHaveProperty('newModules');
  });

  it('accepts a feature without a mark and does not write the map', () => {
    const repo = makeRepoWithMap();
    markFeatureReviewed(repo, { commit: COMMIT, entries: ['index.ts'], featureId: 'n1' });
    const text = readFileSync(join(repo, MAP_FILE_PATH), 'utf8');
    expect(markFeatureReviewed(repo, { commit: COMMIT, entries: ['index.ts'], featureId: 'n1' })).toEqual({
      isReviewed: true,
    });
    expect(readFileSync(join(repo, MAP_FILE_PATH), 'utf8')).toBe(text);
  });

  it('refuses a review of the map of another commit: the ids of the nodes can point to other features', () => {
    const repo = makeRepoWithMap();
    expect(markFeatureReviewed(repo, { commit: 'b'.repeat(40), entries: ['index.ts'], featureId: 'n1' })).toEqual({
      isReviewed: false,
      problem: MAP_CHANGED,
    });
    expect(readChanges(repo)).toEqual([
      ['Login', 'new'],
      ['Report', 'changed'],
    ]);
  });

  it('refuses a review of the map of other entry files: the ids of the nodes come from the entries', () => {
    const repo = makeRepoWithMap();
    expect(markFeatureReviewed(repo, { commit: COMMIT, entries: ['other.ts'], featureId: 'n1' })).toEqual({
      isReviewed: false,
      problem: MAP_CHANGED,
    });
    // A map with one more entry file (S28b): the ids of the nodes of the tree are other ids.
    expect(
      markFeatureReviewed(repo, { commit: COMMIT, entries: ['index.ts', 'web/main.tsx'], featureId: 'n1' }),
    ).toEqual({
      isReviewed: false,
      problem: MAP_CHANGED,
    });
    expect(readChanges(repo)?.[0]).toEqual(['Login', 'new']);
  });

  it('keeps the modified time of the map file: a review is not a build', () => {
    const repo = makeRepoWithMap();
    const path = join(repo, MAP_FILE_PATH);
    const buildTime = new Date('2026-01-02T03:04:05.678Z');
    utimesSync(path, buildTime, buildTime);
    expect(markFeatureReviewed(repo, { commit: COMMIT, entries: ['index.ts'], featureId: 'n1' })).toEqual({
      isReviewed: true,
    });
    expect(readChanges(repo)?.[0]).toEqual(['Login', undefined]);
    expect(statSync(path).mtimeMs).toBe(buildTime.getTime());
  });

  it('refuses a feature that the map does not have, and a repo without a stored map', () => {
    const repo = makeRepoWithMap();
    expect(markFeatureReviewed(repo, { commit: COMMIT, entries: ['index.ts'], featureId: 'n9' })).toEqual({
      isReviewed: false,
      problem: 'The stored map has no feature with the id n9.',
    });
    const emptyRepo = mkdtempSync(join(tmpdir(), 'antatlas-review-'));
    folders.push(emptyRepo);
    expect(markFeatureReviewed(emptyRepo, { commit: COMMIT, entries: ['index.ts'], featureId: 'n1' })).toEqual({
      isReviewed: false,
      problem: MAP_CHANGED,
    });
  });
});

describe('the review of all of the new and changed features (S33)', () => {
  /** The review of the two marked features of `MAP`, in the map of `COMMIT`. */
  const ALL_SHOWN = { commit: COMMIT, entries: ['index.ts'], featureIds: ['n1', 'n2'] };

  it('removes the marks and the lists of files of each feature in one write, at the same commit', () => {
    const repo = makeRepoWithMap();
    expect(markAllFeaturesReviewed(repo, ALL_SHOWN)).toEqual({ isReviewed: true });
    const map = readMapFile(repo);
    expect(map?.commit).toBe(COMMIT);
    expect(readChanges(repo)).toEqual([
      ['Login', undefined],
      ['Report', undefined],
    ]);
    for (const feature of map?.features ?? []) {
      expect(feature).not.toHaveProperty('changedModules');
      expect(feature).not.toHaveProperty('newModules');
    }
    // The other fields of the features and the tree stay.
    expect(map?.features.map(({ id, name, nodes, modules }) => ({ id, name, nodes, modules }))).toEqual(
      MAP.features.map(({ id, name, nodes, modules }) => ({ id, name, nodes, modules })),
    );
    expect(map?.root).toEqual(MAP.root);
  });

  it('keeps the modified time of the map file, and does not write a map without marks', () => {
    const repo = makeRepoWithMap();
    const path = join(repo, MAP_FILE_PATH);
    const buildTime = new Date('2026-01-02T03:04:05.678Z');
    utimesSync(path, buildTime, buildTime);
    markAllFeaturesReviewed(repo, ALL_SHOWN);
    expect(statSync(path).mtimeMs).toBe(buildTime.getTime());
    const text = readFileSync(path, 'utf8');
    expect(markAllFeaturesReviewed(repo, ALL_SHOWN)).toEqual({ isReviewed: true });
    expect(readFileSync(path, 'utf8')).toBe(text);
  });

  it('refuses the map of another commit or of other entry files, and a repo without a stored map', () => {
    const repo = makeRepoWithMap();
    const refusal = { isReviewed: false, problem: MAP_CHANGED };
    expect(markAllFeaturesReviewed(repo, { ...ALL_SHOWN, commit: 'b'.repeat(40) })).toEqual(refusal);
    expect(markAllFeaturesReviewed(repo, { ...ALL_SHOWN, entries: ['index.ts', 'web/main.tsx'] })).toEqual(refusal);
    expect(readChanges(repo)).toEqual([
      ['Login', 'new'],
      ['Report', 'changed'],
    ]);
    const emptyRepo = mkdtempSync(join(tmpdir(), 'antatlas-review-'));
    folders.push(emptyRepo);
    expect(markAllFeaturesReviewed(emptyRepo, ALL_SHOWN)).toEqual(refusal);
  });

  it('keeps the mark of a feature that the page did not show with a mark: the namer wrote the map again at the same commit (qa of S34)', () => {
    const repo = makeRepoWithMap();
    expect(markAllFeaturesReviewed(repo, { ...ALL_SHOWN, featureIds: ['n2'] })).toEqual({ isReviewed: true });
    expect(readChanges(repo)).toEqual([
      ['Login', 'new'],
      ['Report', undefined],
    ]);
  });
});

describe('the changes of a feature since the last view (S50, S53)', () => {
  const LAST_VIEW = 'b'.repeat(40);
  const SHOWN_MAP = { commit: COMMIT, entries: ['index.ts'] };
  // `page.ts`: `App` at the lines 1-20 holds `onClick` at the lines 5-8. The feature «Page» (App) has the feature
  // «Click» (onClick) below it; both changed. `report` stays without a change.
  const PAGE_MAP: StoredCodeMap = {
    ...MAP,
    root: {
      id: 'n0',
      name: 'index.ts',
      kind: 'file',
      file: 'index.ts',
      line: 1,
      children: [
        {
          id: 'n1',
          name: 'App',
          kind: 'function',
          file: 'page.ts',
          line: 1,
          endLine: 20,
          children: [
            { id: 'n3', name: 'onClick', kind: 'function', file: 'page.ts', line: 5, endLine: 8, children: [] },
          ],
        },
        { id: 'n2', name: 'report', kind: 'function', file: 'report.ts', line: 1, endLine: 3, children: [] },
      ],
    },
    features: [
      {
        id: 'n1',
        name: 'Page',
        source: 'file',
        nodes: ['n1'],
        modules: ['page.ts'],
        change: 'changed',
        changedModules: ['page.ts'],
        changedSince: LAST_VIEW,
        changedFunctions: [{ file: 'page.ts', name: 'App', line: 1 }],
      },
      {
        id: 'n3',
        name: 'Click',
        source: 'file',
        nodes: ['n3'],
        parent: 'n1',
        modules: ['page.ts'],
        change: 'changed',
        changedModules: ['page.ts'],
        changedSince: LAST_VIEW,
        changedFunctions: [{ file: 'page.ts', name: 'onClick', line: 5 }],
      },
      { id: 'n2', name: 'Report', source: 'file', nodes: ['n2'], modules: ['report.ts'] },
    ],
  };
  const part = (newLine: number, text: string): DiffPart => ({
    oldLine: newLine,
    newLine,
    lines: [
      { kind: 'context', text: 'before' },
      { kind: 'added', text },
    ],
  });
  // A change of `App` at the line 13, and a change of `onClick` at the line 7.
  const PAGE_CHANGE: FileChange = {
    file: 'page.ts',
    state: 'modified',
    diff: { addedLineCount: 2, removedLineCount: 0, parts: [part(6, 'click'), part(12, 'app')] },
  };

  /** A fake reader of git: `between` and `last` are the answers of its two reads. */
  function fakeReader(between: FileChange[] | undefined, last: FileChange[] | undefined) {
    return {
      readChangesBetween: vi.fn<FileChangesReader['readChangesBetween']>(() => between),
      readLastChanges: vi.fn<FileChangesReader['readLastChanges']>(() => last),
    };
  }

  function makeRepoWithPageMap(): string {
    const repo = makeRepoWithMap();
    writeMapFile(repo, PAGE_MAP);
    return repo;
  }

  it('gives a group for the feature and for each marked feature below it, and only the parts of each function', () => {
    const repo = makeRepoWithPageMap();
    const reader = fakeReader([PAGE_CHANGE], []);
    const result = readFeatureChanges(repo, { ...SHOWN_MAP, featureId: 'n1' }, reader);
    if (!('changes' in result)) throw new Error(result.problem);
    expect(
      result.changes.groups.map(({ featureName, functions }) => [
        featureName,
        functions.map(({ name, parts }) => [name, parts.map(({ newLine }) => newLine)]),
      ]),
    ).toEqual([
      ['Page', [['App', [12]]]],
      ['Click', [['onClick', [6]]]],
    ]);
    expect(result.changes.groups[0]).toMatchObject({ change: 'changed', changedSince: LAST_VIEW, files: [] });
    expect(result.changes.groups[0]?.functions[0]).toMatchObject({
      file: 'page.ts',
      state: 'modified',
      addedLineCount: 1,
    });
    expect(reader.readChangesBetween).toHaveBeenCalledWith(repo, LAST_VIEW, COMMIT, ['page.ts']);
  });

  /** The parts of each changed function of the groups of «Page»: the first lines and the kinds of the lines. */
  function readPageParts(change: FileChange) {
    const result = readFeatureChanges(
      makeRepoWithPageMap(),
      { ...SHOWN_MAP, featureId: 'n1' },
      fakeReader([change], []),
    );
    if (!('changes' in result)) throw new Error(result.problem);
    return Object.fromEntries(
      result.changes.groups.flatMap(({ functions }) =>
        functions.map(({ name, parts }) => [
          name,
          parts.map(({ oldLine, newLine, lines }) => ({ oldLine, newLine, kinds: lines.map(({ kind }) => kind) })),
        ]),
      ),
    );
  }

  it('gives the old line of a replaced first line to its function, not to the function above it (qa of S53)', () => {
    // The first line of `onClick` (the line 5) changed.
    const diff = {
      addedLineCount: 1,
      removedLineCount: 1,
      parts: [
        {
          oldLine: 4,
          newLine: 4,
          lines: [
            { kind: 'context' as const, text: 'before' },
            { kind: 'removed' as const, text: 'function onClick() {' },
            { kind: 'added' as const, text: 'function onClick(event) {' },
            { kind: 'context' as const, text: 'body' },
          ],
        },
      ],
    };
    expect(readPageParts({ file: 'page.ts', state: 'modified', diff })).toEqual({
      App: [],
      onClick: [{ oldLine: 5, newLine: 5, kinds: ['removed', 'added', 'context'] }],
    });
  });

  it('starts a new part after the lines of a function inside it: each part keeps its true numbers (qa of S53)', () => {
    // Changes of `App` at the lines 3 and 9, and of `onClick` (the lines 5-8) at the line 6, in one part.
    const kinds = ['added', 'context', 'context', 'added', 'context', 'context', 'added', 'context'] as const;
    const diff = {
      addedLineCount: 3,
      removedLineCount: 0,
      parts: [{ oldLine: 3, newLine: 3, lines: kinds.map((kind) => ({ kind, text: kind })) }],
    };
    expect(readPageParts({ file: 'page.ts', state: 'modified', diff })).toEqual({
      App: [
        { oldLine: 3, newLine: 3, kinds: ['added', 'context'] },
        { oldLine: 7, newLine: 9, kinds: ['added', 'context'] },
      ],
      onClick: [{ oldLine: 4, newLine: 5, kinds: ['context', 'added', 'context', 'context'] }],
    });
  });

  it('gives no group for a feature without a change, and the files of a mark of the rule by file', () => {
    const repo = makeRepoWithMap();
    const empty = readFeatureChanges(repo, { ...SHOWN_MAP, featureId: 'n1' }, fakeReader([], []));
    // «Login» is new without a list of files: its group has no file.
    expect(empty).toEqual({
      changes: {
        featureId: 'n1',
        commit: COMMIT,
        groups: [
          {
            featureId: 'n1',
            featureName: 'Login',
            change: 'new',
            problem: 'last-view-unknown',
            functions: [],
            files: [],
          },
        ],
      },
    });
    // «Report» has no commit of the last view: each file shows its last commit (fix of S50).
    const lastChange = {
      file: 'report.ts',
      state: 'modified' as const,
      lastChange: { commit: LAST_VIEW, subject: 'add the report' },
    };
    const report = readFeatureChanges(repo, { ...SHOWN_MAP, featureId: 'n2' }, fakeReader(undefined, [lastChange]));
    expect(report).toMatchObject({
      changes: { groups: [{ featureName: 'Report', problem: 'last-view-unknown', files: [lastChange] }] },
    });
    const unmarked = readFeatureChanges(makeRepoWithPageMap(), { ...SHOWN_MAP, featureId: 'n2' }, fakeReader([], []));
    expect(unmarked).toEqual({ changes: { featureId: 'n2', commit: COMMIT, groups: [] } });
  });

  it('refuses the map of another commit or of other entry files, and an unknown feature', () => {
    const repo = makeRepoWithPageMap();
    const reader = fakeReader([], []);
    expect(readFeatureChanges(repo, { ...SHOWN_MAP, commit: LAST_VIEW, featureId: 'n1' }, reader)).toEqual({
      problem: MAP_CHANGED,
      isMapChanged: true,
    });
    expect(readFeatureChanges(repo, { ...SHOWN_MAP, entries: ['main.ts'], featureId: 'n1' }, reader)).toEqual({
      problem: MAP_CHANGED,
      isMapChanged: true,
    });
    expect(readFeatureChanges(repo, { ...SHOWN_MAP, featureId: 'n9' }, reader)).toEqual({
      problem: 'The stored map has no feature with the id n9.',
      isMapChanged: false,
    });
    expect(reader.readChangesBetween).not.toHaveBeenCalled();
  });

  it('removes the commit of the last view and the changed functions with a review', () => {
    const repo = makeRepoWithPageMap();
    markFeatureReviewed(repo, { ...SHOWN_MAP, featureId: 'n1' });
    const page = readMapFile(repo)?.features[0];
    expect(page).not.toHaveProperty('changedSince');
    expect(page).not.toHaveProperty('changedFunctions');
  });
});
