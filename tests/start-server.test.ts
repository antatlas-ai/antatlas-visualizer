import { createServer } from 'node:net';
import { describe, expect, it, vi } from 'vitest';
import type { AgentSearchEvent } from '../src/code-map-contract/agent-search-event-schema.ts';
import { startServer } from '../src/show-code-map/index.ts';

/** A free local port: the system gives it, and the test closes it before the server starts. */
async function findFreePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const address = probe.address();
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  if (address === null || typeof address === 'string') throw new Error('no port');
  return address.port;
}

describe('startServer', () => {
  it('gives the searches of the observer to an open page, and close ends its stream and the observer', async () => {
    let onAgentSearch: (event: AgentSearchEvent) => void = () => {};
    const closeSearchWatch = vi.fn();
    const port = await findFreePort();
    const server = startServer({
      repoPath: '.',
      findTarget: () => {
        throw new Error('no entry file');
      },
      port,
      webFolder: '/no/web/folder',
      loadMapStatus: () => {
        throw new Error('no status');
      },
      updateMap: () => Promise.reject(new Error('no update')),
      reviewFeature: () => ({ isReviewed: false, problem: 'no review' }),
      reviewAllFeatures: () => ({ isReviewed: false, problem: 'no review' }),
      readFeatureChanges: () => ({ problem: 'no changes', isMapChanged: false }),
      readFeatureCard: () => ({ problem: 'no card', isMapChanged: false }),
      readAgentContext: () => {
        throw new Error('no agent context');
      },
      watchCodeChanges: () => ({ close: () => {} }),
      watchAgentSearches: (onSearch) => {
        onAgentSearch = onSearch;
        return { close: closeSearchWatch };
      },
    });
    const response = await fetch(`${server.url}api/agent-searches/events`);
    const reader = response.body?.getReader();
    if (!reader) throw new Error('no body');
    const decoder = new TextDecoder();
    let text = decoder.decode((await reader.read()).value);
    expect(text).toBe(': connected\n\n');

    onAgentSearch({
      id: 'codex:exec-1',
      agent: 'codex',
      phase: 'start',
      startedAt: 1,
      summary: 'rg x',
      files: [],
      folders: [],
    });
    text = decoder.decode((await reader.read()).value);
    expect(text).toContain('event: agent-search\ndata: {"id":"codex:exec-1"');

    server.close();
    expect(closeSearchWatch).toHaveBeenCalledOnce();
    expect(await reader.read()).toEqual({ done: true, value: undefined });
  });
});
