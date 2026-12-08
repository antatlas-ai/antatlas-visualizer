import { describe, expect, it } from 'vitest';
import type { MetroStationNode } from '../src/show-code-map/web-page/map-view/layout-metro-map.ts';
import { indexStations } from '../src/show-code-map/web-page/map-view/list-code-stations.ts';
import { findSharedCodePaths, markBranchStation } from '../src/show-code-map/web-page/map-view/mark-feature-branch.ts';

const branch = { featureNodes: new Set(['feature', 'call']), sharedNodes: new Set(['target', 'target-call']) };

function station(id: string, children: MetroStationNode[] = []): MetroStationNode {
  return { id, item: { name: id }, children };
}

describe('markBranchStation', () => {
  it('gives the orange fill and the solid casing to a function of the selected feature', () => {
    expect(markBranchStation(branch, 'call')).toEqual({
      nodeClass: 'metro-node--in-feature',
      rowClass: 'metro-row--in-feature',
      pipeClass: 'metro-pipe--lit',
      label: ', in the selected feature',
    });
  });

  it('gives the dashed outline and the dashed casing to the code that the feature also uses', () => {
    expect(markBranchStation(branch, 'target-call')).toEqual({
      nodeClass: 'metro-node--shared',
      rowClass: 'metro-row--shared',
      pipeClass: 'metro-pipe--shared',
      label: ', code that the selected feature also uses',
    });
  });

  it('gives no mark out of the branch, and no mark without a selected feature', () => {
    expect(markBranchStation(branch, 'other')).toBeUndefined();
    expect(markBranchStation(undefined, 'call')).toBeUndefined();
  });
});

describe('findSharedCodePaths', () => {
  it('opens the stations above the shared code, and keeps the calls of the shared code closed', () => {
    const index = indexStations([
      station('line', [
        station('feature', [station('call')]),
        station('helper', [station('target', [station('target-call', [station('deep')])])]),
      ]),
    ]);
    expect(findSharedCodePaths(index, branch.sharedNodes)).toEqual(new Set(['helper', 'line']));
  });
});
