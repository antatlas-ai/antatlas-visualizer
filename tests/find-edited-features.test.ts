import { describe, expect, it } from 'vitest';
import type { Feature } from '../src/code-map-contract/code-map-schema.ts';
import { findEditedFeatures } from '../src/show-code-map/web-page/map-view/find-edited-features.ts';

function feature(id: string, modules: string[]): Feature {
  return { id, name: id, source: 'file', nodes: [id], modules };
}

const FEATURES = [
  feature('store', ['src/log.ts', 'src/store.ts']),
  feature('report', ['src/log.ts']),
  feature('countdown', ['src/math.ts']),
];

describe('findEditedFeatures', () => {
  it('gives the features whose modules have a changed file, with these files', () => {
    expect(findEditedFeatures(FEATURES, ['src/store.ts', 'src/math.ts', 'README.md'])).toEqual(
      new Map([
        ['store', ['src/store.ts']],
        ['countdown', ['src/math.ts']],
      ]),
    );
  });

  it('marks each feature that uses a shared file', () => {
    expect([...findEditedFeatures(FEATURES, ['src/log.ts']).keys()]).toEqual(['store', 'report']);
  });

  it('gives no feature without changed files, or when no module changed', () => {
    expect(findEditedFeatures(FEATURES, []).size).toBe(0);
    expect(findEditedFeatures(FEATURES, ['src/config.ts', 'package-lock.json']).size).toBe(0);
  });
});
