import { describe, expect, it } from 'vitest';
import type { TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import {
  buildVisibleTree,
  findBranchesBelowRoot,
  findCollapsibleFeatures,
  findPathsTo,
  removeIds,
  toggleId,
} from '../src/show-code-map/web-page/map-view/collapse-branches.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

const node = (id: string, extra: Partial<FeatureTreeNode> = {}): FeatureTreeNode => ({
  id,
  name: id,
  kind: 'function',
  file: 'a.js',
  line: 1,
  children: [],
  ...extra,
});
const guessed = (name: string) => ({ name, source: 'guessed' as const });

// n0 → n1 «user» → n2 «login» → n3 → n4
//                → n5
//    → n6 «report» (no children)
//    → n7 → n8
function tree(): FeatureTreeNode {
  return node('n0', {
    children: [
      node('n1', {
        feature: guessed('user'),
        children: [
          node('n2', { feature: guessed('login'), children: [node('n3', { children: [node('n4')] })] }),
          node('n5'),
        ],
      }),
      node('n6', { feature: guessed('report') }),
      node('n7', { children: [node('n8')] }),
    ],
  });
}

// n0 → n1 «namer» (the load of a module) → n3
//    → n2 (a part of «namer») → n4
//    → n5 → n6
function treeWithParts(): FeatureTreeNode {
  return node('n0', {
    children: [
      node('n1', { kind: 'file', feature: { ...guessed('namer'), parts: ['n2'] }, children: [node('n3')] }),
      node('n2', { children: [node('n4')] }),
      node('n5', { children: [node('n6')] }),
    ],
  });
}

const listIds = (root: TreeNode): string[] => {
  const result: string[] = [];
  const visit = (current: TreeNode): void => {
    result.push(current.id);
    current.children.forEach(visit);
  };
  visit(root);
  return result;
};

describe('the collapse of branches', () => {
  it('hides the nodes below a collapsed node and counts them', () => {
    const full = tree();
    const { root, hiddenCounts } = buildVisibleTree(full, new Set(['n1']));
    expect(listIds(root)).toEqual(['n0', 'n1', 'n6', 'n7', 'n8']);
    expect(hiddenCounts).toEqual(new Map([['n1', 4]]));
    expect(listIds(full)).toHaveLength(9);
  });

  it('ignores a collapsed node without children', () => {
    const { root, hiddenCounts } = buildVisibleTree(tree(), new Set(['n6']));
    expect(listIds(root)).toHaveLength(9);
    expect(hiddenCounts.size).toBe(0);
  });

  it('collapses all: the page shows the root and its children', () => {
    const collapsed = findBranchesBelowRoot(tree());
    expect([...collapsed].sort()).toEqual(['n1', 'n2', 'n3', 'n7']);
    expect(listIds(buildVisibleTree(tree(), collapsed).root)).toEqual(['n0', 'n1', 'n6', 'n7']);
  });

  it('collapses each feature with children: the user expands one part at a time', () => {
    const collapsed = findCollapsibleFeatures(tree(), collectTestFeatures(tree()));
    expect([...collapsed].sort()).toEqual(['n1', 'n2']);
    const expanded = toggleId(collapsed, 'n1');
    expect(listIds(buildVisibleTree(tree(), expanded).root)).toEqual(['n0', 'n1', 'n2', 'n5', 'n6', 'n7', 'n8']);
    expect(toggleId(expanded, 'n1')).toEqual(collapsed);
  });

  it('collapses the parts of a feature too', () => {
    expect(findCollapsibleFeatures(treeWithParts(), collectTestFeatures(treeWithParts()))).toEqual(
      new Set(['n1', 'n2']),
    );
  });

  it('expands the nodes of a selected feature', () => {
    expect(removeIds(new Set(['n1', 'n2', 'n7']), ['n0', 'n1', 'n2', 'n3'])).toEqual(new Set(['n7']));
  });

  it('finds the paths from the root to shared code in other branches', () => {
    expect([...findPathsTo(tree(), new Set(['n4', 'n8']))].sort()).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n7', 'n8']);
    expect(findPathsTo(tree(), new Set())).toEqual(new Set());
  });
});
