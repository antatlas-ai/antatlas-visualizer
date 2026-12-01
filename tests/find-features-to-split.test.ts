import { describe, expect, it } from 'vitest';
import type { NodeFeature } from '../src/build-code-map/find-features.ts';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import {
  countOwnFunctions,
  findFeaturesToSplit,
  MIN_FUNCTIONS_TO_SPLIT,
} from '../src/code-map-contract/find-features-to-split.ts';
import { collectTestFeatures, type FeatureTreeNode } from './support/feature-tree.ts';

let count = 0;
function node(
  name: string,
  children: FeatureTreeNode[] = [],
  more: Partial<Pick<FeatureTreeNode, 'kind' | 'mark' | 'ref' | 'isAbstract'>> & { feature?: string } = {},
): FeatureTreeNode {
  const { feature, ...nodeFields } = more;
  const featureField: { feature?: NodeFeature } =
    feature === undefined ? {} : { feature: { name: feature, source: 'file' } };
  return {
    id: `n${count++}`,
    name,
    kind: 'function',
    file: `src/${name}.ts`,
    line: 1,
    children,
    ...nodeFields,
    ...featureField,
  };
}

/** `count` functions without calls. */
const leaves = (prefix: string, functionCount: number): FeatureTreeNode[] =>
  Array.from({ length: functionCount }, (_, index) => node(`${prefix}${index}`));

function mapOf(root: FeatureTreeNode) {
  return { root, features: collectTestFeatures(root) };
}

const splitNames = (root: FeatureTreeNode): string[] => findFeaturesToSplit(mapOf(root)).map(({ name }) => name);

describe('the features to split (S32, S34)', () => {
  it('gives a feature with 10 functions of its own or more', () => {
    expect(MIN_FUNCTIONS_TO_SPLIT).toBe(10);
    // The feature node is a function too: 1 + 9 = 10.
    const large = node('large', leaves('a', 9), { feature: 'Large' });
    const small = node('small', leaves('b', 8), { feature: 'Small' });
    const root = node('main.ts', [large, small], { kind: 'file' });
    expect(splitNames(root)).toEqual(['Large']);
  });

  it('does not count the load of a file, a node with a mark and a function without code', () => {
    const target = node('shared', leaves('s', 3));
    const feature = node(
      'feature',
      [
        ...leaves('c', 5),
        node('loaded.ts', [], { kind: 'file' }),
        node('shared', [], { mark: 'repeat', ref: target.id }),
        node('feature', [], { mark: 'recursion' }),
        node('Store.save', [], { kind: 'method', isAbstract: true }),
      ],
      { feature: 'Feature' },
    );
    const root = node('main.ts', [feature, target], { kind: 'file' });
    const map = mapOf(root);
    const featureOfNode = map.features.find(({ name }) => name === 'Feature');
    expect(featureOfNode && countOwnFunctions(indexNodes(root), map.features, featureOfNode)).toBe(6);
  });

  it('counts the parts of a feature on the load of its module', () => {
    // The feature node is the load of `page.ts`; its parts are the calls of the parent into the module.
    const load = node('page.ts', [], { kind: 'file' });
    const parts = leaves('page', 10).map((part) => ({ ...part, file: 'page.ts' }));
    load.feature = { name: 'Page', source: 'file', parts: parts.map((part) => part.id) };
    const root = node('main.ts', [load, ...parts], { kind: 'file' });
    const map = mapOf(root);
    expect(map.features[0]?.nodes).toHaveLength(11);
    expect(splitNames(root)).toEqual(['Page']);
  });

  it('counts only the rest of the code of a feature that has features below it', () => {
    const subFeature = node('search', leaves('s', 12), { feature: 'Search' });
    const withSmallRest = node('page', [subFeature, ...leaves('p', 8)], { feature: 'Page' });
    expect(splitNames(withSmallRest)).toEqual(['Search']);
    const otherSubFeature = node('search', leaves('t', 3), { feature: 'Search' });
    const withLargeRest = node('page', [otherSubFeature, ...leaves('q', 9)], { feature: 'Page' });
    expect(splitNames(withLargeRest)).toEqual(['Page']);
  });

  it('has no limit of depth: a sub-feature of level 4 with 10 functions is in the list', () => {
    const level4 = node('level4', leaves('d', 9), { feature: 'Level 4' });
    const level3 = node('level3', [level4], { feature: 'Level 3' });
    const level2 = node('level2', [level3], { feature: 'Level 2' });
    const level1 = node('level1', [level2], { feature: 'Level 1' });
    const map = mapOf(level1);
    expect(map.features.map(({ name, parent }) => [name, parent])).toEqual([
      ['Level 1', undefined],
      ['Level 2', level1.id],
      ['Level 3', level2.id],
      ['Level 4', level3.id],
    ]);
    expect(splitNames(level1)).toEqual(['Level 4']);
  });
});
