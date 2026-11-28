import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import type { CodeMap } from '../../code-map-contract/code-map-schema.ts';
import { hostGuard } from './host-guard.ts';

export interface RouteDependencies {
  /** Gives the map of the repo: the core engine. */
  loadMap: () => CodeMap | Promise<CodeMap>;
  /** The built page (dist/web). Absent in dev, where Vite serves the page. */
  webFolder?: string;
}

export function createRoutes(dependencies: RouteDependencies): Hono {
  const app = new Hono();
  app.use('*', hostGuard);
  app.get('/api/map', async (context) => {
    try {
      return context.json(await dependencies.loadMap());
    } catch (error) {
      // The page shows this message. The server log keeps the full error.
      console.error('antatlas-viz: cannot build the map:', error);
      return context.json({ error: error instanceof Error ? error.message : String(error) }, 500);
    }
  });
  if (dependencies.webFolder) {
    app.use('/*', serveStatic({ root: dependencies.webFolder }));
  }
  return app;
}
