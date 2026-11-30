import { serveStatic } from '@hono/node-server/serve-static';
import { type Context, Hono } from 'hono';
import type { CodeMap } from '../../code-map-contract/code-map-schema.ts';
import type { MapUpdateStatus } from '../../code-map-contract/map-update-status-schema.ts';
import { hostGuard } from './host-guard.ts';
import { originGuard } from './origin-guard.ts';

export interface RouteDependencies {
  /** Gives the map of the repo: the stored map, or a map that the engine builds in memory. */
  loadMap: () => CodeMap | Promise<CodeMap>;
  /** Tells whether the stored map needs an update, and whether the update can start now. */
  loadMapStatus: () => MapUpdateStatus | Promise<MapUpdateStatus>;
  /**
   * Builds and stores the map, and names the new features. Gives the status when the update cannot
   * start now. `namingProblem` tells why a new feature has no name: the map is stored all the same.
   */
  updateMap: () => Promise<
    { isUpdated: true; map: CodeMap; namingProblem?: string } | { isUpdated: false; status: MapUpdateStatus }
  >;
  /** The built page (dist/web). Absent in dev, where Vite serves the page. */
  webFolder?: string;
}

export function createRoutes(dependencies: RouteDependencies): Hono {
  const app = new Hono();
  app.use('*', hostGuard);
  app.get('/api/map', (context) => respond(context, 'cannot build the map', dependencies.loadMap));
  app.get('/api/map/status', (context) =>
    respond(context, 'cannot read the status of the map', dependencies.loadMapStatus),
  );
  // The OK button of the page: the update writes `.antatlas/map.json` into the repo. The namer
  // can take a minute: the answer comes after it.
  app.post('/api/map/build', originGuard, (context) =>
    respond(context, 'cannot update the map', async () => {
      const result = await dependencies.updateMap();
      if (result.isUpdated) return { map: result.map, namingProblem: result.namingProblem };
      return context.json({ error: 'The map cannot be stored now.', status: result.status }, 409);
    }),
  );
  if (dependencies.webFolder) {
    app.use('/*', serveStatic({ root: dependencies.webFolder }));
  }
  return app;
}

/** Gives the value as JSON, or the message of the error with the status 500. */
async function respond(context: Context, problem: string, load: () => unknown): Promise<Response> {
  try {
    const value = await load();
    return value instanceof Response ? value : context.json(value);
  } catch (error) {
    // The page shows this message. The server log keeps the full error.
    console.error(`antatlas-viz: ${problem}:`, error);
    return context.json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
}
