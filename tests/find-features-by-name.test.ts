import { describe, expect, it } from 'vitest';
import { findFeaturesByName } from '../src/make-feature-card/index.ts';

// The command `card` finds the feature of `--feature` (S62c): an id first, then the exact name. «Read» is the name of
// two features below different parents. The feature `n4` has the name `n1`: an id wins over a name.

const MAP = {
  features: [
    { id: 'n1', name: 'Load config' },
    { id: 'n2', name: 'Read', parent: 'n1' },
    { id: 'n3', name: 'Make store' },
    { id: 'n4', name: 'n1', parent: 'n3' },
    { id: 'n5', name: 'Read', parent: 'n4' },
  ],
};

describe('findFeaturesByName', () => {
  it('finds the feature with the id, also when another feature has the id as its name', () => {
    expect(findFeaturesByName(MAP, 'n2')).toEqual([{ id: 'n2', path: ['Load config', 'Read'] }]);
    expect(findFeaturesByName(MAP, 'n1')).toEqual([{ id: 'n1', path: ['Load config'] }]);
  });

  it('finds the feature with the exact name', () => {
    expect(findFeaturesByName(MAP, 'Make store')).toEqual([{ id: 'n3', path: ['Make store'] }]);
    expect(findFeaturesByName(MAP, 'make store')).toEqual([]);
    expect(findFeaturesByName(MAP, 'Make')).toEqual([]);
  });

  it('finds each feature with the name, with its path, in the order of the map', () => {
    expect(findFeaturesByName(MAP, 'Read')).toEqual([
      { id: 'n2', path: ['Load config', 'Read'] },
      { id: 'n5', path: ['Make store', 'n1', 'Read'] },
    ]);
  });

  it('gives an empty list for an unknown value', () => {
    expect(findFeaturesByName(MAP, 'n99999')).toEqual([]);
    expect(findFeaturesByName(MAP, '')).toEqual([]);
  });
});
