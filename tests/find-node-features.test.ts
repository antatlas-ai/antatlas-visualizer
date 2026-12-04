import { describe, expect, it } from 'vitest';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import { findNodeFeatures } from '../src/code-map-contract/find-node-features.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

// The feature of each node (S53, S56a). `App` (app.ts) calls `panel` (panel.ts), which calls `tags` (tags.ts).
// `report` (report.ts) calls `tags` again: a `repeat` node. The features: «Page» (App), «Panel» (panel, below
// «Page») and «Report» (report).
function node(
  id: string,
  name: string,
  file: string,
  children: FeatureTreeNode[] = [],
  extra: Partial<FeatureTreeNode> = {},
): FeatureTreeNode {
  return { id, name, kind: 'function', file, line: 1, endLine: 9, children, ...extra };
}

const feature = (name: string): Partial<FeatureTreeNode> => ({ feature: { name, source: 'file' } });

const ROOT = node(
  'n0',
  'index.ts',
  'index.ts',
  [
    node(
      'n1',
      'App',
      'app.ts',
      [node('n2', 'panel', 'panel.ts', [node('n3', 'tags', 'tags.ts')], feature('Panel'))],
      feature('Page'),
    ),
    node(
      'n4',
      'report',
      'report.ts',
      [node('n5', 'tags', 'tags.ts', [], { mark: 'repeat', ref: 'n3' })],
      feature('Report'),
    ),
  ],
  { kind: 'file' },
);

describe('findNodeFeatures', () => {
  it('gives the feature of each node: its own nodes, without the nodes of the features below it', () => {
    const featureByNode = findNodeFeatures(indexNodes(ROOT), collectTestFeatures(ROOT));
    expect(Object.fromEntries(featureByNode)).toEqual({ n1: 'n1', n2: 'n2', n3: 'n2', n4: 'n4', n5: 'n4' });
  });
});
