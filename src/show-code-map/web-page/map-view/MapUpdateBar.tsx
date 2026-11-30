import type { MapUpdateStatus } from '../../../code-map-contract/map-update-status-schema.ts';

interface Props {
  /** Absent until the server gives the status. */
  status: MapUpdateStatus | undefined;
  isUpdating: boolean;
  /** The message of an update that failed, or the problem of the namer after an update. */
  updateError?: string | undefined;
  onUpdateConfirm: () => void;
}

// The bar below the header when the stored map needs an update: the reasons, what stops the update
// now, and the OK button that builds and stores the map.
export function MapUpdateBar({ status, isUpdating, updateError, onUpdateConfirm }: Props) {
  const reasons = status?.reasons ?? [];
  // A blocker matters only for an update: a current map needs none.
  const blockers = reasons.length > 0 ? (status?.blockers ?? []) : [];
  if (reasons.length === 0 && !updateError) return null;
  return (
    <section className="map-update" aria-label="The update of the map" aria-live="polite">
      {reasons.length > 0 && <strong className="map-update__title">The map needs an update.</strong>}
      <ul className="map-update__list">
        {reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
        {blockers.map((blocker) => (
          <li key={blocker} className="map-update__blocker">
            {blocker}
          </li>
        ))}
        {updateError && <li className="map-update__blocker">{updateError}</li>}
      </ul>
      {reasons.length > 0 && (
        <button type="button" className="map-update__button" disabled={isUpdating} onClick={onUpdateConfirm}>
          {isUpdating ? 'Updating… (the namer can take a minute)' : 'OK'}
        </button>
      )}
    </section>
  );
}
