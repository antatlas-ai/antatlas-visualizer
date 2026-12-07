import { describe, expect, it } from 'vitest';
import { findAdjacentFeatures, MAX_ADJACENT_FEATURES } from '../src/make-task-card/index.ts';
import { makeAdjacentMap } from './support/adjacent-feature-map.ts';
import { findFeatureId } from './support/task-card-map.ts';

// The adjacent features of the selected features of a task (S68g): the parent, the callers, the called features.

const short = (features: ReturnType<typeof findAdjacentFeatures>) =>
  features.map(({ name, relation, selectedName, callCount }) => ({ name, relation, selectedName, callCount }));

describe('findAdjacentFeatures', () => {
  it('gives the parent, then the callers with the most calls first, then the called features', () => {
    const map = makeAdjacentMap();
    const features = findAdjacentFeatures(map, [findFeatureId(map, 'Show the board')]);
    expect(short(features)).toEqual([
      { name: 'Show the page', relation: 'parent', selectedName: 'Show the board', callCount: 0 },
      { name: 'Show the sidebar', relation: 'caller', selectedName: 'Show the board', callCount: 2 },
      { name: 'Command line', relation: 'caller', selectedName: 'Show the board', callCount: 1 },
      { name: 'Read the map', relation: 'called', selectedName: 'Show the board', callCount: 1 },
    ]);
  });

  it('gives the description and the file of the feature node', () => {
    const map = makeAdjacentMap();
    const [parent, sidebar] = findAdjacentFeatures(map, [findFeatureId(map, 'Show the board')]);
    expect(parent).toMatchObject({
      description: 'Shows the page of the map! It has two parts.',
      mainFile: 'src/page/App.tsx',
    });
    expect(sidebar?.description).toBeUndefined();
    expect(sidebar?.mainFile).toBe('src/page/show-sidebar.ts');
  });

  it('skips the selected features and the repeats', () => {
    const map = makeAdjacentMap();
    const ids = ['Show the board', 'Command line'].map((name) => findFeatureId(map, name));
    const features = findAdjacentFeatures(map, ids);
    expect(short(features)).toEqual([
      { name: 'Show the page', relation: 'parent', selectedName: 'Show the board', callCount: 0 },
      { name: 'Show the sidebar', relation: 'caller', selectedName: 'Show the board', callCount: 2 },
      // Two selected features call «Read the map»: one feature in the list, with the sum of the calls.
      { name: 'Read the map', relation: 'called', selectedName: 'Show the board', callCount: 2 },
    ]);
  });

  it('gives no parent for a top feature, and nothing for an unknown id', () => {
    const map = makeAdjacentMap();
    const features = findAdjacentFeatures(map, [findFeatureId(map, 'Read the map'), 'n999']);
    // Equal numbers of calls keep the order of the tree.
    expect(short(features)).toEqual([
      { name: 'Command line', relation: 'caller', selectedName: 'Read the map', callCount: 1 },
      { name: 'Show the board', relation: 'caller', selectedName: 'Read the map', callCount: 1 },
    ]);
  });

  it('gives at most 8 features', () => {
    const map = makeAdjacentMap({ callerCount: 10 });
    const features = findAdjacentFeatures(map, [findFeatureId(map, 'Show the board')]);
    expect(MAX_ADJACENT_FEATURES).toBe(8);
    expect(features).toHaveLength(8);
    expect(features.slice(0, 3).map(({ name }) => name)).toEqual(['Show the page', 'Show the sidebar', 'Command line']);
  });
});
