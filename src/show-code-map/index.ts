import { existsSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { readFeatureFile } from '../analysed-repo/feature-file.ts';
import { readMapFile } from '../analysed-repo/map-file.ts';
import { buildMap, type Target } from '../build-code-map/index.ts';
import { createRoutes, type RouteDependencies } from './http-server/create-routes.ts';

export interface ServerOptions {
  target: Target;
  port: number;
  webFolder: string;
  /** The status of the stored map. The entry point gives it from the feature that updates the map. */
  loadMapStatus: RouteDependencies['loadMapStatus'];
  /** Builds and stores the map: the OK button of the page. */
  updateMap: RouteDependencies['updateMap'];
}

export function startServer(options: ServerOptions): { url: string; close: () => void } {
  const app = createRoutes({
    loadMap: () => loadStoredMap(options.target),
    loadMapStatus: options.loadMapStatus,
    updateMap: options.updateMap,
    webFolder: existsSync(options.webFolder) ? options.webFolder : undefined,
  });
  const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: options.port });
  return { url: `http://127.0.0.1:${options.port}/`, close: () => server.close() };
}

/**
 * The stored map (`.antatlas/map.json`). Without a stored map that the server can read, the server
 * builds the map of the working tree in memory, as before S19: the status of the map tells why.
 */
async function loadStoredMap(target: Target) {
  try {
    const storedMap = readMapFile(target.repoPath);
    if (storedMap) return storedMap;
  } catch {
    // The status of the map gives the error to the page.
  }
  return buildMap(target, readFeatureFile(target.repoPath));
}
