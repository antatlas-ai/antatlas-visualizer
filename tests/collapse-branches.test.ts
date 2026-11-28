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
import { computeFitZoom, layoutTree } from '../src/show-code-map/web-page/map-view/layout-tree.ts';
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

describe('the layout of a collapsed tree', () => {
  it('shows the number of the hidden nodes on a collapsed node', async () => {
    const { root, hiddenCounts } = buildVisibleTree(tree(), new Set(['n1']));
    const layout = await layoutTree(root, collectTestFeatures(tree()), hiddenCounts);
    const user = layout.nodes.find((current) => current.id === 'n1');
    expect(user?.data.label).toMatch(/▸ \+4$/);
    expect(user?.data).toMatchObject({ isBranch: true });
    expect(user?.className).toContain('tree-node--collapsed');
    expect(user?.domAttributes).toEqual({ 'aria-expanded': false });
    expect(layout.nodes.find((current) => current.id === 'n7')?.domAttributes).toEqual({ 'aria-expanded': true });
    const leaf = layout.nodes.find((current) => current.id === 'n6');
    expect(leaf?.data.isBranch).toBe(false);
    expect(leaf?.domAttributes).toBeUndefined();
  });

  it('shows the name of a feature only on the node of the feature, not on its parts', async () => {
    const layout = await layoutTree(treeWithParts(), collectTestFeatures(treeWithParts()));
    const feature = layout.nodes.find((current) => current.id === 'n1');
    expect(feature?.data.label.split('\n')[0]).toBe('◆ namer');
    expect(feature?.className).toContain('tree-node--feature');
    const part = layout.nodes.find((current) => current.id === 'n2');
    expect(part?.data.label).not.toContain('◆');
    expect(part?.className).not.toContain('tree-node--feature');
  });

  it('keeps the id of a link when other branches change', async () => {
    const open = await layoutTree(tree(), collectTestFeatures(tree()));
    const { root, hiddenCounts } = buildVisibleTree(tree(), new Set(['n1']));
    const closed = await layoutTree(root, collectTestFeatures(tree()), hiddenCounts);
    const link = (layout: typeof open) => layout.edges.find((edge) => edge.target === 'n8')?.id;
    expect(link(closed)).toBe(link(open));
  });

  it('gives the zoom at which the tree fits into the view, with the padding of React Flow', () => {
    expect(computeFitZoom({ width: 4000, height: 500 }, { width: 1000, height: 800 })).toBeCloseTo(0.225);
    expect(computeFitZoom({ width: 0, height: 0 }, { width: 1000, height: 800 })).toBe(1);
  });
});
