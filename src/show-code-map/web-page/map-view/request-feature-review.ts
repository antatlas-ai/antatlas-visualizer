/**
 * Tells the server that the user reviewed the feature: the server removes its mark `change` from
 * the stored map. `commit` is the commit of the map that the page shows. Throws with the message of
 * the server when the mark stays.
 */
export async function requestFeatureReview(commit: string, featureId: string): Promise<void> {
  const response = await fetch('/api/features/review', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ commit, featureId }),
  });
  if (response.ok) return;
  const body: unknown = await response.json().catch(() => ({}));
  const error = (body as { error?: unknown } | null)?.error;
  throw new Error(typeof error === 'string' ? error : `POST /api/features/review → ${response.status}`);
}
