#!/usr/bin/env node
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { EngineError, findTarget, type Target } from '../src/engine/build-map.ts';
import { startServer } from '../src/server/main.ts';

const USAGE = 'Usage: antatlas-viz [--repo <path>] [--entry <file>] [--port <number>]';

function fail(message: string): never {
  console.error(`antatlas-viz: ${message}\n${USAGE}`);
  process.exit(2);
}

const { values } = parseArgs({
  options: {
    repo: { type: 'string', default: '.' },
    entry: { type: 'string' },
    port: { type: 'string', default: '4747' },
    help: { type: 'boolean', short: 'h', default: false },
  },
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const repoPath = resolve(values.repo);
if (!statSync(repoPath, { throwIfNoEntry: false })?.isDirectory()) fail(`not a directory: ${repoPath}`);

let target: Target;
try {
  target = findTarget(repoPath, values.entry);
} catch (error) {
  if (error instanceof EngineError) fail(error.message);
  throw error;
}

const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) fail(`not a port number: ${values.port}`);

const webDir = fileURLToPath(new URL('../dist/web', import.meta.url));
const { url } = startServer({ target, port, webDir });
console.log(`antatlas-viz: ${url} — repo ${repoPath}, ${target.language.id}, entry ${target.entry}`);
