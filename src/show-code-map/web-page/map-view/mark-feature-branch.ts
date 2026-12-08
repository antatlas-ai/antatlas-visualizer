import type { FeatureBranch } from '../../../code-map-contract/find-feature-branch.ts';
import { findStationsAbove, type StationIndex } from './list-code-stations.ts';

// The marks of the branch of the selected feature in «Code calls» (S72). The functions of the feature and of its
// sub-features get an orange fill and a solid orange casing on the pipe to them. The code that the feature also uses
// (the target of a `repeat` and its calls) gets a dashed orange outline and a dashed casing, as the sign of S05.

/** The parts of the branch that the marks use. */
export type MarkedBranch = Pick<FeatureBranch, 'featureNodes' | 'sharedNodes'>;

/** The classes and the hidden text of one marked station. */
export interface BranchStationMark {
  /** The class of the node of React Flow. */
  nodeClass: string;
  /** The class of the row of the narrow list. */
  rowClass: string;
  /** The class of the pipe to the station. */
  pipeClass: string;
  /** The end of the aria-label of the station, for a screen reader. */
  label: string;
}

const FEATURE_MARK: BranchStationMark = {
  nodeClass: 'metro-node--in-feature',
  rowClass: 'metro-row--in-feature',
  pipeClass: 'metro-pipe--lit',
  label: ', in the selected feature',
};

const SHARED_MARK: BranchStationMark = {
  nodeClass: 'metro-node--shared',
  rowClass: 'metro-row--shared',
  pipeClass: 'metro-pipe--shared',
  label: ', code that the selected feature also uses',
};

/** The mark of a station from the branch of the selected feature. No branch, or a station out of it: no mark. */
export function markBranchStation(branch: MarkedBranch | undefined, stationId: string): BranchStationMark | undefined {
  if (branch?.featureNodes.has(stationId)) return FEATURE_MARK;
  if (branch?.sharedNodes.has(stationId)) return SHARED_MARK;
  return undefined;
}

/**
 * The stations to open so that the code that a feature also uses is visible: the stations above it, without the
 * shared stations themselves. Thus each target of a `repeat` shows, and its own calls stay closed.
 */
export function findSharedCodePaths(index: StationIndex, sharedNodes: ReadonlySet<string>): Set<string> {
  const paths = findStationsAbove(index, sharedNodes);
  for (const id of sharedNodes) paths.delete(id);
  return paths;
}
