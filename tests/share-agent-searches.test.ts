import { describe, expect, it, vi } from 'vitest';
import type { AgentSearchEvent } from '../src/code-map-contract/agent-search-event-schema.ts';
import { queueAgentSearches, shareAgentSearches } from '../src/show-code-map/http-server/share-agent-searches.ts';

/** A search event with the id `search-<number>`. */
function searchEvent(number: number): AgentSearchEvent {
  return {
    id: `search-${number}`,
    agent: 'codex',
    phase: 'start',
    startedAt: number,
    summary: 'rg x',
    files: [],
    folders: [],
  };
}

/** A send that the test finishes: it keeps the ids of the sent events. */
function createSlowSend() {
  const sentIds: string[] = [];
  let finishSend = (): void => {};
  const send = (event: AgentSearchEvent) => {
    sentIds.push(event.id);
    return new Promise<void>((resolve) => {
      finishSend = resolve;
    });
  };
  return { sentIds, send, finishSend: () => finishSend() };
}

describe('queueAgentSearches', () => {
  it('sends each event, one at a time and in its order', async () => {
    const { sentIds, send, finishSend } = createSlowSend();
    const onAgentSearch = queueAgentSearches(send);
    for (const number of [1, 2, 3]) onAgentSearch(searchEvent(number));
    expect(sentIds).toEqual(['search-1']);
    finishSend();
    await vi.waitFor(() => expect(sentIds).toEqual(['search-1', 'search-2']));
    finishSend();
    await vi.waitFor(() => expect(sentIds).toEqual(['search-1', 'search-2', 'search-3']));
  });

  it('keeps the last 100 events for a page that does not read', async () => {
    const sentIds: string[] = [];
    // The page reads after the 150 events: the first event is in the write, 100 events wait.
    const onAgentSearch = queueAgentSearches(async (event) => {
      sentIds.push(event.id);
    });
    for (let number = 1; number <= 150; number++) onAgentSearch(searchEvent(number));
    await vi.waitFor(() => expect(sentIds).toHaveLength(101));
    expect(sentIds.slice(0, 2)).toEqual(['search-1', 'search-51']);
    expect(sentIds.at(-1)).toBe('search-150');
  });
});

describe('shareAgentSearches', () => {
  it('gives each search to each page, and ends each page at the end', () => {
    const feed = shareAgentSearches();
    const pages = [1, 2].map(() => ({ onAgentSearch: vi.fn(), onEnd: vi.fn() }));
    const unsubscribes = pages.map((page) => feed.subscribe(page));
    feed.publish(searchEvent(1));
    unsubscribes[1]?.();
    feed.publish(searchEvent(2));
    feed.end();
    expect(pages[0]?.onAgentSearch).toHaveBeenCalledTimes(2);
    expect(pages[1]?.onAgentSearch).toHaveBeenCalledTimes(1);
    expect(pages[0]?.onEnd).toHaveBeenCalledOnce();
    expect(pages[1]?.onEnd).not.toHaveBeenCalled();
  });
});
