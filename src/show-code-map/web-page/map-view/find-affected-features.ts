import type { Feature } from '../../../code-map-contract/code-map-schema.ts';
import type { FeatureChangeGroup } from '../../../code-map-contract/feature-changes-schema.ts';
import type { NodeIndex } from '../../../code-map-contract/find-feature-branch.ts';
import { toFunctionKey } from '../../../code-map-contract/find-function-at-line.ts';
import { findFunctionCallers } from '../../../code-map-contract/find-function-callers.ts';
import { findCallFeature } from '../../../code-map-contract/find-node-features.ts';

/** A feature that calls a changed function of another feature (S53): the list «Affected» of the panel «Changes». */
export interface AffectedFeature {
  featureId: string;
  featureName: string;
  /** The changed functions that it calls, and the file of each call. */
  calls: { name: string; callerFile: string }[];
}

type MapFeature = Pick<Feature, 'id' | 'name' | 'parent' | 'nodes'>;

/**
 * The features that call the changed functions of the groups (S53), in the order of the map. The calls come from
 * `findFunctionCallers` (S56b), and `findCallFeature` (S57a) gives the feature of each call. The features of the
 * groups are not in the list: they changed themselves. The top-level code of a file has no call.
 */
export function findAffectedFeatures(
  index: NodeIndex,
  features: readonly MapFeature[],
  featureByNode: ReadonlyMap<string, string>,
  groups: readonly FeatureChangeGroup[],
): AffectedFeature[] {
  const changedNames = new Map<string, string>();
  for (const group of groups) {
    for (const change of group.functions) {
      if (change.name !== change.file) changedNames.set(toFunctionKey(change), change.name);
    }
  }
  const changedFeatureIds = new Set(groups.map(({ featureId }) => featureId));
  const callsByFeature = new Map<string, Map<string, { name: string; callerFile: string }>>();
  for (const functionCall of findFunctionCallers(index, new Set(changedNames.keys()))) {
    const { functionKey, caller } = functionCall;
    const name = changedNames.get(functionKey);
    const featureId = findCallFeature(featureByNode, functionCall);
    if (name === undefined || featureId === undefined || changedFeatureIds.has(featureId)) continue;
    const calls = callsByFeature.get(featureId) ?? new Map<string, { name: string; callerFile: string }>();
    calls.set(`${name}:${caller.file}`, { name, callerFile: caller.file });
    callsByFeature.set(featureId, calls);
  }
  return features
    .filter(({ id }) => callsByFeature.has(id))
    .map(({ id, name }) => ({
      featureId: id,
      featureName: name,
      calls: [...(callsByFeature.get(id)?.values() ?? [])],
    }));
}
