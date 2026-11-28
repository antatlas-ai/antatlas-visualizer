import { type CodeMap, CodeMapSchema } from '../../../code-map-contract/code-map-schema.ts';

export async function fetchMap(): Promise<CodeMap> {
  const response = await fetch('/api/map');
  if (!response.ok) {
    const errorBody = (await response.json().catch(() => ({}))) as { error?: unknown };
    throw new Error(typeof errorBody.error === 'string' ? errorBody.error : `GET /api/map → ${response.status}`);
  }
  return CodeMapSchema.parse(await response.json());
}
