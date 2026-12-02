// The list of exclusions: the code of the repo that is not on the map (S41). To exclude more code, add
// its folder or its file name here. Each path is from the repo root.

/** The folders without the source code of the repo: the dependencies and the built files. */
const SKIPPED_FOLDER_NAMES = new Set(['node_modules', 'dist', 'build']);

/** The folders of the tests. */
const TEST_FOLDER_NAMES = new Set(['tests', 'test', '__tests__']);

/** A test file next to the code: `login.test.ts`, `login.spec.jsx`. */
const TEST_FILE_NAME = /\.(?:test|spec)\.[cm]?[jt]sx?$/;

/**
 * True for a folder that the search for the code does not go into: a folder without the source code
 * of the repo, a folder of the tests, and a folder that starts with a dot.
 */
export function isSkippedFolder(name: string): boolean {
  return name.startsWith('.') || SKIPPED_FOLDER_NAMES.has(name) || TEST_FOLDER_NAMES.has(name);
}

/** True for a file of the tests: a file in a folder of the tests, or a file with the name of a test. */
export function isTestFile(path: string): boolean {
  const folderNames = path.split('/').slice(0, -1);
  return TEST_FILE_NAME.test(path) || folderNames.some((name) => TEST_FOLDER_NAMES.has(name));
}
