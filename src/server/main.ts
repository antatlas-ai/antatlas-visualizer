import { existsSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { buildMap, type Target } from '../engine/index.ts';
import { readFeatureFile } from '../knowledge/feature-file.ts';
import { createApp } from './app.ts';

export interface ServerOptions {
  target: Target;
  port: number;
  webFolder: string;
}

export function startServer(options: ServerOptions): { url: string; close: () => void } {
  const app = createApp({
    // Build the map again for each request: the page then shows the current code and names.
    loadMap: () => buildMap(options.target, readFeatureFile(options.target.repoPath)),
    webFolder: existsSync(options.webFolder) ? options.webFolder : undefined,
  });
  const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: options.port });
  return { url: `http://127.0.0.1:${options.port}/`, close: () => server.close() };
}
