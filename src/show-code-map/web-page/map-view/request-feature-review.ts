/** The review that the server does now: of one feature (its branch), or of all of the features (S33). */
export type ReviewRequest = 'feature' | 'all';

/** The map that the page shows: its commit and its entry files. The ids of the nodes come from them. */
export interface ShownMap {
  commit: string;
  entries: readonly string[];
}

/**
 * Tells the server that the user reviewed the feature: the server removes its mark `change` from
 * the stored map. `commit` and `entries` tell the map that the page shows: the ids of the nodes come
 * from them. Throws with the message of the server when the mark stays.
 */
export async function requestFeatureReview(review: ShownMap & { featureId: string }): Promise<void> {
  await postReview('/api/features/review', review);
}

/**
 * Tells the server that the user reviewed all of the features that the page shows with a mark: the
 * server removes their marks `change` from the stored map in one write (S33). Throws with the
 * message of the server when the marks stay.
 */
export async function requestAllFeaturesReview(review: ShownMap & { featureIds: readonly string[] }): Promise<void> {
  await postReview('/api/features/review-all', review);
}

/** Sends a review to the server. Throws with the message of the server when it refuses the review. */
async function postReview(path: string, review: ShownMap): Promise<void> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(review),
  });
  if (response.ok) return;
  const body: unknown = await response.json().catch(() => ({}));
  const error = (body as { error?: unknown } | null)?.error;
  throw new Error(typeof error === 'string' ? error : `POST ${path} → ${response.status}`);
}
