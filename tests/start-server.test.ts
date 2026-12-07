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
      watchCodeChanges: () => ({ close: () => {} }),
      watchAgentSearches: (onSearch) => {
        onAgentSearch = onSearch;
        return { close: closeSearchWatch };
      },
      readTaskCardRecordText: () => '',
      followTaskCardRecords: () => ({ close: () => {} }),
      previewTaskCard: () => Promise.reject(new Error('no preview')),
      measureAgentWork: () => 'no report',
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

  it('gives the valid records of the file to an open page, again after each change, and close stops the follower (S68d)', async () => {
    const card = {
      time: '2026-12-07T17:00:00.000Z',
      sessionId: 's1',
      prompt: 'change the build',
      features: [{ id: 'n1', name: 'Build' }],
      way: 'name',
      bytes: 4,
      text: 'card',
    };
    const noCard = { time: '2026-12-07T17:01:00.000Z', sessionId: 's1', prompt: 'go', reason: 'a short text' };
    let recordText = `${JSON.stringify(card)}\n{"time": "cut\n`;
    let onRecordChange = (): void => {};
    const closeFollow = vi.fn();
    const server = startServer({
      repoPath: '.',
      findTarget: () => {
        throw new Error('no entry file');
      },
      port: await findFreePort(),
      webFolder: '/no/web/folder',
      loadMapStatus: () => {
        throw new Error('no status');
      },
      updateMap: () => Promise.reject(new Error('no update')),
      reviewFeature: () => ({ isReviewed: false, problem: 'no review' }),
      reviewAllFeatures: () => ({ isReviewed: false, problem: 'no review' }),
      readFeatureChanges: () => ({ problem: 'no changes', isMapChanged: false }),
      readFeatureCard: () => ({ problem: 'no card', isMapChanged: false }),
      watchCodeChanges: () => ({ close: () => {} }),
      watchAgentSearches: () => ({ close: () => {} }),
      readTaskCardRecordText: () => recordText,
      followTaskCardRecords: (onChange) => {
        onRecordChange = onChange;
        return { close: closeFollow };
      },
      previewTaskCard: () => Promise.reject(new Error('no preview')),
      measureAgentWork: () => 'no report',
    });
    const response = await fetch(`${server.url}api/task-cards/events`);
    const reader = response.body?.getReader();
    if (!reader) throw new Error('no body');
    const decoder = new TextDecoder();
    let text = '';
    const readEvents = async (count: number): Promise<unknown[]> => {
      let events: unknown[] = [];
      while (events.length < count) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        events = [...text.matchAll(/event: task-cards\ndata: (.*)\n\n/g)].map((match) =>
          JSON.parse(match[1] as string),
        );
      }
      return events;
    };
    expect((await readEvents(1))[0]).toEqual([card]);

    recordText += `${JSON.stringify(noCard)}\n`;
    onRecordChange();
    expect((await readEvents(2))[1]).toEqual([noCard, card]);

    server.close();
    expect(closeFollow).toHaveBeenCalledOnce();
  });
});
