import { describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app.ts';
import { demoMap } from '../src/server/demo-map.ts';
import { hostName } from '../src/server/host-guard.ts';
import { CodeMapSchema } from '../src/shared/map.ts';

const app = createApp({ loadMap: () => demoMap('my-repo') });

describe('GET /api/map (smoke)', () => {
  it('gives a map that passes the schema', async () => {
    const response = await app.request('/api/map', { headers: { host: '127.0.0.1:4747' } });
    expect(response.status).toBe(200);
    const map = CodeMapSchema.parse(await response.json());
    expect(map.repo).toBe('my-repo');
    expect(map.nodes.length).toBeGreaterThan(0);
  });

  it('refuses a host that is not local', async () => {
    const response = await app.request('/api/map', { headers: { host: 'evil.example:4747' } });
    expect(response.status).toBe(403);
  });
});

describe('the map schema', () => {
  it('refuses a link to a node that does not exist', () => {
    const map = { repo: 'r', nodes: [{ id: 'a', label: 'A' }], links: [{ source: 'a', target: 'missing' }] };
    expect(CodeMapSchema.safeParse(map).success).toBe(false);
  });
});

describe('hostName', () => {
  it.each([
    ['localhost:5173', 'localhost'],
    ['127.0.0.1', '127.0.0.1'],
    ['[::1]:4747', '[::1]'],
    [undefined, ''],
  ])('%s → %s', (header, expected) => {
    expect(hostName(header)).toBe(expected);
  });
});
