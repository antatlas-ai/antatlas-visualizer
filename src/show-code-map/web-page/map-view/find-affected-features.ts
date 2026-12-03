import type { Feature } from '../../../code-map-contract/code-map-schema.ts';
import type { FeatureChangeGroup } from '../../../code-map-contract/feature-changes-schema.ts';
import { findFeatureNodes, findFeaturesBelow, type NodeIndex } from '../../../code-map-contract/find-feature-branch.ts';
import { toFunctionKey } from '../../../code-map-contract/find-function-at-line.ts';

/** A feature that calls a changed function of another feature (S53): the list «Affected» of the panel «Changes». */
export interface AffectedFeature {
  featureId: string;
  featureName: string;
  /** The changed functions that it calls, and the file of each call. */
  calls: { name: string; callerFile: string }[];
}

type MapFeature = Pick<Feature, 'id' | 'name' | 'parent' | 'nodes'>;

/** The feature of each node: the feature whose own nodes (without the features below it) hold the node. */
export function findNodeFeatures(index: NodeIndex, features: readonly MapFeature[]): Map<string, string> {
  const featureByNode = new Map<string, string>();
  for (const feature of features) {
    const belowIds = findFeaturesBelow(features, feature.id);
    const belowNodes = new Set(features.filter(({ id }) => belowIds.has(id)).flatMap(({ nodes }) => nodes));
    for (const id of findFeatureNodes(index, feature, belowNodes)) featureByNode.set(id, feature.id);
  }
  return featureByNode;
}

/**
 * The features that call the changed functions of the groups (S53), in the order of the map. A call is the node
 * of the function below its caller: a `repeat` node is in the feature of the call, and the expanded node is
 * called by its parent node. The features of the groups are not in the list: they changed themselves. The
 * top-level code of a file has no call.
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
  for (const node of index.nodeById.values()) {
    const name = node.kind === 'file' ? undefined : changedNames.get(toFunctionKey(node));
    const caller = index.parentById.get(node.id);
    if (name === undefined || !caller) continue;
    const featureId = featureByNode.get(node.mark === undefined ? caller.id : node.id);
    if (featureId === undefined || changedFeatureIds.has(featureId)) continue;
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
