import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readFeatureFile } from '../src/analysed-repo/feature-file.ts';
import { buildMap, findTarget } from '../src/build-code-map/index.ts';
import type { Feature, TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import { countOwnFunctions } from '../src/code-map-contract/find-features-to-split.ts';
import { runNamer } from '../src/name-and-describe-features/index.ts';
import { moveEmptyLoadEntries } from '../src/name-and-describe-features/move-empty-load-entries.ts';
import { EMPTY_LOAD_ENTRIES, SubFeatureLanguageModel, writeEmptyLoadRepo } from './support/large-feature-repo.ts';

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function makeEmptyLoadRepo(): string {
  const repo = realpathSync(mkdtempSync(join(tmpdir(), 'antatlas-move-')));
  folders.push(repo);
  writeEmptyLoadRepo(repo);
  return repo;
}

let count = 0;
const node = (name: string, file: string, line: number, children: TreeNode[] = []): TreeNode => ({
  id: `n${count++}`,
  name,
  kind: name === file ? 'file' : 'function',
  file,
  line,
  children,
});
const feature = (load: TreeNode, name: string): Feature => ({
  id: load.id,
  name,
  source: 'file',
  nodes: [load.id],
  modules: [load.file],
});

describe('the move of an entry on a load without code (S35)', () => {
  /** The entry file loads `update-map.ts`; `runUpdate` and `runCheck` call two functions `updateMap` of it. */
  function sameNameTree() {
    const load = node('update-map.ts', 'update-map.ts', 1);
    const firstCall = node('updateMap', 'update-map.ts', 5, [node('storeMap', 'update-map.ts', 9)]);
    const secondCall = node('updateMap', 'update-map.ts', 20);
    const root = node('cli.ts', 'cli.ts', 1, [
      load,
      node('runUpdate', 'index.ts', 3, [firstCall]),
      node('runCheck', 'index.ts', 8, [secondCall]),
    ]);
    return { root, load, firstCall };
  }

  it('gives the entry the function of the main call, and `line` when another node has the same file and name', () => {
    const { root, load, firstCall } = sameNameTree();
    const entries = [
      { name: 'Update the map', description: 'Builds the map.', file: 'update-map.ts' },
      { name: 'Run the update', file: 'index.ts', function: 'runUpdate' },
    ];
    const moved = moveEmptyLoadEntries(root, entries, [
      { feature: feature(load, 'Update the map'), mainCall: firstCall },
    ]);
    expect(moved.namedFeatures).toEqual([
      { name: 'Update the map', description: 'Builds the map.', file: 'update-map.ts', function: 'updateMap', line: 5 },
      entries[1],
    ]);
    expect(moved.movedEntries).toEqual([{ name: 'Update the map', file: 'update-map.ts', mainCall: firstCall }]);
  });

  it('does not move an entry when its new fields find another node: two functions with one name on one line (qa of S36)', () => {
    const load = node('update-map.ts', 'update-map.ts', 1);
    const otherCall = node('updateMap', 'update-map.ts', 5);
    const mainCall = node('updateMap', 'update-map.ts', 5, [node('storeMap', 'update-map.ts', 9)]);
    const root = node('cli.ts', 'cli.ts', 1, [
      load,
      node('runCheck', 'index.ts', 8, [otherCall]),
      node('runUpdate', 'index.ts', 3, [mainCall]),
    ]);
    const entries = [{ name: 'Update the map', file: 'update-map.ts' }];
    const moved = moveEmptyLoadEntries(root, entries, [{ feature: feature(load, 'Update the map'), mainCall }]);
    expect(moved).toEqual({ namedFeatures: entries, movedEntries: [] });
  });

  it('does not move an entry with a function, or the entry of a feature without a main call', () => {
    const { root, load } = sameNameTree();
    const entries = [{ name: 'Update the map', file: 'update-map.ts' }];
    const moved = moveEmptyLoadEntries(root, entries, [
      { feature: feature(load, 'Update the map'), mainCall: undefined },
    ]);
    expect(moved).toEqual({ namedFeatures: entries, movedEntries: [] });
  });

  it('name: moves the feature to the main call before the rounds, without the model', async () => {
    const repo = makeEmptyLoadRepo();
    const target = findTarget(repo);
    const languageModel = new SubFeatureLanguageModel();
    const messages: string[] = [];
    const output = { info: (text: string) => messages.push(text), error: () => undefined };
    const result = await runNamer(target, output, { languageModel });
    expect(result.isComplete).toBe(true);
    expect(languageModel.requests).toEqual([]);
    expect(readFeatureFile(repo)).toEqual([EMPTY_LOAD_ENTRIES[0], { ...EMPTY_LOAD_ENTRIES[1], function: 'updateMap' }]);
    expect(messages).toContain(
      'antatlas-viz: the feature «Update the map» moves from the load of src/update/update-map.ts to updateMap: the load has no code of its own.',
    );

    // The feature holds the code of its module now, below the feature that calls the module.
    const map = await buildMap(target, readFeatureFile(repo));
    const updates = map.features.find((candidate) => candidate.name === 'Updates');
    const updateTheMap = map.features.find((candidate) => candidate.name === 'Update the map');
    expect(updateTheMap?.parent).toBe(updates?.id);
    expect(updateTheMap && countOwnFunctions(indexNodes(map.root), map.features, updateTheMap)).toBe(2);

    // The next run has nothing to move.
    messages.length = 0;
    await runNamer(target, output, { languageModel });
    expect(messages.some((text) => text.includes('moves from the load'))).toBe(false);
  });

  it('name: does not move an entry when the code changed during the build of the map (qa of S36)', async () => {
    const repo = makeEmptyLoadRepo();
    const messages: string[] = [];
    const output = { info: () => undefined, error: (text: string) => messages.push(text) };
    await runNamer(findTarget(repo), output, {
      languageModel: new SubFeatureLanguageModel(),
      isCodeUnchanged: () => false,
    });
    expect(readFeatureFile(repo)).toEqual(EMPTY_LOAD_ENTRIES);
    expect(messages).toContain('antatlas-viz: the code changed during the build of the map. The entries do not move.');
  });
});
