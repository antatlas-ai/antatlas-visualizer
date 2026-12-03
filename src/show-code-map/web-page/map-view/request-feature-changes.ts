import { type FeatureChanges, FeatureChangesSchema } from '../../../code-map-contract/feature-changes-schema.ts';
import type { ShownMap } from './request-feature-review.ts';

/**
 * Asks the server for the changed lines of a new or changed feature since the last view of the user
 * (S50): `GET /api/features/changes`. `commit` and `entries` tell the map that the page shows: the ids
 * of the nodes come from them. Throws with the message of the server.
 */
export async function requestFeatureChanges(
  request: ShownMap & { featureId: string },
  signal?: AbortSignal,
): Promise<FeatureChanges> {
  const query = new URLSearchParams({ featureId: request.featureId, commit: request.commit });
  for (const entry of request.entries) query.append('entries', entry);
  const response = await fetch(`/api/features/changes?${query}`, { signal });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => ({}));
    const error = (body as { error?: unknown } | null)?.error;
    throw new Error(typeof error === 'string' ? error : `GET /api/features/changes → ${response.status}`);
  }
  return FeatureChangesSchema.parse(await response.json());
}
