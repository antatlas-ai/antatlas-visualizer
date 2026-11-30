import type { MapUpdateStatus } from '../../../code-map-contract/map-update-status-schema.ts';

/**
 * What the page does with the status of the stored map: `start` the update at once, `wait` for the
 * user (a blocker stops the update now, or HEAD is not at the commit of a current map), or do
 * nothing (`none`: the map is current, and nothing blocks it).
 */
export type MapUpdateDecision = 'start' | 'wait' | 'none';

/**
 * The page updates an old map itself. It does not ask the user. During an update on the server,
 * the page starts too: the server gives it the result of the running update.
 */
export function decideMapUpdate(status: MapUpdateStatus): MapUpdateDecision {
  if (status.isUpdating) return 'start';
  // On a current map, a blocker tells that the working tree is not at the commit of the map.
  if (status.blockers.length > 0) return 'wait';
  return status.reasons.length === 0 ? 'none' : 'start';
}
