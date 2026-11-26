import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { demoMap } from './demo-map.ts';

export interface ServerOptions {
  repoPath: string;
  port: number;
  webDir: string;
}

export function startServer(options: ServerOptions): { url: string; close: () => void } {
  const repoName = basename(options.repoPath);
  const app = createApp({
    loadMap: () => demoMap(repoName),
    webDir: existsSync(options.webDir) ? options.webDir : undefined,
  });
  const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: options.port });
  return { url: `http://127.0.0.1:${options.port}/`, close: () => server.close() };
}
