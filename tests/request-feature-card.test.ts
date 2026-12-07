import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestFeatureCard } from '../src/show-code-map/web-page/map-view/request-feature-card.ts';

// The request of the button «Copy for the agent» of the panel (S62d): `GET /api/features/card`.

const COMMIT = 'c'.repeat(40);
const CARD = 'AntAtlas card of the feature «Build»\nTests 0:';

/** A fake `fetch` of the page: it gives this answer and keeps each requested URL. */
function stubFetch(response: Response): string[] {
  const urls: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    urls.push(url);
    return response;
  });
  return urls;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('requestFeatureCard', () => {
  it('asks for the feature of the shown map, with each entry file, and gives the text of the card', async () => {
    const urls = stubFetch(new Response(CARD, { headers: { 'content-type': 'text/plain; charset=utf-8' } }));
    const text = await requestFeatureCard({ featureId: 'n4', commit: COMMIT, entries: ['src/cli.ts', 'web/main.tsx'] });
    expect(text).toBe(CARD);
    expect(urls).toEqual([
      `/api/features/card?featureId=n4&commit=${COMMIT}&entries=src%2Fcli.ts&entries=web%2Fmain.tsx`,
    ]);
  });

  it('throws with the message of the server', async () => {
    stubFetch(
      Response.json({ error: 'The stored map changed after the page loaded it. Reload the page.' }, { status: 409 }),
    );
    await expect(requestFeatureCard({ featureId: 'n4', commit: COMMIT, entries: ['src/cli.ts'] })).rejects.toThrow(
      'The stored map changed after the page loaded it. Reload the page.',
    );
  });

  it('throws with the route and the status when the answer has no message', async () => {
    stubFetch(new Response('Internal Server Error', { status: 500 }));
    await expect(requestFeatureCard({ featureId: 'n4', commit: COMMIT, entries: ['src/cli.ts'] })).rejects.toThrow(
      'GET /api/features/card → 500',
    );
  });
});
