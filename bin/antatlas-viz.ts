#!/usr/bin/env node
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { EngineError, findTarget, type Target } from '../src/build-code-map/index.ts';
import { runNamer } from '../src/name-and-describe-features/index.ts';
import { startServer } from '../src/show-code-map/index.ts';
import { checkMapUpdate, runMapUpdate, updateMap } from '../src/update-code-map/index.ts';

const USAGE = [
  'Usage: antatlas-viz [--repo <path>] [--entry <file>] [--branch <name>] [--port <number>]',
  '       antatlas-viz build [--repo <path>] [--entry <file>] [--branch <name>]',
  '       antatlas-viz name [--repo <path>] [--entry <file>]',
  '',
  '  build  build the map and store it in .antatlas/map.json of the repo, at the last commit of the',
  '         target branch (--branch, default main); HEAD must be at that commit, and the code must',
  '         have no uncommitted changes',
  '  name   give new names to the guessed features and a description to each feature without one,',
  '         with Claude Code (`claude -p`); write them into .antatlas/features.json of the repo;',
  '         a name that is in the file stays',
].join('\n');

function exitWithUsage(message: string): never {
  console.error(`antatlas-viz: ${message}\n${USAGE}`);
  process.exit(2);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    repo: { type: 'string', default: '.' },
    entry: { type: 'string' },
    branch: { type: 'string', default: 'main' },
    port: { type: 'string', default: '4747' },
    help: { type: 'boolean', short: 'h', default: false },
  },
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const [command, ...extraArguments] = positionals;
if ((command !== undefined && command !== 'name' && command !== 'build') || extraArguments.length > 0)
  exitWithUsage(`unknown command: ${positionals.join(' ')}`);

const repoPath = resolve(values.repo);
if (!statSync(repoPath, { throwIfNoEntry: false })?.isDirectory()) exitWithUsage(`not a directory: ${repoPath}`);

let target: Target;
try {
  target = findTarget(repoPath, values.entry);
} catch (error) {
  if (error instanceof EngineError) exitWithUsage(error.message);
  throw error;
}

if (command === 'name') {
  try {
    process.exit(await runNamer(target, { info: console.log, error: console.error }));
  } catch (error) {
    console.error(`antatlas-viz: ${(error as Error).message}`);
    process.exit(1);
  }
}

if (command === 'build') {
  try {
    process.exit(await runMapUpdate(target, values.branch, { info: console.log, error: console.error }));
  } catch (error) {
    console.error(`antatlas-viz: ${(error as Error).message}`);
    process.exit(1);
  }
}

const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) exitWithUsage(`not a port number: ${values.port}`);

const webFolder = fileURLToPath(new URL('../dist/web', import.meta.url));
const { branch } = values;
const { url } = startServer({
  target,
  port,
  webFolder,
  loadMapStatus: () => checkMapUpdate(target, branch),
  updateMap: () => updateMap(target, branch),
});
console.log(
  `antatlas-viz: ${url} — repo ${repoPath}, ${target.language.id}, entry ${target.entryFile}, branch ${branch}`,
);
