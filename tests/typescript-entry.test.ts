import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findJavaScriptEntry, findTypeScriptEntry } from '../src/engine/languages/typescript/entry.ts';

const repos: string[] = [];

/** A temporary repo with the given files. A value of `null` makes an empty file. */
function repo(files: Record<string, string | object | null>): string {
  const root = mkdtempSync(join(tmpdir(), 'antatlas-entry-'));
  repos.push(root);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof content === 'object' && content ? JSON.stringify(content) : (content ?? ''));
  }
  return root;
}

afterEach(() => {
  for (const root of repos.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe('findTypeScriptEntry', () => {
  it('takes `bin` from package.json when it is a string', () => {
    expect(findTypeScriptEntry(repo({ 'package.json': { bin: './cli.ts' }, 'cli.ts': null }))).toBe('cli.ts');
  });

  it('takes the first value of `bin` when it is an object', () => {
    const root = repo({ 'package.json': { bin: { tool: 'bin/tool.ts', other: 'bin/other.ts' } }, 'bin/tool.ts': null });
    expect(findTypeScriptEntry(root)).toBe('bin/tool.ts');
  });

  it('takes `main` when there is no `bin`', () => {
    expect(findTypeScriptEntry(repo({ 'package.json': { main: 'src/app.ts' }, 'src/app.ts': null }))).toBe(
      'src/app.ts',
    );
  });

  it('skips a `bin` that points to built JavaScript and uses the next candidate', () => {
    const root = repo({ 'package.json': { bin: 'dist/cli.js' }, 'dist/cli.js': null, 'src/index.ts': null });
    expect(findTypeScriptEntry(root)).toBe('src/index.ts');
  });

  it('skips a candidate that does not exist', () => {
    expect(findTypeScriptEntry(repo({ 'package.json': { main: 'gone.ts' }, 'main.ts': null }))).toBe('main.ts');
  });

  it('skips an entry outside the repo', () => {
    expect(findTypeScriptEntry(repo({ 'package.json': { main: '../outside.ts' } }))).toBeUndefined();
  });

  it('skips a symbolic link to a file outside the repo', () => {
    const outside = repo({ 'secret.ts': null });
    const root = repo({ 'package.json': { main: 'link.ts' }, 'src/index.ts': null });
    symlinkSync(join(outside, 'secret.ts'), join(root, 'link.ts'));
    expect(findTypeScriptEntry(root)).toBe('src/index.ts');
  });

  it('skips a declaration file', () => {
    expect(findTypeScriptEntry(repo({ 'package.json': { main: 'index.d.ts' }, 'index.d.ts': null }))).toBeUndefined();
  });

  it.each([
    ['index.ts', { 'index.ts': null, 'src/index.ts': null }],
    ['src/index.ts', { 'src/index.ts': null, 'main.ts': null }],
    ['src/main.ts', { 'src/main.ts': null }],
    ['src/main.tsx', { 'src/main.tsx': null }],
    ['index.mts', { 'index.mts': null }],
  ])('finds %s without package.json', (expected, files) => {
    expect(findTypeScriptEntry(repo(files))).toBe(expected);
  });

  it('gives undefined for a repo without TypeScript', () => {
    expect(findTypeScriptEntry(repo({ 'README.md': 'hello', 'main.go': 'package main' }))).toBeUndefined();
  });

  it('ignores a package.json that is not valid JSON', () => {
    expect(findTypeScriptEntry(repo({ 'package.json': '{ not json', 'index.ts': null }))).toBe('index.ts');
  });

  it('ignores a package.json that is a symbolic link to a file outside the repo', () => {
    const outside = repo({ 'package.json': { main: 'app.ts' } });
    const root = repo({ 'app.ts': null, 'index.ts': null });
    symlinkSync(join(outside, 'package.json'), join(root, 'package.json'));
    expect(findTypeScriptEntry(root)).toBe('index.ts');
  });

  // A read of a named pipe waits for a writer: the CLI stops at the start.
  it('ignores a package.json that is a named pipe', () => {
    const root = repo({ 'index.ts': null });
    execFileSync('mkfifo', [join(root, 'package.json')]);
    expect(findTypeScriptEntry(root)).toBe('index.ts');
  });
});

describe('findJavaScriptEntry', () => {
  it('takes `main` from package.json', () => {
    expect(findJavaScriptEntry(repo({ 'package.json': { main: 'index.js' }, 'index.js': null }))).toBe('index.js');
  });

  it.each([
    ['src/index.js', { 'src/index.js': null }],
    ['index.mjs', { 'index.mjs': null }],
    ['src/main.jsx', { 'src/main.jsx': null }],
  ])('finds %s without package.json', (expected, files) => {
    expect(findJavaScriptEntry(repo(files))).toBe(expected);
  });

  it('does not take a TypeScript file', () => {
    expect(findJavaScriptEntry(repo({ 'package.json': { main: 'src/index.ts' }, 'src/index.ts': null }))).toBe(
      undefined,
    );
  });
});
