import type { FeatureTreeNode } from './feature-tree.ts';

// A small call tree where two features call the same function (S53, S56a). `App` (app.ts) calls `panel`
// (panel.ts), which calls `tags` (tags.ts). `report` (report.ts) calls `tags` again: a `repeat` node. The
// features: «Page» (App), «Panel» (panel, below «Page») and «Report» (report). The tests of `findNodeFeatures`
// and of `findAffectedFeatures` use this tree, and `collectTestFeatures` makes the list `features` from it.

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

/** The root of the tree: the file `index.ts`. */
export const SHARED_CALL_TREE = node(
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
