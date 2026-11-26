import { existsSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { buildMap, type Target } from '../engine/build-map.ts';
import { createApp } from './app.ts';

export interface ServerOptions {
  target: Target;
  port: number;
  webDir: string;
}

export function startServer(options: ServerOptions): { url: string; close: () => void } {
  const app = createApp({
    // Build the map again for each request: the page then shows the current code.
    loadMap: () => buildMap(options.target),
    webDir: existsSync(options.webDir) ? options.webDir : undefined,
  });
  const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: options.port });
  return { url: `http://127.0.0.1:${options.port}/`, close: () => server.close() };
}
