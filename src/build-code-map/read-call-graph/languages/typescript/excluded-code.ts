// The list of exclusions: the code of the repo that is not on the map (S41). To exclude more code, add
// its folder or its file name here. Each path is from the repo root. The list of the tests (S42a) reads
// the code that the list of exclusions takes as tests.

/** The folders without the source code of the repo: the dependencies and the built files. */
const SKIPPED_FOLDER_NAMES = new Set(['node_modules', 'dist', 'build']);

/** The folders of the tests. */
const TEST_FOLDER_NAMES = new Set(['tests', 'test', '__tests__', 'e2e']);

/** A test file next to the code: `login.test.ts`, `login.spec.jsx`, `login.cy.ts`. */
const TEST_FILE_NAME = /\.(?:test|spec|e2e|cy)\.[cm]?[jt]sx?$/;

/** True for a folder without the source code of the repo, and for a folder that starts with a dot. */
export function isFolderWithoutSource(name: string): boolean {
  return name.startsWith('.') || SKIPPED_FOLDER_NAMES.has(name);
}

/** True for a folder that the search for the code of the product does not go into. */
export function isSkippedFolder(name: string): boolean {
  return isFolderWithoutSource(name) || TEST_FOLDER_NAMES.has(name);
}

/** True for a file of the tests: a file in a folder of the tests, or a file with the name of a test. */
export function isTestFile(path: string): boolean {
  const folderNames = path.split('/').slice(0, -1);
  return isTestFileName(path) || folderNames.some((name) => TEST_FOLDER_NAMES.has(name));
}

/** True for the name of a test file. A file of the test code without such a name can be a helper. */
export function isTestFileName(path: string): boolean {
  return TEST_FILE_NAME.test(path);
}
