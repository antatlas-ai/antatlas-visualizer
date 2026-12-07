import { type TaskCardDecision, TaskCardDecisionSchema } from '../../../code-map-contract/task-card-record-schema.ts';

/**
 * Asks the server for the card of a typed task (S68d): `POST /api/task-card/preview`. The server selects the features
 * as `context --task` does: the model can take up to 15 s. Throws with the message of the server.
 */
export async function requestTaskCardPreview(task: string, signal?: AbortSignal): Promise<TaskCardDecision> {
  const response = await fetch('/api/task-card/preview', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ task }),
    signal,
  });
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = (body as { error?: unknown } | null | undefined)?.error;
    throw new Error(typeof error === 'string' ? error : `POST /api/task-card/preview → ${response.status}`);
  }
  const decision = TaskCardDecisionSchema.safeParse(body);
  if (!decision.success) throw new Error('The server gave a card of another shape.');
  return decision.data;
}
