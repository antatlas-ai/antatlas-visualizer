import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import type { CodeMap } from '../shared/map.ts';
import { hostGuard } from './host-guard.ts';

export interface AppDeps {
  /** Gives the map of the repo. S02: the demo map; S03: the core engine. */
  loadMap: () => CodeMap | Promise<CodeMap>;
  /** The built page (dist/web). Absent in dev, where Vite serves the page. */
  webDir?: string;
}

export function createApp(deps: AppDeps): Hono {
  const app = new Hono();
  app.use('*', hostGuard);
  app.get('/api/map', async (c) => c.json(await deps.loadMap()));
  if (deps.webDir) {
    app.use('/*', serveStatic({ root: deps.webDir }));
  }
  return app;
}
