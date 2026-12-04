import { describe, expect, it } from 'vitest';
import type { FeatureChangeGroup } from '../src/code-map-contract/feature-changes-schema.ts';
import { indexNodes } from '../src/code-map-contract/find-feature-branch.ts';
import { findNodeFeatures } from '../src/code-map-contract/find-node-features.ts';
import { findAffectedFeatures } from '../src/show-code-map/web-page/map-view/find-affected-features.ts';
import { collectTestFeatures } from './support/feature-tree.ts';
import { SHARED_CALL_TREE } from './support/shared-call-tree.ts';

// The features that call a changed function (S53), on the tree of `tests/support/shared-call-tree.ts`.
const FEATURES = collectTestFeatures(SHARED_CALL_TREE);

const changedGroup = (featureId: string, featureName: string, file: string, name: string): FeatureChangeGroup => ({
  featureId,
  featureName,
  change: 'changed',
  functions: [{ file, name, line: 1, state: 'modified', addedLineCount: 1, removedLineCount: 0, parts: [] }],
  files: [],
});

describe('findAffectedFeatures', () => {
  const index = indexNodes(SHARED_CALL_TREE);
  const featureByNode = findNodeFeatures(index, FEATURES);

  it('gives the features that call a changed function: through a call of shared code, and the caller above', () => {
    // `tags` of «Panel» changed: «Report» calls it again (the `repeat` node).
    expect(
      findAffectedFeatures(index, FEATURES, featureByNode, [changedGroup('n2', 'Panel', 'tags.ts', 'tags')]),
    ).toEqual([{ featureId: 'n4', featureName: 'Report', calls: [{ name: 'tags', callerFile: 'report.ts' }] }]);
    // `panel` changed: «Page» calls it from `App`.
    expect(
      findAffectedFeatures(index, FEATURES, featureByNode, [changedGroup('n2', 'Panel', 'panel.ts', 'panel')]),
    ).toEqual([{ featureId: 'n1', featureName: 'Page', calls: [{ name: 'panel', callerFile: 'app.ts' }] }]);
  });

  it('does not give a feature that changed itself, and the top-level code of a file has no call', () => {
    const groups = [changedGroup('n2', 'Panel', 'panel.ts', 'panel'), changedGroup('n1', 'Page', 'app.ts', 'app.ts')];
    expect(findAffectedFeatures(index, FEATURES, featureByNode, groups)).toEqual([]);
  });
});
