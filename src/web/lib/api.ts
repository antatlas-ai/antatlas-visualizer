import { type CodeMap, CodeMapSchema } from '../../shared/map.ts';

export async function fetchMap(): Promise<CodeMap> {
  const response = await fetch('/api/map');
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: unknown };
    throw new Error(typeof body.error === 'string' ? body.error : `GET /api/map → ${response.status}`);
  }
  return CodeMapSchema.parse(await response.json());
}
