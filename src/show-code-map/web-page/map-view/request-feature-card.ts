import type { ShownMap } from './request-feature-review.ts';

/**
 * Asks the server for the card of a feature for a coding agent (S62d): `GET /api/features/card`. `commit` and
 * `entries` tell the map that the page shows: the ids of the nodes come from them. Gives the text of the card, without
 * a line end at the end. Throws with the message of the server.
 */
export async function requestFeatureCard(request: ShownMap & { featureId: string }): Promise<string> {
  const query = new URLSearchParams({ featureId: request.featureId, commit: request.commit });
  for (const entry of request.entries) query.append('entries', entry);
  const response = await fetch(`/api/features/card?${query}`);
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => ({}));
    const error = (body as { error?: unknown } | null)?.error;
    throw new Error(typeof error === 'string' ? error : `GET /api/features/card → ${response.status}`);
  }
  return response.text();
}
