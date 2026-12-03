import { describe, expect, it } from 'vitest';
import type { Feature, TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import type { FeatureChangeGroup } from '../src/code-map-contract/feature-changes-schema.ts';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import {
  findAffectedFeatures,
  findNodeFeatures,
} from '../src/show-code-map/web-page/map-view/find-affected-features.ts';

// The features that call a changed function (S53). `App` (app.ts) calls `panel` (panel.ts), which calls `tags`
// (tags.ts). `report` (report.ts) calls `tags` again: a `repeat` node. The features: «Page» (App), «Panel»
// (panel, below «Page») and «Report» (report).
function node(
  id: string,
  name: string,
  file: string,
  children: TreeNode[] = [],
  extra: Partial<TreeNode> = {},
): TreeNode {
  return { id, name, kind: 'function', file, line: 1, endLine: 9, children, ...extra };
}

const root = node(
  'n0',
  'index.ts',
  'index.ts',
  [
    node('n1', 'App', 'app.ts', [node('n2', 'panel', 'panel.ts', [node('n3', 'tags', 'tags.ts')])]),
    node('n4', 'report', 'report.ts', [node('n5', 'tags', 'tags.ts', [], { mark: 'repeat', ref: 'n3' })]),
  ],
  { kind: 'file' },
);

const FEATURES: Feature[] = [
  { id: 'n1', name: 'Page', source: 'file', nodes: ['n1'], modules: ['app.ts', 'panel.ts', 'tags.ts'] },
  { id: 'n2', name: 'Panel', source: 'file', nodes: ['n2'], parent: 'n1', modules: ['panel.ts', 'tags.ts'] },
  { id: 'n4', name: 'Report', source: 'file', nodes: ['n4'], modules: ['report.ts', 'tags.ts'] },
];

const changedGroup = (featureId: string, featureName: string, file: string, name: string): FeatureChangeGroup => ({
  featureId,
  featureName,
  change: 'changed',
  functions: [{ file, name, line: 1, state: 'modified', addedLineCount: 1, removedLineCount: 0, parts: [] }],
  files: [],
});

describe('findAffectedFeatures', () => {
  const index = indexNodes(root);
  const featureByNode = findNodeFeatures(index, FEATURES);

  it('gives the feature of each node: its own nodes, without the nodes of the features below it', () => {
    expect(Object.fromEntries(featureByNode)).toEqual({ n1: 'n1', n2: 'n2', n3: 'n2', n4: 'n4', n5: 'n4' });
  });

  it('gives the features that call a changed function: through a call of shared code, and the caller above', () => {
    // `tags` of «Panel» changed: «Report» calls it again (the `repeat` node).
    expect(
      findAffectedFeatures(index, FEATURES, featureByNode, [changedGroup('n2', 'Panel', 'tags.ts', 'tags')]),
    ).toEqual([{ featureId: 'n4', featureName: 'Report', calls: [{ name: 'tags', callerFile: 'report.ts' }] }]);
    // `panel` changed: «Page» calls it from `App`.
    expect(
      findAffectedFeatures(index, FEATURES, featureByNode, [changedGroup('n2', 'Panel', 'panel.ts', 'panel')]),
    ).toEqual([{ featureId: 'n1', featureName: 'Page', calls: [{ name: 'panel', callerFile: 'app.ts' }] }]);
  });

  it('does not give a feature that changed itself, and the top-level code of a file has no call', () => {
    const groups = [changedGroup('n2', 'Panel', 'panel.ts', 'panel'), changedGroup('n1', 'Page', 'app.ts', 'app.ts')];
    expect(findAffectedFeatures(index, FEATURES, featureByNode, groups)).toEqual([]);
  });
});
