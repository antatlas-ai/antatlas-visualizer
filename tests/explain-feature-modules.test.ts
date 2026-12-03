import { describe, expect, it } from 'vitest';
import type { Feature, TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import {
  describeModuleReason,
  explainFeatureModules,
} from '../src/show-code-map/web-page/map-view/explain-feature-modules.ts';

// Why a module is in a feature (S51). The entry calls `cards` (src/cards.ts), which calls `tags` and `height` of
// src/layout.ts and the feature `badge` (src/badge.ts). `badge` calls `tags` again: a `repeat` node. `report`
// (src/report.ts) calls `height` again, and `save` of an interface (src/store.ts, no code).
function node(
  id: string,
  name: string,
  file: string,
  children: TreeNode[] = [],
  extra: Partial<TreeNode> = {},
): TreeNode {
  return { id, name, kind: 'function', file, line: 1, children, ...extra };
}

const root = node(
  'n0',
  'src/index.ts',
  'src/index.ts',
  [
    node('n1', 'cards', 'src/cards.ts', [
      node('n2', 'tags', 'src/layout.ts'),
      node('n3', 'height', 'src/layout.ts'),
      node('n4', 'badge', 'src/badge.ts', [node('n5', 'tags', 'src/layout.ts', [], { mark: 'repeat', ref: 'n2' })]),
    ]),
    node('n6', 'report', 'src/report.ts', [
      node('n7', 'height', 'src/layout.ts', [], { mark: 'repeat', ref: 'n3' }),
      node('n8', 'save', 'src/store.ts', [], { isAbstract: true }),
    ]),
  ],
  { kind: 'file' },
);

const feature = (id: string, name: string, modules: string[], parent?: string): Feature => ({
  id,
  name,
  source: 'file',
  nodes: [id],
  modules,
  ...(parent && { parent }),
});

const FEATURES = [
  feature('n1', 'Cards', ['src/badge.ts', 'src/cards.ts', 'src/layout.ts']),
  feature('n4', 'Badge', ['src/badge.ts', 'src/layout.ts'], 'n1'),
  feature('n6', 'Report', ['src/layout.ts', 'src/report.ts', 'src/store.ts']),
];

describe('explainFeatureModules', () => {
  const index = indexNodes(root);
  const explain = (id: string) =>
    Object.fromEntries(explainFeatureModules(index, FEATURES, FEATURES.find((item) => item.id === id) as Feature));

  it('tells the own functions of a feature in a file, and the features below it that have the file', () => {
    expect(explain('n1')).toEqual({
      'src/badge.ts': { ownFunctions: [], calledFunctions: [], belowFeatures: ['Badge'] },
      'src/cards.ts': { ownFunctions: ['cards'], calledFunctions: [], belowFeatures: [] },
      'src/layout.ts': { ownFunctions: ['tags', 'height'], calledFunctions: [], belowFeatures: ['Badge'] },
    });
  });

  it('tells the functions that a feature calls as shared code, and the functions without code', () => {
    expect(explain('n4')['src/layout.ts']).toEqual({ ownFunctions: [], calledFunctions: ['tags'], belowFeatures: [] });
    expect(explain('n6')).toEqual({
      'src/layout.ts': { ownFunctions: [], calledFunctions: ['height'], belowFeatures: [] },
      'src/report.ts': { ownFunctions: ['report'], calledFunctions: [], belowFeatures: [] },
      'src/store.ts': { ownFunctions: [], calledFunctions: ['save'], belowFeatures: [] },
    });
  });

  it('tells the reasons as one line, with at most 4 names in each part', () => {
    expect(
      describeModuleReason({
        ownFunctions: ['a', 'b', 'c', 'd', 'e', 'f'],
        calledFunctions: ['g'],
        belowFeatures: ['Badge'],
      }),
    ).toBe('its code: a, b, c, d +2 · calls: g · through: Badge');
    expect(describeModuleReason({ ownFunctions: [], calledFunctions: [], belowFeatures: ['Badge'] })).toBe(
      'through: Badge',
    );
  });
});
