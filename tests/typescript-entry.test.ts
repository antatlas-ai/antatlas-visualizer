import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  findJavaScriptEntryFiles,
  findTypeScriptEntryFiles,
  isProjectFile,
} from '../src/build-code-map/read-call-graph/languages/typescript/find-entry-files.ts';

const repos: string[] = [];

/** The main entry file: the main program. */
const findMainTypeScriptEntryFile = (repoPath: string) => findTypeScriptEntryFiles(repoPath).mainEntryFile;
const findMainJavaScriptEntryFile = (repoPath: string) => findJavaScriptEntryFiles(repoPath).mainEntryFile;

/** A temporary repo with the given files. A value of `null` makes an empty file. */
function makeRepo(files: Record<string, string | object | null>): string {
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

describe('findTypeScriptEntryFiles: the main entry file', () => {
  it('takes `bin` from package.json when it is a string', () => {
    expect(findMainTypeScriptEntryFile(makeRepo({ 'package.json': { bin: './cli.ts' }, 'cli.ts': null }))).toBe(
      'cli.ts',
    );
  });

  it('takes the first value of `bin` when it is an object', () => {
    const root = makeRepo({
      'package.json': { bin: { tool: 'bin/tool.ts', other: 'bin/other.ts' } },
      'bin/tool.ts': null,
    });
    expect(findMainTypeScriptEntryFile(root)).toBe('bin/tool.ts');
  });

  it('takes `main` when there is no `bin`', () => {
    expect(findMainTypeScriptEntryFile(makeRepo({ 'package.json': { main: 'src/app.ts' }, 'src/app.ts': null }))).toBe(
      'src/app.ts',
    );
  });

  it('skips a `bin` that points to built JavaScript and uses the next candidate', () => {
    const root = makeRepo({ 'package.json': { bin: 'dist/cli.js' }, 'dist/cli.js': null, 'src/index.ts': null });
    expect(findMainTypeScriptEntryFile(root)).toBe('src/index.ts');
  });

  it('skips a candidate that does not exist', () => {
    expect(findMainTypeScriptEntryFile(makeRepo({ 'package.json': { main: 'gone.ts' }, 'main.ts': null }))).toBe(
      'main.ts',
    );
  });

  it('skips an entry outside the repo', () => {
    expect(findMainTypeScriptEntryFile(makeRepo({ 'package.json': { main: '../outside.ts' } }))).toBeUndefined();
  });

  it('skips a symbolic link to a file outside the repo', () => {
    const outside = makeRepo({ 'secret.ts': null });
    const root = makeRepo({ 'package.json': { main: 'link.ts' }, 'src/index.ts': null });
    symlinkSync(join(outside, 'secret.ts'), join(root, 'link.ts'));
    expect(findMainTypeScriptEntryFile(root)).toBe('src/index.ts');
  });

  it('skips a declaration file', () => {
    expect(
      findMainTypeScriptEntryFile(makeRepo({ 'package.json': { main: 'index.d.ts' }, 'index.d.ts': null })),
    ).toBeUndefined();
  });

  it.each([
    ['index.ts', { 'index.ts': null, 'src/index.ts': null }],
    ['src/index.ts', { 'src/index.ts': null, 'main.ts': null }],
    ['src/main.ts', { 'src/main.ts': null }],
    ['src/main.tsx', { 'src/main.tsx': null }],
    ['index.mts', { 'index.mts': null }],
  ])('finds %s without package.json', (expected, files) => {
    expect(findMainTypeScriptEntryFile(makeRepo(files))).toBe(expected);
  });

  it('gives undefined for a repo without TypeScript', () => {
    expect(findMainTypeScriptEntryFile(makeRepo({ 'README.md': 'hello', 'main.go': 'package main' }))).toBeUndefined();
  });

  it('ignores a package.json that is not valid JSON', () => {
    expect(findMainTypeScriptEntryFile(makeRepo({ 'package.json': '{ not json', 'index.ts': null }))).toBe('index.ts');
  });

  it('ignores a package.json that is a symbolic link to a file outside the repo', () => {
    const outside = makeRepo({ 'package.json': { main: 'app.ts' } });
    const root = makeRepo({ 'app.ts': null, 'index.ts': null });
    symlinkSync(join(outside, 'package.json'), join(root, 'package.json'));
    expect(findMainTypeScriptEntryFile(root)).toBe('index.ts');
  });

  // A read of a named pipe waits for a writer: the CLI stops at the start.
  it('ignores a package.json that is a named pipe', () => {
    const root = makeRepo({ 'index.ts': null });
    execFileSync('mkfifo', [join(root, 'package.json')]);
    expect(findMainTypeScriptEntryFile(root)).toBe('index.ts');
  });
});

describe('findJavaScriptEntryFiles: the main entry file', () => {
  it('takes `main` from package.json', () => {
    expect(findMainJavaScriptEntryFile(makeRepo({ 'package.json': { main: 'index.js' }, 'index.js': null }))).toBe(
      'index.js',
    );
  });

  it.each([
    ['src/index.js', { 'src/index.js': null }],
    ['index.mjs', { 'index.mjs': null }],
    ['src/main.jsx', { 'src/main.jsx': null }],
  ])('finds %s without package.json', (expected, files) => {
    expect(findMainJavaScriptEntryFile(makeRepo(files))).toBe(expected);
  });

  it('does not take a TypeScript file', () => {
    expect(
      findMainJavaScriptEntryFile(makeRepo({ 'package.json': { main: 'src/index.ts' }, 'src/index.ts': null })),
    ).toBe(undefined);
  });
});

describe('findTypeScriptEntryFiles: the entry files of the web pages (S28b)', () => {
  it('takes the module script of each index.html after the main entry file', () => {
    const root = makeRepo({
      'package.json': { bin: 'bin/cli.ts' },
      'bin/cli.ts': null,
      'web/index.html': '<html><body><script type="module" src="./main.tsx"></script></body></html>',
      'web/main.tsx': null,
      'admin/index.html': "<script src='/src/admin.ts' type='module'></script>",
      'admin/src/admin.ts': null,
    });
    expect(findTypeScriptEntryFiles(root)).toEqual({
      mainEntryFile: 'bin/cli.ts',
      otherEntryFiles: ['admin/src/admin.ts', 'web/main.tsx'],
    });
  });

  it('finds the page of a Vite app at the repo root, and takes its entry file one time', () => {
    const root = makeRepo({
      'index.html': '<script type="module" src="/src/main.tsx?v=2"></script>',
      'src/main.tsx': null,
    });
    expect(findTypeScriptEntryFiles(root)).toEqual({ mainEntryFile: 'src/main.tsx', otherEntryFiles: [] });
  });

  it('skips a script that is not a module, an external script, a script in a comment and a file outside the repo', () => {
    const root = makeRepo({
      'index.ts': null,
      'web/index.html': [
        '<script src="./classic.ts"></script>',
        '<script type="module" src="https://cdn.example.com/lib.ts"></script>',
        '<script type="module" src="//cdn.example.com/other.ts"></script>',
        '<!-- <script type="module" src="./old.ts"></script> -->',
        '<script type="module" src="../../outside.ts"></script>',
        '<script type="module">import "./inline.ts";</script>',
      ].join('\n'),
      'web/classic.ts': null,
      'web/old.ts': null,
    });
    expect(findTypeScriptEntryFiles(root)).toEqual({ mainEntryFile: 'index.ts', otherEntryFiles: [] });
  });

  it('reads a `>` in a quoted attribute, and does not read a script tag in the text of a script (qa of S28b)', () => {
    const root = makeRepo({
      'index.ts': null,
      'web/index.html': [
        '<script type="module" data-note="a > b" src="./main.ts"></script>',
        '<script>const html = \'<script type="module" src="./fake.ts"><\\/script>\';</script>',
        "<script type='module' src='./second.ts'></script>",
      ].join('\n'),
      'web/main.ts': null,
      'web/fake.ts': null,
      'web/second.ts': null,
    });
    expect(findTypeScriptEntryFiles(root).otherEntryFiles).toEqual(['web/main.ts', 'web/second.ts']);
  });

  it('does not go into node_modules, dist, build, the tests and the folders that start with a dot', () => {
    const page = '<script type="module" src="./main.ts"></script>';
    const root = makeRepo(
      Object.fromEntries(
        ['node_modules/lib', 'dist', 'build', '.cache', 'tests/fixtures/app', 'web'].flatMap((folder) => [
          [`${folder}/index.html`, page],
          [`${folder}/main.ts`, null],
        ]),
      ),
    );
    expect(findTypeScriptEntryFiles(root)).toEqual({ mainEntryFile: undefined, otherEntryFiles: ['web/main.ts'] });
  });

  it('takes only the source files of the language', () => {
    const root = makeRepo({
      'index.html': '<script type="module" src="./app.jsx"></script><script type="module" src="./page.ts"></script>',
      'app.jsx': null,
      'page.ts': null,
    });
    expect(findTypeScriptEntryFiles(root).otherEntryFiles).toEqual(['page.ts']);
    expect(findJavaScriptEntryFiles(root).otherEntryFiles).toEqual(['app.jsx']);
  });

  it('gives no entry file for a repo without an entry point', () => {
    expect(findTypeScriptEntryFiles(makeRepo({ 'README.md': 'hello' }))).toEqual({
      mainEntryFile: undefined,
      otherEntryFiles: [],
    });
  });

  it('counts index.html as a project file: a change of it can change the entry files', () => {
    expect(isProjectFile('index.html')).toBe(true);
    expect(isProjectFile('src/show-code-map/web-page/index.html')).toBe(true);
    expect(isProjectFile('docs/about.html')).toBe(false);
  });

  it('counts no file of the tests as a project file: it is not on the map (S41)', () => {
    const testFiles = [
      'tests/login.ts',
      'test/package.json',
      'src/__tests__/index.html',
      'src/login.test.ts',
      'src/login.spec.mjs',
      'src/Login.test.tsx',
    ];
    expect(testFiles.filter(isProjectFile)).toEqual([]);
    const projectFiles = ['src/test.ts', 'src/latest/login.ts', 'src/contest.ts', 'tsconfig.test.json', 'src/spec.js'];
    expect(projectFiles.filter(isProjectFile)).toEqual(projectFiles);
  });
});
