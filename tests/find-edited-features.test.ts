import { describe, expect, it } from 'vitest';
import type { Feature } from '../src/code-map-contract/code-map-schema.ts';
import {
  type FeatureEdits,
  findEditedFeatures,
  findOutsideEdits,
  markEditedFeatures,
} from '../src/show-code-map/web-page/map-view/find-edited-features.ts';

function feature(id: string, modules: string[]): Feature {
  return { id, name: id, source: 'file', nodes: [id], modules };
}

const FEATURES = [
  feature('store', ['src/log.ts', 'src/store.ts']),
  feature('report', ['src/log.ts']),
  feature('countdown', ['src/math.ts']),
];

describe('findEditedFeatures', () => {
  it('gives the features whose modules have a changed file, with these files', () => {
    expect(findEditedFeatures(FEATURES, ['src/store.ts', 'src/math.ts', 'README.md'])).toEqual(
      new Map([
        ['store', ['src/store.ts']],
        ['countdown', ['src/math.ts']],
      ]),
    );
  });

  it('marks each feature that uses a shared file', () => {
    expect([...findEditedFeatures(FEATURES, ['src/log.ts']).keys()]).toEqual(['store', 'report']);
  });

  it('gives no feature without changed files, or when no module changed', () => {
    expect(findEditedFeatures(FEATURES, []).size).toBe(0);
    expect(findEditedFeatures(FEATURES, ['src/config.ts', 'package-lock.json']).size).toBe(0);
  });
});

// app («page») → «button» and «panel»; «store» is next to it
const TREE_FEATURES: Feature[] = [
  feature('page', ['src/page/main.ts', 'src/page/button.ts', 'src/log.ts']),
  { ...feature('button', ['src/page/button.ts']), parent: 'page' },
  { ...feature('icon', ['src/page/button.ts']), parent: 'button' },
  feature('store', ['src/store/store.ts', 'src/log.ts']),
];
const MAP_FILES = ['bin/app.ts', 'src/page/main.ts', 'src/store/store.ts', 'tests/page.test.ts'];

describe('findOutsideEdits', () => {
  it('marks the top feature of the folder of a file that is in no feature, not the features below it', () => {
    const edits = findOutsideEdits(TREE_FEATURES, ['src/page/new.ts', 'src/store/new.ts'], MAP_FILES);
    expect(edits.filesById).toEqual(
      new Map([
        ['page', ['src/page/new.ts']],
        ['store', ['src/store/new.ts']],
      ]),
    );
    expect(edits.unreachedFiles).toEqual([]);
  });

  it('marks each top feature that has files of the folder', () => {
    expect([...findOutsideEdits(TREE_FEATURES, ['src/new.ts'], MAP_FILES).filesById.keys()]).toEqual(['page', 'store']);
  });

  it('marks a feature below another one when only the lower one has files of the folder', () => {
    const features = [
      feature('page', ['src/page/main.ts']),
      { ...feature('icon', ['src/icons/icon.ts']), parent: 'page' },
    ];
    expect([...findOutsideEdits(features, ['src/icons/new.ts'], MAP_FILES).filesById.keys()]).toEqual(['icon']);
  });

  it('gives a file of a folder without a feature to «Not reached»: a test, or a new folder', () => {
    const files = ['tests/page.test.ts', 'tests/new.test.ts', 'src/new-folder/a.ts', 'src/page/below/b.ts'];
    const edits = findOutsideEdits(TREE_FEATURES, files, MAP_FILES);
    expect(edits.filesById.size).toBe(0);
    expect(edits.unreachedFiles).toEqual(files);
  });

  it('does not count a file of a feature, and a file that is not code of the map', () => {
    const files = [
      'src/page/button.ts',
      'package.json',
      'tsconfig.json',
      'src/page/index.html',
      '.eslintrc',
      'Makefile',
    ];
    expect(findOutsideEdits(TREE_FEATURES, files, [...MAP_FILES, '.'])).toEqual({
      filesById: new Map(),
      unreachedFiles: [],
    });
  });
});

describe('markEditedFeatures', () => {
  const ITEMS: readonly (Feature & FeatureEdits)[] = FEATURES;

  it('gives the edited files to the features with changes while «Live changes» is on', () => {
    const marked = markEditedFeatures(ITEMS, ['src/log.ts'], true);
    expect(marked.map((item) => item.editedFiles)).toEqual([['src/log.ts'], ['src/log.ts'], undefined]);
    expect(marked[2]).toBe(ITEMS[2]);
  });

  it('marks no feature while «Live changes» is off', () => {
    const marked = markEditedFeatures(ITEMS, ['src/log.ts', 'src/math.ts'], false);
    expect(marked).toBe(ITEMS);
    expect(marked.some((item) => 'editedFiles' in item)).toBe(false);
  });

  it('adds the files that are in no feature, and tells them apart (S39a)', () => {
    const outsideFilesById = new Map([['store', ['src/new.ts']]]);
    const [store, report] = markEditedFeatures(ITEMS, ['src/store.ts', 'src/new.ts'], true, outsideFilesById);
    expect(store).toMatchObject({ editedFiles: ['src/store.ts', 'src/new.ts'], outsideFiles: ['src/new.ts'] });
    expect(report).toBe(ITEMS[1]);
    expect(markEditedFeatures(ITEMS, ['src/new.ts'], false, outsideFilesById)).toBe(ITEMS);
  });

  it('gives the same list when no module changed', () => {
    expect(markEditedFeatures(ITEMS, ['README.md'], true)).toBe(ITEMS);
  });
});
