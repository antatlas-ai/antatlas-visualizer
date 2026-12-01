import { describe, expect, it } from 'vitest';
import type { Feature } from '../src/code-map-contract/code-map-schema.ts';
import { findFeaturesToSplit, MIN_MODULES_TO_SPLIT } from '../src/code-map-contract/find-features-to-split.ts';

/** A feature with `moduleCount` modules. */
function feature(id: string, moduleCount: number, parent?: string): Feature {
  const modules = Array.from({ length: moduleCount }, (_, index) => `src/${id}-${index}.ts`);
  return { id, name: id, source: 'guessed', nodes: [id], modules, ...(parent === undefined ? {} : { parent }) };
}

const ids = (features: readonly Feature[]): string[] => features.map(({ id }) => id);

describe('the features to split (S32)', () => {
  it('gives a feature without a feature below it and with 15 modules or more', () => {
    expect(MIN_MODULES_TO_SPLIT).toBe(15);
    const features = [feature('page', 35), feature('server', 15), feature('review', 14)];
    expect(ids(findFeaturesToSplit(features))).toEqual(['page', 'server']);
  });

  it('does not give a large feature that has a feature below it', () => {
    const features = [feature('namer', 24), feature('ask', 5, 'namer')];
    expect(findFeaturesToSplit(features)).toEqual([]);
  });

  it('gives a large sub-feature: the next run of the namer splits it too', () => {
    const features = [feature('page', 40), feature('map', 20, 'page'), feature('panel', 3, 'page')];
    expect(ids(findFeaturesToSplit(features))).toEqual(['map']);
  });
});
