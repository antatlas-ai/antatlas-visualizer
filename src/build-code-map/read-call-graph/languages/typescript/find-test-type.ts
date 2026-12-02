import type { TestType } from '../../language.ts';

/** What the code of a test file, and of the test code that it loads, tells about the test. */
export interface TestTraits {
  /** The modules that the code loads, for example `node:fs` and `../src/login.ts`. */
  moduleNames: ReadonlySet<string>;
  /** The names at the start of the calls: `fetch` for `fetch(url)`, `it` for `it.skip('…')`. */
  callerNames: ReadonlySet<string>;
  /** The names of the methods that the code calls: `listen` for `server.listen(0)`. */
  methodNames: ReadonlySet<string>;
}

/** The type that the name of a folder or a part of a file name tells. `cy` is Cypress. */
const TYPE_OF_NAME: ReadonlyMap<string, TestType> = new Map([
  ['unit', 'unit'],
  ['integration', 'integration'],
  ['e2e', 'e2e'],
  ['cy', 'e2e'],
]);

/** The packages that drive a browser. */
const BROWSER_PACKAGES = new Set([
  '@playwright/test',
  'playwright',
  'playwright-core',
  'puppeteer',
  'puppeteer-core',
  'cypress',
]);

/** The modules that start a process or a server, use the network or the files on disk. `node:` is optional. */
const OUTSIDE_MODULES = new Set(['child_process', 'fs', 'net', 'tls', 'dgram', 'http', 'https', 'http2', 'supertest']);

/** The functions of a test runner that make a test. */
const TEST_FUNCTION_NAMES = new Set(['describe', 'it', 'test', 'suite']);

/** True when the code makes tests: a file in a folder of the tests without it is a helper. */
export function hasTests({ callerNames }: Pick<TestTraits, 'callerNames'>): boolean {
  return [...callerNames].some((name) => TEST_FUNCTION_NAMES.has(name));
}

/** The type of a test file: the name of its folder or of the file wins, then the code tells it. */
export function findTestType(file: string, traits: TestTraits): TestType {
  return findTypeOfPath(file) ?? findTypeOfCode(traits);
}

/**
 * The type that a part of the path tells: the file name first, then a folder `cypress` (its old folder of the
 * tests is `cypress/integration`), then the nearest folder.
 */
function findTypeOfPath(file: string): TestType | undefined {
  const folderNames = file.split('/');
  const nameParts = folderNames.pop()?.split('.') ?? [];
  const findType = (names: readonly string[]): TestType | undefined =>
    names.toReversed().flatMap((name) => TYPE_OF_NAME.get(name) ?? [])[0];
  return findType(nameParts) ?? (folderNames.includes('cypress') ? 'e2e' : findType(folderNames));
}

function findTypeOfCode({ moduleNames, callerNames, methodNames }: TestTraits): TestType {
  const packageNames = [...moduleNames].map(findPackageName);
  // `cy` is a global name of Cypress: its tests load no module.
  if (packageNames.some((name) => BROWSER_PACKAGES.has(name)) || callerNames.has('cy')) return 'e2e';
  const isOutside =
    packageNames.some((name) => OUTSIDE_MODULES.has(name)) || callerNames.has('fetch') || methodNames.has('listen');
  return isOutside ? 'integration' : 'unit';
}

/** `fs` for `node:fs/promises`, `@playwright/test` for itself. A path of the repo stays as it is. */
function findPackageName(moduleName: string): string {
  const name = moduleName.replace(/^node:/, '');
  if (name.startsWith('.')) return name;
  return name.split('/', name.startsWith('@') ? 2 : 1).join('/');
}
