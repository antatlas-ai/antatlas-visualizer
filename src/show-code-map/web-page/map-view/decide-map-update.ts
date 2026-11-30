import type { MapUpdateStatus } from '../../../code-map-contract/map-update-status-schema.ts';

/**
 * What the page does with the status of the stored map: `start` the update at once, `wait` for the
 * user (a blocker stops the update now), or do nothing (`none`: the map is current).
 */
export type MapUpdateDecision = 'start' | 'wait' | 'none';

/**
 * The page updates an old map itself. It does not ask the user. During an update on the server,
 * the page starts too: the server gives it the result of the running update.
 */
export function decideMapUpdate(status: MapUpdateStatus): MapUpdateDecision {
  if (status.isUpdating) return 'start';
  if (status.reasons.length === 0) return 'none';
  return status.blockers.length === 0 ? 'start' : 'wait';
}
