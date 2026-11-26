import { type CodeMap, CodeMapSchema } from '../../shared/map.ts';

export async function fetchMap(): Promise<CodeMap> {
  const response = await fetch('/api/map');
  if (!response.ok) throw new Error(`GET /api/map → ${response.status}`);
  return CodeMapSchema.parse(await response.json());
}
