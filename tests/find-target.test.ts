import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { EngineError, findTarget } from '../src/build-code-map/index.ts';
import type { Language } from '../src/build-code-map/read-call-graph/language.ts';

const SAMPLE_APP = fileURLToPath(new URL('./fixtures/sample-app', import.meta.url));
const SAMPLE_JS = fileURLToPath(new URL('./fixtures/sample-js', import.meta.url));
const goRepo = mkdtempSync(join(tmpdir(), 'antatlas-go-'));
writeFileSync(join(goRepo, 'main.go'), 'package main\n');
const outside = mkdtempSync(join(tmpdir(), 'antatlas-outside-'));
writeFileSync(join(outside, 'secret.ts'), 'export const secret = 1;\n');
const linkRepo = mkdtempSync(join(tmpdir(), 'antatlas-link-'));
writeFileSync(join(linkRepo, 'types.d.ts'), 'export type A = string;\n');
symlinkSync(join(outside, 'secret.ts'), join(linkRepo, 'link.ts'));

afterAll(() => {
  for (const dir of [goRepo, outside, linkRepo]) rmSync(dir, { recursive: true, force: true });
});

describe('findTarget', () => {
  it('selects TypeScript and finds the entry file', () => {
    const target = findTarget(SAMPLE_APP);
    expect(target.language.id).toBe('typescript');
    expect(target.entryFiles).toEqual(['src/index.ts']);
  });

  it('selects JavaScript for a repo without TypeScript', () => {
    const target = findTarget(SAMPLE_JS);
    expect(target.language.id).toBe('javascript');
    expect(target.entryFiles).toEqual(['index.js']);
  });

  it('uses the entry file that the user gives', () => {
    expect(findTarget(SAMPLE_APP, 'src/log.ts').entryFiles).toEqual(['src/log.ts']);
    expect(findTarget(SAMPLE_APP, join(SAMPLE_APP, 'src/math.ts')).entryFiles).toEqual(['src/math.ts']);
  });

  it('refuses an entry file that is not in the repo', () => {
    expect(() => findTarget(SAMPLE_APP, 'src/missing.ts')).toThrow(EngineError);
    expect(() => findTarget(SAMPLE_APP, '../../call-tree.test.ts')).toThrow('the entry file is not in the repo');
  });

  it('refuses a symbolic link to a file outside the repo', () => {
    expect(() => findTarget(linkRepo, 'link.ts')).toThrow('the entry file is not in the repo: link.ts');
  });

  it('refuses a declaration file as the entry', () => {
    expect(() => findTarget(linkRepo, 'types.d.ts')).toThrow('no supported language for types.d.ts');
  });

  it('tells which languages it supports when the repo has none of them', () => {
    const supported = '(supported: typescript, javascript)';
    expect(() => findTarget(goRepo)).toThrow(`no supported language in ${goRepo} ${supported}`);
    expect(() => findTarget(goRepo, 'main.go')).toThrow(`no supported language for main.go ${supported}`);
  });

  it('selects a new language from the list without a change to the engine', () => {
    const go: Language = {
      id: 'go',
      isSourceFile: (file) => file.endsWith('.go'),
      canChangeMap: (file) => file.endsWith('.go') || file === 'go.mod',
      findEntryFiles: () => ['main.go'],
      openCallGraph: () => Promise.reject(new Error('not used')),
    };
    expect(findTarget(goRepo, undefined, [go]).language.id).toBe('go');
  });
});
