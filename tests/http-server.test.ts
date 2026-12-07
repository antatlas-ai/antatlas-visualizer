import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { type AgentSearchEvent, AgentSearchEventSchema } from '../src/code-map-contract/agent-search-event-schema.ts';
import { type CodeMap, CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import type { MapUpdateStatus } from '../src/code-map-contract/map-update-status-schema.ts';
import {
  type TaskCardDecision,
  TaskCardDecisionSchema,
  type TaskCardRecord,
  TaskCardRecordSchema,
} from '../src/code-map-contract/task-card-record-schema.ts';
import { createRoutes, type RouteDependencies } from '../src/show-code-map/http-server/create-routes.ts';
import { parseHostName } from '../src/show-code-map/http-server/host-guard.ts';
import { shareAgentSearches } from '../src/show-code-map/http-server/share-agent-searches.ts';
import { type CodeChangeSubscriber, shareCodeChanges } from '../src/show-code-map/http-server/share-code-changes.ts';
import { shareTaskCards } from '../src/show-code-map/http-server/share-task-cards.ts';

const MAP: CodeMap = {
  repo: 'my-repo',
  language: 'typescript',
  entry: 'index.ts',
  root: { id: 'n0', name: 'index.ts', kind: 'file', file: 'index.ts', line: 1, children: [] },
  features: [],
};
const LOCAL = { headers: { host: '127.0.0.1:4747' } };
const CURRENT_STATUS: MapUpdateStatus = {
  branch: 'main',
  mapCommit: 'a1',
  branchCommit: 'a1',
  reasons: [],
  blockers: [],
};
const OLD_STATUS: MapUpdateStatus = {
  ...CURRENT_STATUS,
  branchCommit: 'b2',
  reasons: ['The map is at a1, and "main" is at b2 (1 new commit).'],
};

/** The routes with a fake engine: each dependency that a test does not give returns a fixed value. */
function createTestRoutes(dependencies: Partial<RouteDependencies> = {}) {
  return createRoutes({
    loadMap: () => MAP,
    loadMapStatus: () => CURRENT_STATUS,
    updateMap: async () => ({ isUpdated: true, map: { ...MAP, branch: 'main', commit: 'b2' } }),
    reviewFeature: () => ({ isReviewed: true }),
    reviewAllFeatures: () => ({ isReviewed: true }),
    readFeatureChanges: () => ({ problem: 'no changes', isMapChanged: false }),
    readFeatureCard: () => ({ problem: 'no card', isMapChanged: false }),
    codeChanges: { subscribe: () => () => {} },
    agentSearches: { subscribe: () => () => {} },
    taskCards: { subscribe: () => () => {} },
    previewTaskCard: async () => ({ reason: 'no preview' }),
    measureAgentWork: () => 'no report',
    ...dependencies,
  });
}

describe('POST /api/meter (the panel «Meter»)', () => {
  const PAGE = { host: '127.0.0.1:4747', origin: 'http://127.0.0.1:4747', 'content-type': 'application/json' };

  it('gives the dates of the page to the meter, and gives its report', async () => {
    const measureAgentWork = vi.fn(() => 'Sessions: 2');
    const response = await createTestRoutes({ measureAgentWork }).request('/api/meter', {
      method: 'POST',
      headers: PAGE,
      body: JSON.stringify({ since: '2026-12-07T17:00:00Z' }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ report: 'Sessions: 2' });
    expect(measureAgentWork).toHaveBeenCalledWith({ since: Date.parse('2026-12-07T17:00:00Z') });
  });

  it('refuses a wrong date, and a POST of another page', async () => {
    const measureAgentWork = vi.fn(() => 'Sessions: 2');
    const app = createTestRoutes({ measureAgentWork });
    const wrongDate = await app.request('/api/meter', {
      method: 'POST',
      headers: PAGE,
      body: JSON.stringify({ since: 'yesterday' }),
    });
    expect(wrongDate.status).toBe(400);
    const otherPage = await app.request('/api/meter', {
      method: 'POST',
      headers: { ...PAGE, origin: 'http://evil.example' },
      body: '{}',
    });
    expect(otherPage.status).toBe(403);
    expect(measureAgentWork).not.toHaveBeenCalled();
  });
});

describe('GET /api/map', () => {
  it('gives the map of the engine', async () => {
    const response = await createTestRoutes().request('/api/map', LOCAL);
    expect(response.status).toBe(200);
    expect(CodeMapSchema.parse(await response.json())).toEqual(MAP);
  });

  it('gives the message of an engine error as JSON', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = createTestRoutes({
      loadMap: () => {
        throw new Error('TypeScript cannot open the entry file: index.ts');
      },
    });
    const response = await app.request('/api/map', LOCAL);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'TypeScript cannot open the entry file: index.ts' });
  });

  it('refuses a host that is not local', async () => {
    const response = await createTestRoutes().request('/api/map', {
      headers: { host: 'evil.example:4747' },
    });
    expect(response.status).toBe(403);
  });
});

