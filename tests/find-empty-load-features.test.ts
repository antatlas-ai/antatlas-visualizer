import { describe, expect, it } from 'vitest';
import type { NodeFeature } from '../src/build-code-map/find-features.ts';
import { findEmptyLoadFeatures } from '../src/code-map-contract/find-empty-load-features.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

let count = 0;
const node = (
  name: string,
  file: string,
  children: FeatureTreeNode[] = [],
  more: Partial<FeatureTreeNode> = {},
): FeatureTreeNode => ({
  id: `n${count++}`,
  name,
  kind: name === file ? 'file' : 'function',
  file,
  line: 1,
  children,
  ...more,
});
const named = (name: string, parts?: string[]): { feature: NodeFeature } => ({
  feature: { name, source: 'file', ...(parts ? { parts } : {}) },
});
const mapOf = (root: FeatureTreeNode) => ({ root, features: collectTestFeatures(root) });
const summarize = (root: FeatureTreeNode) =>
  findEmptyLoadFeatures(mapOf(root)).map(({ feature, mainCall }) => [feature.name, mainCall?.name]);

/**
 * The shape of `update-code-map` (S35): the entry loads `update/index.ts` and calls `runUpdate` of it,
 * a part of the feature «Updates». The index loads `update-map.ts` and `check-map.ts`, and only the
 * functions of the index and of `update-map.ts` call them: the two loads get no parts.
 */
function updateApp() {
  const checkMap = node('checkMap', 'check-map.ts', [node('readGitState', 'git.ts'), node('compareCommits', 'git.ts')]);
  const checkMapWithoutEntry = node('checkMapWithoutEntry', 'check-map.ts');
  const storeMap = node('storeMap', 'update-map.ts', [checkMap, node('writeMap', 'map-file.ts')]);
  const updateMap = node('updateMap', 'update-map.ts', [storeMap]);
  const runUpdate = node('runUpdate', 'update/index.ts', [updateMap]);
  const checkMapLoad = node('check-map.ts', 'check-map.ts', [], named('Check the map'));
  const updateMapLoad = node('update-map.ts', 'update-map.ts', [], named('Update the map'));
  const index = node('update/index.ts', 'update/index.ts', [checkMapLoad, updateMapLoad]);
  index.feature = named('Updates', [runUpdate.id, checkMapWithoutEntry.id]).feature;
  const root = node('cli.ts', 'cli.ts', [index, runUpdate, checkMapWithoutEntry]);
  return { root, index, runUpdate, updateMap, storeMap, checkMap, checkMapWithoutEntry, checkMapLoad, updateMapLoad };
}

describe('the features on a load without code (S35)', () => {
  it('gives the main call into the module of each feature on a load without code', () => {
    const app = updateApp();
    expect(summarize(app.root)).toEqual([
      ['Check the map', 'checkMap'],
      ['Update the map', 'updateMap'],
    ]);
  });

  it('takes the call with the largest branch: a call from the same file is not a call into the module', () => {
    const app = updateApp();
    // `checkMapWithoutEntry` is a call into `check-map.ts` too, but `checkMap` has the larger branch.
    // `storeMap` is in the file of `updateMap`: it is not a call into the module.
    const [checkMapLoad, updateMapLoad] = findEmptyLoadFeatures(mapOf(app.root));
    expect(checkMapLoad?.mainCall).toBe(app.checkMap);
    expect(updateMapLoad?.mainCall).toBe(app.updateMap);
  });

  it('does not take a call that is a feature, or a call outside the code of the feature above', () => {
    const app = updateApp();
    app.updateMap.feature = named('Update the stored map').feature;
    // `checkMap` is in the branch of the feature «Update the stored map» now: only the smaller call
    // into `check-map.ts` stays in the code of «Updates».
    // Each call into `update-map.ts` is in the feature «Update the stored map»: no main call.
    expect(summarize(app.root)).toEqual([
      ['Check the map', 'checkMapWithoutEntry'],
      ['Update the map', undefined],
    ]);
    app.checkMapWithoutEntry.feature = named('Check without the entry').feature;
    expect(summarize(app.root)).toEqual([
      ['Check the map', undefined],
      ['Update the map', undefined],
    ]);
  });

  it('does not give a load with a function of its own, or a feature with parts', () => {
    const app = updateApp();
    app.checkMapLoad.children = [node('loadRules', 'check-map.ts')];
    expect(summarize(app.root)).toEqual([['Update the map', 'updateMap']]);
    // «Updates» is a load with parts: the parts give it its code.
    expect(summarize(app.root).map(([name]) => name)).not.toContain('Updates');
  });

  it('looks for the main call of a feature at the top in the code outside each feature', () => {
    const main = node('runTool', 'tool.ts', [node('helper', 'cli.ts')]);
    const load = node('tool.ts', 'tool.ts', [], named('Tool'));
    const root = node('cli.ts', 'cli.ts', [load, node('start', 'cli.ts', [main])]);
    root.kind = 'file';
    expect(summarize(root)).toEqual([['Tool', 'runTool']]);
  });
});
