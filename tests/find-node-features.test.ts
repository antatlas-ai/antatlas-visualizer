import { describe, expect, it } from 'vitest';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import { findNodeFeatures } from '../src/code-map-contract/find-node-features.ts';
import { collectTestFeatures } from './support/feature-tree.ts';
import { SHARED_CALL_TREE } from './support/shared-call-tree.ts';

// The feature of each node (S53, S56a), on the tree of `tests/support/shared-call-tree.ts`.
describe('findNodeFeatures', () => {
  it('gives the feature of each node: its own nodes, without the nodes of the features below it', () => {
    const featureByNode = findNodeFeatures(indexNodes(SHARED_CALL_TREE), collectTestFeatures(SHARED_CALL_TREE));
    expect(Object.fromEntries(featureByNode)).toEqual({ n1: 'n1', n2: 'n2', n3: 'n2', n4: 'n4', n5: 'n4' });
  });
});