describe('GET /api/map/status', () => {
  it('gives the status of the stored map', async () => {
    const status = { ...CURRENT_STATUS, reasons: ['The map is not stored in .antatlas/map.json.'] };
    const response = await createTestRoutes({ loadMapStatus: () => status }).request('/api/map/status', LOCAL);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(status);
  });
});

describe('POST /api/map/build', () => {
  const post = (headers: Record<string, string> = {}) => ({
    method: 'POST',
    headers: { ...LOCAL.headers, ...headers },
  });
  /** The routes of a repo with an old stored map: a POST starts an update. */
  const createUpdateRoutes = (dependencies: Partial<RouteDependencies> = {}) =>
    createTestRoutes({ loadMapStatus: () => OLD_STATUS, ...dependencies });

  it('gives the stored map without a build when the map is current: the update of the page ended', async () => {
    const updateMap = vi.fn();
    const response = await createTestRoutes({ updateMap }).request('/api/map/build', post());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ map: MAP });
    expect(updateMap).not.toHaveBeenCalled();
  });

  it('stores the map and gives it', async () => {
    const updateMap = vi.fn(async () => ({ isUpdated: true as const, map: { ...MAP, branch: 'main', commit: 'b2' } }));
    const response = await createUpdateRoutes({ updateMap }).request('/api/map/build', post());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ map: expect.objectContaining({ branch: 'main', commit: 'b2' }) });
    expect(updateMap).toHaveBeenCalledOnce();
  });

  it('runs one update for two pages that ask at the same time', async () => {
    let finishUpdate: () => void = () => {};
    const updateMap = vi.fn(
      () =>
        new Promise<{ isUpdated: true; map: CodeMap }>((resolve) => {
          finishUpdate = () => resolve({ isUpdated: true, map: { ...MAP, branch: 'main', commit: 'b2' } });
        }),
    );
    const app = createUpdateRoutes({ updateMap });
    const firstResponse = app.request('/api/map/build', post());
    const secondResponse = app.request('/api/map/build', post());
    await vi.waitFor(() => expect(updateMap).toHaveBeenCalledOnce());
    finishUpdate();
    const responses = await Promise.all([firstResponse, secondResponse]);
    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(updateMap).toHaveBeenCalledOnce();
  });

  it('tells in the status that an update runs, until its end', async () => {
    let finishUpdate: () => void = () => {};
    const updateMap = () =>
      new Promise<{ isUpdated: true; map: CodeMap }>((resolve) => {
        finishUpdate = () => resolve({ isUpdated: true, map: { ...MAP, branch: 'main', commit: 'b2' } });
      });
    const app = createUpdateRoutes({ updateMap });
    const readStatus = async () => (await app.request('/api/map/status', LOCAL)).json();
    expect(await readStatus()).toEqual(OLD_STATUS);
    const response = app.request('/api/map/build', post());
    await vi.waitFor(async () => expect(await readStatus()).toEqual({ ...OLD_STATUS, isUpdating: true }));
    finishUpdate();
    await response;
    expect(await readStatus()).toEqual(OLD_STATUS);
  });

  it('starts a new update after the end of the last update, also after a failure', async () => {
    const updateMap = vi
      .fn<RouteDependencies['updateMap']>()
      .mockRejectedValueOnce(new Error('git is gone'))
      .mockResolvedValue({ isUpdated: true, map: { ...MAP, branch: 'main', commit: 'b2' } });
    const app = createUpdateRoutes({ updateMap });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await app.request('/api/map/build', post())).status).toBe(500);
    expect((await app.request('/api/map/build', post())).status).toBe(200);
    expect(updateMap).toHaveBeenCalledTimes(2);
  });

  it('gives the problem of the namer with the stored map', async () => {
    const namingProblem = 'Some features got no name or description. Run `antatlas-viz name`.';
    const map = { ...MAP, branch: 'main', commit: 'b2' };
    const app = createUpdateRoutes({ updateMap: async () => ({ isUpdated: true, map, namingProblem }) });
    const response = await app.request('/api/map/build', post());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ map, namingProblem });
  });

  it('gives the status with 409 when the update cannot start now', async () => {
    const status = {
      ...CURRENT_STATUS,
      reasons: ['1 code file with uncommitted changes: a.ts.'],
      blockers: ['Commit the changes in the code files first.'],
    };
    const app = createUpdateRoutes({ updateMap: async () => ({ isUpdated: false, status }) });
    const response = await app.request('/api/map/build', post());
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'The map cannot be stored now.', status });
  });

  it('refuses a request from a page of another site: the host guard does not stop a form of that page', async () => {
    const updateMap = vi.fn();
    const response = await createUpdateRoutes({ updateMap }).request(
      '/api/map/build',
      post({ origin: 'https://evil.example' }),
    );
    expect(response.status).toBe(403);
    expect(updateMap).not.toHaveBeenCalled();
  });

  it.each([
    ['127.0.0.1:4747', 'http://127.0.0.1:4747'],
    ['[::1]:4747', 'http://[::1]:4747'],
    // `npm run dev`: the proxy of Vite keeps the Host of the page.
    ['localhost:5173', 'http://localhost:5173'],
  ])('accepts the page of its own Host %s', async (host, origin) => {
    const response = await createUpdateRoutes().request('/api/map/build', post({ host, origin }));
    expect(response.status).toBe(200);
  });

  it('refuses a page of another local service: the Origin is not the page of this server', async () => {
    const updateMap = vi.fn();
    const response = await createUpdateRoutes({ updateMap }).request(
      '/api/map/build',
      post({ origin: 'http://localhost:3000' }),
    );
    expect(response.status).toBe(403);
    expect(updateMap).not.toHaveBeenCalled();
  });

  it('refuses the origin "null" of a sandboxed page or a local file', async () => {
    const response = await createUpdateRoutes().request('/api/map/build', post({ origin: 'null' }));
    expect(response.status).toBe(403);
  });

  it('refuses GET: only a POST of the page starts an update', async () => {
    const updateMap = vi.fn();
    const response = await createUpdateRoutes({ updateMap }).request('/api/map/build', LOCAL);
    expect(response.status).toBe(404);
    expect(updateMap).not.toHaveBeenCalled();
  });
});

