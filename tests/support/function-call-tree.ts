import type { TestFile } from '../../src/code-map-contract/code-map-schema.ts';
import type { FeatureTreeNode } from './feature-tree.ts';

// A small call tree for the queries of the callers and of the tests of a function (S56b). `App` (app.ts) calls
// `panel` (panel.ts), which calls `tags` (tags.ts). `tags` calls `walk`, and `walk` calls itself: a `recursion`
// node. `report` (report.ts) calls `tags` again: a `repeat` node. The top-level code of `config.ts` calls `tags`
// too. The features: «Page» (App), «Panel» (panel, below «Page») and «Report» (report). `collectTestFeatures`
// makes the list `features` from it.

function node(
  id: string,
  name: string,
  file: string,
  children: FeatureTreeNode[] = [],
  extra: Partial<FeatureTreeNode> = {},
): FeatureTreeNode {
  return { id, name, kind: 'function', file, line: 1, endLine: 9, children, ...extra };
}

/** The lines of `walk`: each node of a function has the lines of the function. */
const WALK_LINES: Partial<FeatureTreeNode> = { line: 20, endLine: 29 };

const feature = (name: string): Partial<FeatureTreeNode> => ({ feature: { name, source: 'file' } });

/** The root of the tree: the file `index.ts`. */
export const FUNCTION_CALL_TREE = node(
  'n0',
  'index.ts',
  'index.ts',
  [
    node(
      'n1',
      'App',
      'app.ts',
      [
        node(
          'n2',
          'panel',
          'panel.ts',
          [
            node('n3', 'tags', 'tags.ts', [
              node(
                'n4',
                'walk',
                'tags.ts',
                [node('n5', 'walk', 'tags.ts', [], { ...WALK_LINES, mark: 'recursion', ref: 'n4' })],
                WALK_LINES,
              ),
            ]),
          ],
          feature('Panel'),
        ),
      ],
      feature('Page'),
    ),
    node(
      'n6',
      'report',
      'report.ts',
      [node('n7', 'tags', 'tags.ts', [], { mark: 'repeat', ref: 'n3' })],
      feature('Report'),
    ),
    node('n8', 'config.ts', 'config.ts', [node('n9', 'tags', 'tags.ts', [], { mark: 'repeat', ref: 'n3' })], {
      kind: 'file',
    }),
  ],
  { kind: 'file' },
);

/** The test files of the map of `FUNCTION_CALL_TREE`, in the order of their paths. No test calls `walk`. */
export const FUNCTION_CALL_TESTS: TestFile[] = [
  { file: 'tests/app.e2e.ts', type: 'e2e', nodes: ['n1', 'n2', 'n3'] },
  { file: 'tests/cli.test.ts', type: 'integration', nodes: [] },
  { file: 'tests/report.test.ts', type: 'unit', nodes: ['n6'] },
  { file: 'tests/tags.test.ts', type: 'unit', nodes: ['n3'] },
];
