import { describe, expect, it } from 'vitest';
import type { TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import { buildVisibleTree, findBranchesBelowRoot } from '../src/show-code-map/web-page/map-view/collapse-branches.ts';
import { layoutTree } from '../src/show-code-map/web-page/map-view/layout-tree.ts';
import {
  findNestedFeatureBranch,
  nestFeatureParts,
} from '../src/show-code-map/web-page/map-view/nest-feature-parts.ts';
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

/** The tree as text: `id[child child]`, to compare the shape in one line. */
const formatShape = (root: TreeNode): string =>
  root.children.length === 0 ? root.id : `${root.id}[${root.children.map(formatShape).join(' ')}]`;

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

describe('one box for each feature on the page', () => {
  it('moves a part below the box of its feature, after the children of the box', () => {
    const full = treeWithParts();
    expect(formatShape(nestFeatureParts(full, collectTestFeatures(full)))).toBe('n0[n1[n3 n2[n4]] n5[n6]]');
  });

  it('moves the parts in their order, also deep in the tree', () => {
    // n0 → n1 → n2 «engine» (the load of a module, no children), n3 and n4 (its parts), n5
    const full = node('n0', {
      children: [
        node('n1', {
          children: [
            node('n2', { kind: 'file', feature: { ...guessed('engine'), parts: ['n3', 'n4'] } }),
            node('n3', { children: [node('n6')] }),
            node('n5'),
            node('n4'),
          ],
        }),
      ],
    });
    expect(formatShape(nestFeatureParts(full, collectTestFeatures(full)))).toBe('n0[n1[n2[n3[n6] n4] n5]]');
  });

  it('keeps a tree without parts as it is', () => {
    const full = node('n0', { children: [node('n1', { feature: guessed('user'), children: [node('n2')] })] });
    expect(nestFeatureParts(full, collectTestFeatures(full))).toEqual(full);
  });

  it('does not change the full tree', () => {
    const full = treeWithParts();
    nestFeatureParts(full, collectTestFeatures(full));
    expect(formatShape(full)).toBe('n0[n1[n3] n2[n4] n5[n6]]');
  });

  it('shows each feature one time after «Collapse all»', async () => {
    const full = treeWithParts();
    const features = collectTestFeatures(full);
    const nested = nestFeatureParts(full, features);
    const { root, hiddenCounts } = buildVisibleTree(nested, findBranchesBelowRoot(nested));
    const layout = await layoutTree(root, features, hiddenCounts);
    expect(layout.nodes.map((current) => current.id)).toEqual(['n0', 'n1', 'n5']);
    expect(layout.nodes.filter((current) => current.data.label.includes('◆ namer'))).toHaveLength(1);
    expect(layout.nodes.find((current) => current.id === 'n1')?.data.label).toMatch(/▸ \+3$/);
  });
});

describe('the branch of a feature on the page', () => {
  it('keeps the parts of a module out of the shared code of a feature that loads the module again', () => {
    // n0 → n1 «engine» (the load of a module) → n3
    //    → n2 (a part of «engine») → n4
    //    → n5 «namer» (the load of a module) → n6 (it loads the module of «engine» again: repeat of n1)
    const full = node('n0', {
      children: [
        node('n1', { kind: 'file', feature: { ...guessed('engine'), parts: ['n2'] }, children: [node('n3')] }),
        node('n2', { children: [node('n4')] }),
        node('n5', {
          kind: 'file',
          feature: guessed('namer'),
          children: [node('n6', { kind: 'file', mark: 'repeat', ref: 'n1' })],
        }),
      ],
    });
    const features = collectTestFeatures(full);
    const nested = nestFeatureParts(full, features);
    const namer = features.find((feature) => feature.name === 'namer');
    if (!namer) throw new Error('the test tree has no feature «namer»');
    const branch = findNestedFeatureBranch(indexNodes(full), indexNodes(nested), namer);
    expect([...branch.sharedNodes].sort()).toEqual(['n1', 'n3']);
    expect([...branch.highlighted].sort()).toEqual(['n0', 'n5', 'n6']);
  });

  it('highlights the box of a feature on the path to an action in a part of the feature', () => {
    const full = treeWithParts();
    full.children[1]?.children.push(node('n7', { feature: guessed('rename') }));
    const features = collectTestFeatures(full);
    const nested = nestFeatureParts(full, features);
    const rename = features.find((feature) => feature.name === 'rename');
    if (!rename) throw new Error('the test tree has no feature «rename»');
    const branch = findNestedFeatureBranch(indexNodes(full), indexNodes(nested), rename);
    expect([...branch.highlighted].sort()).toEqual(['n0', 'n1', 'n2', 'n7']);
    expect([...branch.featureNodes]).toEqual(['n7']);
  });
});
