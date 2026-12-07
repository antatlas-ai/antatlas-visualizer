import { type AgentContext, AgentContextSchema } from '../../../code-map-contract/agent-context-schema.ts';

/**
 * Asks the server what AntAtlas sends to a coding agent in the repo (S67b): `GET /api/agent-context`. Throws with the
 * message of the server.
 */
export async function requestAgentContext(signal?: AbortSignal): Promise<AgentContext> {
  const response = await fetch('/api/agent-context', { signal });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => ({}));
    const error = (body as { error?: unknown } | null)?.error;
    throw new Error(typeof error === 'string' ? error : `GET /api/agent-context → ${response.status}`);
  }
  return AgentContextSchema.parse(await response.json());
}
