import { describe, expect, it } from 'vitest';
import type { TreeNode } from '../src/shared/map.ts';
import { allBranches, featureBranches, pathsTo, toggle, visibleTree, without } from '../src/web/lib/collapse.ts';
import { fitZoom, layoutTree } from '../src/web/lib/layout.ts';

const node = (id: string, extra: Partial<TreeNode> = {}): TreeNode => ({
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
function tree(): TreeNode {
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

const ids = (root: TreeNode): string[] => {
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
    const { root, hidden } = visibleTree(full, new Set(['n1']));
    expect(ids(root)).toEqual(['n0', 'n1', 'n6', 'n7', 'n8']);
    expect(hidden).toEqual(new Map([['n1', 4]]));
    expect(ids(full)).toHaveLength(9);
  });

  it('ignores a collapsed node without children', () => {
    const { root, hidden } = visibleTree(tree(), new Set(['n6']));
    expect(ids(root)).toHaveLength(9);
    expect(hidden.size).toBe(0);
  });

  it('collapses all: the page shows the root and its children', () => {
    const collapsed = allBranches(tree());
    expect([...collapsed].sort()).toEqual(['n1', 'n2', 'n3', 'n7']);
    expect(ids(visibleTree(tree(), collapsed).root)).toEqual(['n0', 'n1', 'n6', 'n7']);
  });

  it('collapses each feature with children: the user expands one part at a time', () => {
    const collapsed = featureBranches(tree());
    expect([...collapsed].sort()).toEqual(['n1', 'n2']);
    const expanded = toggle(collapsed, 'n1');
    expect(ids(visibleTree(tree(), expanded).root)).toEqual(['n0', 'n1', 'n2', 'n5', 'n6', 'n7', 'n8']);
    expect(toggle(expanded, 'n1')).toEqual(collapsed);
  });

  it('expands the nodes of a selected feature', () => {
    expect(without(new Set(['n1', 'n2', 'n7']), ['n0', 'n1', 'n2', 'n3'])).toEqual(new Set(['n7']));
  });

  it('finds the paths from the root to shared code in other branches', () => {
    expect([...pathsTo(tree(), new Set(['n4', 'n8']))].sort()).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n7', 'n8']);
    expect(pathsTo(tree(), new Set())).toEqual(new Set());
  });
});

describe('the layout of a collapsed tree', () => {
  it('shows the number of the hidden nodes on a collapsed node', async () => {
    const { root, hidden } = visibleTree(tree(), new Set(['n1']));
    const layout = await layoutTree(root, hidden);
    const user = layout.nodes.find((current) => current.id === 'n1');
    expect(user?.data.label).toMatch(/▸ \+4$/);
    expect(user?.data).toMatchObject({ branch: true });
    expect(user?.className).toContain('tree-node--collapsed');
    expect(user?.domAttributes).toEqual({ 'aria-expanded': false });
    expect(layout.nodes.find((current) => current.id === 'n7')?.domAttributes).toEqual({ 'aria-expanded': true });
    const leaf = layout.nodes.find((current) => current.id === 'n6');
    expect(leaf?.data.branch).toBe(false);
    expect(leaf?.domAttributes).toBeUndefined();
  });

  it('keeps the id of a link when other branches change', async () => {
    const open = await layoutTree(tree());
    const { root, hidden } = visibleTree(tree(), new Set(['n1']));
    const closed = await layoutTree(root, hidden);
    const link = (layout: typeof open) => layout.edges.find((edge) => edge.target === 'n8')?.id;
    expect(link(closed)).toBe(link(open));
  });

  it('gives the zoom at which the tree fits into the view, with the padding of React Flow', () => {
    expect(fitZoom({ width: 4000, height: 500 }, { width: 1000, height: 800 })).toBeCloseTo(0.225);
    expect(fitZoom({ width: 0, height: 0 }, { width: 1000, height: 800 })).toBe(1);
  });
});
