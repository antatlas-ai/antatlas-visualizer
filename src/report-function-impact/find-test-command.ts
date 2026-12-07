import type { FunctionImpact } from './find-function-impact.ts';

// The command that runs only the test files of a report (S65): an agent copies it and does not run the full tests.
// The entry point reads the package file of the repo; this module has its own plain type of it and no `zod`.

/** The parts of the package file of the repo that tell its test runner. */
export interface TestRunnerPackage {
  scripts?: { test?: string };
  dependencies?: Readonly<Record<string, unknown>>;
  devDependencies?: Readonly<Record<string, unknown>>;
}

type TestRunner = 'vitest' | 'jest' | 'node';

/** The largest number of the test files in one command: a longer command is not a short run. */
const MAX_TEST_FILES = 20;

/** The start of the command of each runner. The test files come after it. */
const RUNNER_COMMANDS: Readonly<Record<TestRunner, string>> = {
  vitest: 'npx vitest run',
  jest: 'npx jest',
  node: 'node --test',
};

/** A path with only these characters goes into the command without quotes. */
const PLAIN_PATH = /^[A-Za-z0-9._/@-]+$/;

/**
 * The command that runs the test files with the test runner of the repo, or `undefined`: no package file, another
 * runner, no test file, more than 20 test files, or a file with a control character (the command must stay on one
 * line). The runner comes from `scripts.test` first, then from the names of `dependencies` and `devDependencies`. A
 * file with another character than a letter, a digit, `.`, `/`, `_`, `-` or `@` goes in single quotes: an agent can
 * copy the command into a shell.
 */
export function findTestCommand(
  packageFile: TestRunnerPackage | undefined,
  testFiles: readonly string[],
): string | undefined {
  if (packageFile === undefined || testFiles.length === 0 || testFiles.length > MAX_TEST_FILES) return undefined;
  if (testFiles.some(hasControlCharacter)) return undefined;
  const runner = findScriptRunner(packageFile.scripts?.test) ?? findDependencyRunner(packageFile);
  if (runner === undefined) return undefined;
  return [RUNNER_COMMANDS[runner], ...testFiles.map(quoteShellWord)].join(' ');
}

/**
 * The test files of the impacts, each file one time, in the order of the report: for each function its own test files
 * (`tests`), then the test files of its callers (`callerTests`, S64).
 */
export function listImpactTestFiles(impacts: readonly FunctionImpact[]): string[] {
  const files = impacts.flatMap(({ tests, callerTests }) => [...tests, ...callerTests].map(({ file }) => file));
  return [...new Set(files)];
}

/** The runner that the script `test` starts, or `undefined`. A word such as `vitest-like` is not a runner. */
function findScriptRunner(testScript: string | undefined): TestRunner | undefined {
  if (testScript === undefined) return undefined;
  if (/(^|[^\w-])vitest([^\w-]|$)/.test(testScript)) return 'vitest';
  if (/(^|[^\w-])jest([^\w-]|$)/.test(testScript)) return 'jest';
  if (/(^|[^\w-])node\s[^;&|]*--test([^\w-]|$)/.test(testScript)) return 'node';
  return undefined;
}

/** The runner in the names of the dependencies, or `undefined`. */
function findDependencyRunner({ dependencies = {}, devDependencies = {} }: TestRunnerPackage): TestRunner | undefined {
  const names = new Set([...Object.keys(dependencies), ...Object.keys(devDependencies)]);
  if (names.has('vitest')) return 'vitest';
  if (names.has('jest')) return 'jest';
  return undefined;
}

/** The path as one word of a shell: as it is, or in single quotes. */
function quoteShellWord(path: string): string {
  return PLAIN_PATH.test(path) ? path : `'${path.replaceAll("'", `'\\''`)}'`;
}

/**
 * True when the text has a control character, a control of the text direction, or a line or paragraph separator: the
 * same characters as `toOneLineValue` of `code-map-contract`.
 */
function hasControlCharacter(text: string): boolean {
  return /[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(text);
}
