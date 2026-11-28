import { describe, expect, it, vi } from 'vitest';
import { type CodeMap, CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import { createRoutes } from '../src/show-code-map/http-server/create-routes.ts';
import { parseHostName } from '../src/show-code-map/http-server/host-guard.ts';

const MAP: CodeMap = {
  repo: 'my-repo',
  language: 'typescript',
  entry: 'index.ts',
  root: { id: 'n0', name: 'index.ts', kind: 'file', file: 'index.ts', line: 1, children: [] },
  features: [],
};
const LOCAL = { headers: { host: '127.0.0.1:4747' } };

describe('GET /api/map', () => {
  it('gives the map of the engine', async () => {
    const response = await createRoutes({ loadMap: () => MAP }).request('/api/map', LOCAL);
    expect(response.status).toBe(200);
    expect(CodeMapSchema.parse(await response.json())).toEqual(MAP);
  });

  it('gives the message of an engine error as JSON', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = createRoutes({
      loadMap: () => {
        throw new Error('TypeScript cannot open the entry file: index.ts');
      },
    });
    const response = await app.request('/api/map', LOCAL);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'TypeScript cannot open the entry file: index.ts' });
  });

  it('refuses a host that is not local', async () => {
    const response = await createRoutes({ loadMap: () => MAP }).request('/api/map', {
      headers: { host: 'evil.example:4747' },
    });
    expect(response.status).toBe(403);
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
