import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import type { CodeMap } from '../shared/map.ts';
import { hostGuard } from './host-guard.ts';

export interface AppDeps {
  /** Gives the map of the repo: the core engine. */
  loadMap: () => CodeMap | Promise<CodeMap>;
  /** The built page (dist/web). Absent in dev, where Vite serves the page. */
  webDir?: string;
}

export function createApp(deps: AppDeps): Hono {
  const app = new Hono();
  app.use('*', hostGuard);
  app.get('/api/map', async (c) => {
    try {
      return c.json(await deps.loadMap());
    } catch (error) {
      // The page shows this message. The server log keeps the full error.
      console.error('antatlas-viz: cannot build the map:', error);
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 500);
    }
  });
  if (deps.webDir) {
    app.use('/*', serveStatic({ root: deps.webDir }));
  }
  return app;
}