describe('POST /api/features/review', () => {
  const post = (body: unknown, headers: Record<string, string> = {}) => ({
    method: 'POST',
    headers: { ...LOCAL.headers, 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

  it('gives the commit and the feature to the review', async () => {
    const reviewFeature = vi.fn(() => ({ isReviewed: true as const }));
    const response = await createTestRoutes({ reviewFeature }).request(
      '/api/features/review',
      post({ commit: 'b2', entries: ['index.ts'], featureId: 'n4' }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ isReviewed: true });
    expect(reviewFeature).toHaveBeenCalledWith({ commit: 'b2', entries: ['index.ts'], featureId: 'n4' });
  });

  it('gives the problem with 409 when the mark stays', async () => {
    const problem = 'The stored map changed after the page loaded it. Reload the page.';
    const app = createTestRoutes({ reviewFeature: () => ({ isReviewed: false, problem }) });
    const response = await app.request(
      '/api/features/review',
      post({ commit: 'a1', entries: ['index.ts'], featureId: 'n4' }),
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: problem });
  });

  it('refuses a body without the commit, the entry files or the feature', async () => {
    const reviewFeature = vi.fn();
    const app = createTestRoutes({ reviewFeature });
    expect((await app.request('/api/features/review', post({ entries: ['index.ts'], featureId: 'n4' }))).status).toBe(
      400,
    );
    expect((await app.request('/api/features/review', post({ commit: 'b2', featureId: 'n4' }))).status).toBe(400);
    expect(
      (await app.request('/api/features/review', post({ commit: 'b2', entries: [], featureId: 'n4' }))).status,
    ).toBe(400);
    expect((await app.request('/api/features/review', { ...post({}), body: 'not json' })).status).toBe(400);
    expect(reviewFeature).not.toHaveBeenCalled();
  });

  it('refuses a request from a page of another site', async () => {
    const reviewFeature = vi.fn();
    const response = await createTestRoutes({ reviewFeature }).request(
      '/api/features/review',
      post({ commit: 'b2', entries: ['index.ts'], featureId: 'n4' }, { origin: 'https://evil.example' }),
    );
    expect(response.status).toBe(403);
    expect(reviewFeature).not.toHaveBeenCalled();
  });
});

describe('POST /api/features/review-all', () => {
  const post = (body: unknown, headers: Record<string, string> = {}) => ({
    method: 'POST',
    headers: { ...LOCAL.headers, 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

  it('gives the commit and the entry files of the shown map to the review of all of the features', async () => {
    const reviewAllFeatures = vi.fn(() => ({ isReviewed: true as const }));
    const response = await createTestRoutes({ reviewAllFeatures }).request(
      '/api/features/review-all',
      post({ commit: 'b2', entries: ['index.ts'], featureIds: ['n1', 'n2'] }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ isReviewed: true });
    expect(reviewAllFeatures).toHaveBeenCalledWith({ commit: 'b2', entries: ['index.ts'], featureIds: ['n1', 'n2'] });
  });

  it('gives the problem with 409 when the marks stay', async () => {
    const problem = 'The stored map changed after the page loaded it. Reload the page.';
    const app = createTestRoutes({ reviewAllFeatures: () => ({ isReviewed: false, problem }) });
    const response = await app.request(
      '/api/features/review-all',
      post({ commit: 'a1', entries: ['index.ts'], featureIds: ['n1'] }),
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: problem });
  });

  it('refuses a body without the commit, the entry files or the ids of the marked features', async () => {
    const reviewAllFeatures = vi.fn();
    const app = createTestRoutes({ reviewAllFeatures });
    const request = (body: unknown) => app.request('/api/features/review-all', post(body));
    expect((await request({ entries: ['index.ts'], featureIds: ['n1'] })).status).toBe(400);
    expect((await request({ commit: 'b2', featureIds: ['n1'] })).status).toBe(400);
    expect((await request({ commit: 'b2', entries: [], featureIds: ['n1'] })).status).toBe(400);
    expect((await request({ commit: 'b2', entries: ['index.ts'] })).status).toBe(400);
    expect((await request({ commit: 'b2', entries: ['index.ts'], featureIds: [] })).status).toBe(400);
    expect((await app.request('/api/features/review-all', { ...post({}), body: 'not json' })).status).toBe(400);
    expect(reviewAllFeatures).not.toHaveBeenCalled();
  });

  it('refuses a request from a page of another site', async () => {
    const reviewAllFeatures = vi.fn();
    const response = await createTestRoutes({ reviewAllFeatures }).request(
      '/api/features/review-all',
      post({ commit: 'b2', entries: ['index.ts'], featureIds: ['n1'] }, { origin: 'https://evil.example' }),
    );
    expect(response.status).toBe(403);
    expect(reviewAllFeatures).not.toHaveBeenCalled();
  });
});

describe('GET /api/features/changes (S50)', () => {
  const COMMIT = 'c'.repeat(40);
  const query = (parameters: Partial<Record<string, string | string[]>>) => {
    const search = new URLSearchParams();
    for (const [name, value] of Object.entries(parameters)) {
      for (const item of [value ?? []].flat()) search.append(name, item);
    }
    return `/api/features/changes?${search}`;
  };

  it('gives the feature and the shown map to the reader, and gives its changes', async () => {
    const changes = { featureId: 'n4', commit: COMMIT, groups: [] };
    const readFeatureChanges = vi.fn(() => ({ changes }));
    const response = await createTestRoutes({ readFeatureChanges }).request(
      query({ featureId: 'n4', commit: COMMIT, entries: ['index.ts', 'web/main.tsx'] }),
      LOCAL,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(changes);
    expect(readFeatureChanges).toHaveBeenCalledWith({
      featureId: 'n4',
      commit: COMMIT,
      entries: ['index.ts', 'web/main.tsx'],
    });
  });

  it('gives 409 for another map and 404 for an unknown feature', async () => {
    const changedMap = createTestRoutes({ readFeatureChanges: () => ({ problem: 'Reload.', isMapChanged: true }) });
    const request = query({ featureId: 'n4', commit: COMMIT, entries: 'index.ts' });
    const conflict = await changedMap.request(request, LOCAL);
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toEqual({ error: 'Reload.' });
    const unknown = createTestRoutes({ readFeatureChanges: () => ({ problem: 'No feature.', isMapChanged: false }) });
    expect((await unknown.request(request, LOCAL)).status).toBe(404);
  });

  it('gives 400 and does not read git for a commit that is not a commit id, or without the feature or the entries', async () => {
    const readFeatureChanges = vi.fn();
    const app = createTestRoutes({ readFeatureChanges });
    for (const parameters of [
      { featureId: 'n4', commit: '--output=x', entries: 'index.ts' },
      { featureId: 'n4', commit: 'HEAD~1', entries: 'index.ts' },
      { commit: COMMIT, entries: 'index.ts' },
      { featureId: 'n4', commit: COMMIT },
    ]) {
      expect((await app.request(query(parameters), LOCAL)).status).toBe(400);
    }
    expect(readFeatureChanges).not.toHaveBeenCalled();
  });
});

describe('GET /api/features/card (S62d)', () => {
  const COMMIT = 'c'.repeat(40);
  const query = (parameters: Partial<Record<string, string | string[]>>) => {
    const search = new URLSearchParams();
    for (const [name, value] of Object.entries(parameters)) {
      for (const item of [value ?? []].flat()) search.append(name, item);
    }
    return `/api/features/card?${search}`;
  };
  const CARD = 'AntAtlas card of the feature «Build»\nPath: CLI › Build\nTests 0:';

  it('gives the feature and the shown map to the reader, and gives the card as plain text without a line end', async () => {
    const readFeatureCard = vi.fn(() => ({ text: CARD }));
    const response = await createTestRoutes({ readFeatureCard }).request(
      query({ featureId: 'n4', commit: COMMIT, entries: ['index.ts', 'web/main.tsx'] }),
      LOCAL,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/^text\/plain; charset=utf-8$/i);
    expect(await response.text()).toBe(CARD);
    expect(readFeatureCard).toHaveBeenCalledWith({
      featureId: 'n4',
      commit: COMMIT,
      entries: ['index.ts', 'web/main.tsx'],
    });
  });

  it('gives 409 for another map and 404 for an unknown feature, with the message as JSON', async () => {
    const request = query({ featureId: 'n4', commit: COMMIT, entries: 'index.ts' });
    const changedMap = createTestRoutes({ readFeatureCard: () => ({ problem: 'Reload.', isMapChanged: true }) });
    const conflict = await changedMap.request(request, LOCAL);
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toEqual({ error: 'Reload.' });
    const unknown = createTestRoutes({ readFeatureCard: () => ({ problem: 'No feature.', isMapChanged: false }) });
    const notFound = await unknown.request(request, LOCAL);
    expect(notFound.status).toBe(404);
    expect(await notFound.json()).toEqual({ error: 'No feature.' });
  });

  it('gives 400 and does not read the map for a commit that is not a commit id, or without the feature or the entries', async () => {
    const readFeatureCard = vi.fn();
    const app = createTestRoutes({ readFeatureCard });
    for (const parameters of [
      { featureId: 'n4', commit: '--output=x', entries: 'index.ts' },
      { featureId: 'n4', commit: 'HEAD~1', entries: 'index.ts' },
      { commit: COMMIT, entries: 'index.ts' },
      { featureId: 'n4', commit: COMMIT },
    ]) {
      expect((await app.request(query(parameters), LOCAL)).status).toBe(400);
    }
    expect(readFeatureCard).not.toHaveBeenCalled();
  });

  it('refuses a Host that is not local', async () => {
    const readFeatureCard = vi.fn(() => ({ text: CARD }));
    const response = await createTestRoutes({ readFeatureCard }).request(
      query({ featureId: 'n4', commit: COMMIT, entries: 'index.ts' }),
      { headers: { host: 'evil.example:4747' } },
    );
    expect(response.status).toBe(403);
    expect(readFeatureCard).not.toHaveBeenCalled();
  });
});

describe('GET /api/map/events', () => {
  /** The real feed of the server, and the number of the open pages that it serves. */
  function createCountedFeed() {
    const feed = shareCodeChanges();
    let pageCount = 0;
    const subscribe = (subscriber: CodeChangeSubscriber) => {
      pageCount += 1;
      const unsubscribe = feed.subscribe(subscriber);
      return () => {
        pageCount -= 1;
        unsubscribe();
      };
    };
    return { ...feed, subscribe, countPages: () => pageCount };
  }

  /** Reads the stream until the text has all of the parts. */
  async function readUntil(reader: ReadableStreamDefaultReader<Uint8Array>, parts: string[]): Promise<string> {
    const decoder = new TextDecoder();
    let text = '';
    while (!parts.every((part) => text.includes(part))) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    return text;
  }

  it('gives each change of the code to each open page, as server-sent events', async () => {
    const feed = createCountedFeed();
    const app = createTestRoutes({ codeChanges: feed });
    const responses = await Promise.all([app.request('/api/map/events', LOCAL), app.request('/api/map/events', LOCAL)]);
    for (const response of responses) {
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('text/event-stream');
    }
    const readers = responses.map((response) => response.body?.getReader());
    await vi.waitFor(() => expect(feed.countPages()).toBe(2));
    feed.publish('code-change');
    feed.publish('map-change');
    for (const reader of readers) {
      if (!reader) throw new Error('no body');
      const text = await readUntil(reader, ['event: code-change', 'event: map-change']);
      expect(text).toMatch(/^: connected\n\nevent: code-change\ndata: \n\nevent: map-change\ndata: \n\n$/);
      await reader.cancel();
    }
  });

  it('keeps at most one event for a page that does not read: map-change tells more than code-change', async () => {
    const feed = createCountedFeed();
    const response = await createTestRoutes({ codeChanges: feed }).request('/api/map/events', LOCAL);
    await vi.waitFor(() => expect(feed.countPages()).toBe(1));
    for (const event of ['code-change', 'code-change', 'map-change', 'code-change', 'code-change'] as const) {
      feed.publish(event);
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error('no body');
    const text = await readUntil(reader, ['event: map-change']);
    expect(text).toBe(': connected\n\nevent: code-change\ndata: \n\nevent: map-change\ndata: \n\n');
    await reader.cancel();
  });

  it('removes the page when it disconnects', async () => {
    const feed = createCountedFeed();
    const response = await createTestRoutes({ codeChanges: feed }).request('/api/map/events', LOCAL);
    await vi.waitFor(() => expect(feed.countPages()).toBe(1));
    await response.body?.cancel();
    await vi.waitFor(() => expect(feed.countPages()).toBe(0));
    feed.publish('code-change');
  });

  it('ends the stream of each page when the server stops, also with events that the page did not read', async () => {
    const feed = createCountedFeed();
    const response = await createTestRoutes({ codeChanges: feed }).request('/api/map/events', LOCAL);
    const reader = response.body?.getReader();
    await vi.waitFor(() => expect(feed.countPages()).toBe(1));
    feed.publish('code-change');
    feed.publish('map-change');
    feed.end();
    if (!reader) throw new Error('no body');
    await readUntil(reader, ['never in the stream']);
    expect(await reader.read()).toEqual({ done: true, value: undefined });
    expect(feed.countPages()).toBe(0);
  });

  it('refuses a host that is not local', async () => {
    const feed = createCountedFeed();
    const response = await createTestRoutes({ codeChanges: feed }).request('/api/map/events', {
      headers: { host: 'evil.example:4747' },
    });
    expect(response.status).toBe(403);
    expect(feed.countPages()).toBe(0);
  });
});

describe('parseHostName', () => {
  it.each([
    ['localhost:5173', 'localhost'],
    ['127.0.0.1', '127.0.0.1'],
    ['[::1]:4747', '[::1]'],
    [undefined, ''],
  ])('%s → %s', (header, expected) => {
    expect(parseHostName(header)).toBe(expected);
  });
});

describe('GET /api/agent-searches/events', () => {
  const START: AgentSearchEvent = {
    id: 'claude-code:call-1',
    agent: 'claude-code',
    phase: 'start',
    startedAt: 1_796_100_000_000,
    summary: 'rg findFeature',
    files: [],
    folders: ['src/store'],
  };
  const END: AgentSearchEvent = {
    ...START,
    phase: 'end',
    endedAt: 1_796_100_000_840,
    files: ['src/store/save.ts'],
    folders: [],
  };

  async function readText(reader: ReadableStreamDefaultReader<Uint8Array>, part: string): Promise<string> {
    const decoder = new TextDecoder();
    let text = '';
    while (!text.includes(part)) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    return text;
  }

  it('gives each search to the page as a server-sent event with the data of the search', async () => {
    const feed = shareAgentSearches();
    const response = await createTestRoutes({ agentSearches: feed }).request('/api/agent-searches/events', LOCAL);
    expect(response.headers.get('content-type')).toBe('text/event-stream');
    const reader = response.body?.getReader();
    if (!reader) throw new Error('no body');
    await readText(reader, ': connected');
    feed.publish(START);
    feed.publish(END);
    const text = await readText(reader, '"phase":"end"');
    const events = [...text.matchAll(/event: agent-search\ndata: (.*)\n\n/g)].map((match) =>
      AgentSearchEventSchema.parse(JSON.parse(match[1] as string)),
    );
    expect(events).toEqual([START, END]);
    await reader.cancel();
  });

  it('ends the stream when the server stops', async () => {
    const feed = shareAgentSearches();
    const response = await createTestRoutes({ agentSearches: feed }).request('/api/agent-searches/events', LOCAL);
    const reader = response.body?.getReader();
    if (!reader) throw new Error('no body');
    await readText(reader, ': connected');
    feed.end();
    await readText(reader, 'never in the stream');
    expect(await reader.read()).toEqual({ done: true, value: undefined });
  });

  it('refuses a host that is not local', async () => {
    const response = await createTestRoutes().request('/api/agent-searches/events', {
      headers: { host: 'evil.example:4747' },
    });
    expect(response.status).toBe(403);
  });
});

describe('GET /api/task-cards/events (S68d)', () => {
  const RECORD: TaskCardRecord = {
    time: '2026-12-07T17:00:00.000Z',
    sessionId: 's1',
    prompt: 'change the build',
    modelMilliseconds: 4201,
    features: [{ id: 'n1', name: 'Build' }],
    way: 'model',
    bytes: 4,
    text: 'card',
  };

  async function readText(reader: ReadableStreamDefaultReader<Uint8Array>, part: string): Promise<string> {
    const decoder = new TextDecoder();
    let text = '';
    while (!text.includes(part)) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    return text;
  }

  it('gives the records at the connection and after each change, as server-sent events', async () => {
    let records: TaskCardRecord[] = [];
    const feed = shareTaskCards(() => records);
    const response = await createTestRoutes({ taskCards: feed }).request('/api/task-cards/events', LOCAL);
    expect(response.headers.get('content-type')).toBe('text/event-stream');
    const reader = response.body?.getReader();
    if (!reader) throw new Error('no body');
    expect(await readText(reader, 'data: []')).toContain('event: task-cards\ndata: []\n\n');
    records = [RECORD];
    feed.publish();
    const text = await readText(reader, '"text":"card"');
    const data = text.match(/event: task-cards\ndata: (.*)\n\n/)?.[1];
    expect(z.array(TaskCardRecordSchema).parse(JSON.parse(data ?? ''))).toEqual([RECORD]);
    await reader.cancel();
  });

  it('ends the stream when the server stops', async () => {
    const feed = shareTaskCards(() => []);
    const response = await createTestRoutes({ taskCards: feed }).request('/api/task-cards/events', LOCAL);
    const reader = response.body?.getReader();
    if (!reader) throw new Error('no body');
    await readText(reader, 'data: []');
    feed.end();
    await readText(reader, 'never in the stream');
    expect(await reader.read()).toEqual({ done: true, value: undefined });
  });

  it('refuses a host that is not local', async () => {
    const response = await createTestRoutes().request('/api/task-cards/events', {
      headers: { host: 'evil.example:4747' },
    });
    expect(response.status).toBe(403);
  });
});

describe('POST /api/task-card/preview (S68d)', () => {
  const PAGE = { host: '127.0.0.1:4747', origin: 'http://127.0.0.1:4747', 'content-type': 'application/json' };
  const CARD: TaskCardDecision = {
    modelMilliseconds: 3100,
    features: [{ id: 'n1', name: 'Build' }],
    way: 'model',
    bytes: 4,
    text: 'card',
  };

  it('gives the text of the task to the preview, and gives its card', async () => {
    const previewTaskCard = vi.fn(async () => CARD);
    const response = await createTestRoutes({ previewTaskCard }).request('/api/task-card/preview', {
      method: 'POST',
      headers: PAGE,
      body: JSON.stringify({ task: 'change the build of the map' }),
    });
    expect(response.status).toBe(200);
    expect(TaskCardDecisionSchema.parse(await response.json())).toEqual(CARD);
    expect(previewTaskCard).toHaveBeenCalledWith('change the build of the map');
  });

  it('gives the reason of a task without a card', async () => {
    const response = await createTestRoutes({ previewTaskCard: async () => ({ reason: 'a short text' }) }).request(
      '/api/task-card/preview',
      { method: 'POST', headers: PAGE, body: JSON.stringify({ task: 'go' }) },
    );
    expect(await response.json()).toEqual({ reason: 'a short text' });
  });

  it('gives the message of an error with 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = createTestRoutes({ previewTaskCard: () => Promise.reject(new Error('The repo has no stored map.')) });
    const response = await app.request('/api/task-card/preview', {
      method: 'POST',
      headers: PAGE,
      body: JSON.stringify({ task: 'change the build of the map' }),
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'The repo has no stored map.' });
  });

  it('refuses a body without a task, and does not run the preview', async () => {
    const previewTaskCard = vi.fn(async () => CARD);
    for (const body of ['{}', '{"task":""}', 'not json', JSON.stringify({ task: 'x'.repeat(20_001) })]) {
      const response = await createTestRoutes({ previewTaskCard }).request('/api/task-card/preview', {
        method: 'POST',
        headers: PAGE,
        body,
      });
      expect(response.status).toBe(400);
    }
    expect(previewTaskCard).not.toHaveBeenCalled();
  });

  it('refuses a page of another site and a host that is not local: the model costs money', async () => {
    const previewTaskCard = vi.fn(async () => CARD);
    const app = createTestRoutes({ previewTaskCard });
    const body = JSON.stringify({ task: 'change the build of the map' });
    const otherSite = await app.request('/api/task-card/preview', {
      method: 'POST',
      headers: { ...PAGE, origin: 'https://evil.example' },
      body,
    });
    expect(otherSite.status).toBe(403);
    const otherHost = await app.request('/api/task-card/preview', {
      method: 'POST',
      headers: { ...PAGE, host: 'evil.example:4747' },
      body,
    });
    expect(otherHost.status).toBe(403);
    expect(previewTaskCard).not.toHaveBeenCalled();
  });
});

describe('the built page', () => {
  it('gives the page without a cache: a reload after an update of the tool gets the new page (fix of S53)', async () => {
    const webFolder = mkdtempSync(join(tmpdir(), 'antatlas-web-'));
    try {
      mkdirSync(join(webFolder, 'assets'));
      writeFileSync(join(webFolder, 'index.html'), '<script type="module" src="/assets/index-a1.js"></script>');
      writeFileSync(join(webFolder, 'assets/index-a1.js'), 'export {};');
      const app = createTestRoutes({ webFolder });
      const page = await app.request('/', LOCAL);
      expect(page.status).toBe(200);
      expect(page.headers.get('cache-control')).toBe('no-cache');
      // The name of a built script changes with its code: the browser can keep it.
      const script = await app.request('/assets/index-a1.js', LOCAL);
      expect(script.status).toBe(200);
      expect(script.headers.get('cache-control')).toBeNull();
    } finally {
      rmSync(webFolder, { recursive: true, force: true });
    }
  });
});
