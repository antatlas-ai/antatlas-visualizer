import { describe, expect, it } from 'vitest';
import type { TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import type { SearchLights } from '../src/show-code-map/web-page/map-view/find-search-lights.ts';
import {
  findSearchedFeatures,
  findSearchedNodes,
  formatSearchLightClass,
} from '../src/show-code-map/web-page/map-view/find-searched-features.ts';

const LIGHTS: SearchLights = {
  files: new Map([
    ['src/store/save.ts', { kind: 'trace', step: 3 }],
    ['src/log.ts', { kind: 'trace', step: 1 }],
    ['src/report/print.ts', { kind: 'searching' }],
  ]),
};

const FEATURES = [
  { id: 'store', modules: ['src/store/save.ts', 'src/log.ts'] },
  { id: 'report', modules: ['src/report/print.ts'] },
  { id: 'count', modules: ['src/count.ts'] },
];

function node(id: string, file: string): TreeNode {
  return { id, name: id, kind: 'function', file, line: 1, children: [] };
}

describe('findSearchedFeatures', () => {
  it('gives each feature the brightest light of its modules', () => {
    expect(findSearchedFeatures(FEATURES, LIGHTS)).toEqual(
      new Map([
        ['store', { kind: 'trace', step: 1 }],
        ['report', { kind: 'searching' }],
      ]),
    );
  });
});

describe('findSearchedNodes', () => {
  it('lights the boxes of the searched files, and the box of a feature with a searched module', () => {
    const nodes = [
      node('store', 'src/store/index.ts'),
      node('save', 'src/store/save.ts'),
      node('count', 'src/count.ts'),
    ];
    const featureLights = findSearchedFeatures(FEATURES, LIGHTS);
    expect(findSearchedNodes(nodes, featureLights, LIGHTS)).toEqual(
      new Map([
        ['store', { kind: 'trace', step: 1 }],
        ['save', { kind: 'trace', step: 3 }],
      ]),
    );
  });
});

describe('formatSearchLightClass', () => {
  it('gives the classes of the pulse and of a step of the trace', () => {
    expect(formatSearchLightClass({ kind: 'searching' })).toBe(' search-light search-light--searching');
    expect(formatSearchLightClass({ kind: 'trace', step: 2 })).toBe(' search-light search-light--trace-2');
    expect(formatSearchLightClass({ kind: 'trace', step: 2, isRead: true })).toBe(
      ' search-light search-light--trace-2 search-light--read',
    );
    expect(formatSearchLightClass(undefined)).toBe('');
  });
});
