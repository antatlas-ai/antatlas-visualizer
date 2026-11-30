import { z } from 'zod';
import { type CodeMap, CodeMapSchema } from '../../../code-map-contract/code-map-schema.ts';
import { type MapUpdateStatus, MapUpdateStatusSchema } from '../../../code-map-contract/map-update-status-schema.ts';

/** The answer of the server when the map is stored: `namingProblem` tells why a new feature has no name. */
const StoredUpdateSchema = z.object({ map: CodeMapSchema, namingProblem: z.string().optional() });

/** The answer of the server when the update cannot start now (409). */
const RefusedUpdateSchema = z.object({ status: MapUpdateStatusSchema });

/**
 * Asks the server to build and store the map, and to name the new features. Gives the new map, or
 * the status that tells why the update cannot start.
 */
export async function requestMapUpdate(): Promise<
  { map: CodeMap; namingProblem?: string | undefined } | { status: MapUpdateStatus }
> {
  const response = await fetch('/api/map/build', { method: 'POST' });
  const body: unknown = await response.json().catch(() => ({}));
  if (response.ok) return StoredUpdateSchema.parse(body);
  if (response.status === 409) return RefusedUpdateSchema.parse(body);
  throw new Error(readError(body) ?? `POST /api/map/build → ${response.status}`);
}

/** Whether the stored map needs an update, and whether the update can start now. */
export async function fetchMapStatus(): Promise<MapUpdateStatus> {
  const response = await fetch('/api/map/status');
  const body: unknown = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(readError(body) ?? `GET /api/map/status → ${response.status}`);
  return MapUpdateStatusSchema.parse(body);
}

function readError(body: unknown): string | undefined {
  const error = (body as { error?: unknown } | null)?.error;
  return typeof error === 'string' ? error : undefined;
}
