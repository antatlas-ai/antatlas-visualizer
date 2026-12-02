import { describe, expect, it } from 'vitest';
import {
  isFolderWithoutSource,
  isSkippedFolder,
  isTestFile,
  isTestFileName,
} from '../src/build-code-map/read-call-graph/languages/typescript/excluded-code.ts';
import {
  findTestType,
  hasTests,
  type TestTraits,
} from '../src/build-code-map/read-call-graph/languages/typescript/find-test-type.ts';

function traits({ modules = [] as string[], callers = [] as string[], methods = [] as string[] }): TestTraits {
  return { moduleNames: new Set(modules), callerNames: new Set(callers), methodNames: new Set(methods) };
}

describe('findTestType', () => {
  it.each([
    ['a test that loads only the code of the repo', traits({ modules: ['vitest', '../src/login.ts'] }), 'unit'],
    ['a test that uses the files on disk', traits({ modules: ['node:fs/promises'] }), 'integration'],
    ['a test that starts a process', traits({ modules: ['child_process'] }), 'integration'],
    ['a test that starts a server', traits({ methods: ['listen'] }), 'integration'],
    ['a test that uses the network', traits({ callers: ['fetch'] }), 'integration'],
    ['a test with `supertest`', traits({ modules: ['supertest'] }), 'integration'],
    ['a test of Playwright', traits({ modules: ['@playwright/test', 'node:fs'] }), 'e2e'],
    ['a test of Puppeteer', traits({ modules: ['puppeteer'] }), 'e2e'],
    ['a test of Cypress without a load of a module', traits({ callers: ['describe', 'cy'] }), 'e2e'],
    ['a file of the repo with the name of a module', traits({ modules: ['./fs', '../http.ts'] }), 'unit'],
  ])('finds the type of %s in its code', (_name, testTraits, type) => {
    expect(findTestType('tests/login.test.ts', testTraits)).toBe(type);
  });

  it.each([
    ['tests/unit/login.test.ts', 'unit'],
    ['tests/integration/login.test.ts', 'integration'],
    ['tests/e2e/unit/login.test.ts', 'unit'],
    ['tests/unit/login.e2e.test.ts', 'e2e'],
    ['cypress/e2e/login.cy.ts', 'e2e'],
    ['cypress/integration/login.spec.js', 'e2e'],
    ['cypress/support/login.unit.spec.js', 'unit'],
    ['src/login.integration.spec.ts', 'integration'],
  ])('the name of the folder or of the file wins over the code: %s', (file, type) => {
    expect(findTestType(file, traits({ modules: ['node:fs', 'playwright'] }))).toBe(type);
  });
});

describe('the test files', () => {
  it('finds the test code by the folder or by the name of the file', () => {
    const testFiles = [
      'tests/login.ts',
      'test/package.json',
      'src/__tests__/login.ts',
      'e2e/open.ts',
      'src/login.test.ts',
      'src/login.spec.mjs',
      'src/Login.test.tsx',
      'cypress/login.cy.js',
    ];
    expect(testFiles.filter(isTestFile)).toEqual(testFiles);
    const otherFiles = ['src/test.ts', 'src/latest/login.ts', 'src/contest.ts', 'tsconfig.test.json', 'src/spec.js'];
    expect(otherFiles.filter(isTestFile)).toEqual([]);
    expect(isTestFileName('tests/support/git.ts')).toBe(false);
  });

  it('goes into the folders of the tests only for the list of the tests', () => {
    expect(['tests', '__tests__', 'node_modules', '.cache', 'src'].filter(isSkippedFolder)).toEqual([
      'tests',
      '__tests__',
      'node_modules',
      '.cache',
    ]);
    expect(['tests', '__tests__', 'node_modules', '.cache', 'src'].filter(isFolderWithoutSource)).toEqual([
      'node_modules',
      '.cache',
    ]);
  });

  it('finds the code that makes tests: a helper has none', () => {
    expect(hasTests(traits({ callers: ['expect', 'it'] }))).toBe(true);
    expect(hasTests(traits({ callers: ['expect', 'start'] }))).toBe(false);
  });
});
