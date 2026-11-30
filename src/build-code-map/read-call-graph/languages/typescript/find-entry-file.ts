import { isFileInRepo, readRepoFile, toRepoPath } from '../../../../analysed-repo/repo-files.ts';

// The TypeScript checker reads TypeScript and JavaScript. Each one is a separate language in the
// list, so that a repo shows its true language.
export const TYPESCRIPT_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts'] as const;
export const JAVASCRIPT_EXTENSIONS = ['.js', '.jsx', '.mjs', '.cjs'] as const;

const DECLARATION_FILE = /\.d\.[cm]?ts$/;

/** The files that the adapter reads as code. A declaration file (`.d.ts`, `.d.mts`, `.d.cts`) is not code. */
export function isCodeFile(path: string): boolean {
  return isTypeScriptFile(path) || isJavaScriptFile(path);
}

/** The configuration that the checker reads, and `package.json`: the entry file and the imports of the packages come from it. */
const PROJECT_CONFIGURATION_FILE = /(?:^|\/)(?:(?:tsconfig|jsconfig)[^/]*\.json|package\.json)$/;

/** A file that can change the map: TypeScript or JavaScript (also a declaration file), or the configuration of the project. */
export function isProjectFile(path: string): boolean {
  return isCodeFile(path) || DECLARATION_FILE.test(path) || PROJECT_CONFIGURATION_FILE.test(path);
}

export function isTypeScriptFile(path: string): boolean {
  return !DECLARATION_FILE.test(path) && TYPESCRIPT_EXTENSIONS.some((extension) => path.endsWith(extension));
}

export function isJavaScriptFile(path: string): boolean {
  return JAVASCRIPT_EXTENSIONS.some((extension) => path.endsWith(extension));
}

export const findTypeScriptEntryFile = createEntryFinder(TYPESCRIPT_EXTENSIONS, isTypeScriptFile);
export const findJavaScriptEntryFile = createEntryFinder(JAVASCRIPT_EXTENSIONS, isJavaScriptFile);

// Finds the entry file of a repo. The order:
// 1. `bin` in `package.json` (a string, or the first value of an object);
// 2. `main` in `package.json`;
// 3. `index`, `src/index`, `main`, `src/main`, each with each extension of the language
//    (for example `src/main.tsx` in a Vite app).
// A candidate counts only when it is a source file of the language and really inside the repo.
// Thus, for TypeScript, a `bin` that points to built JavaScript (for example, `dist/cli.js`) does
// not count.
function createEntryFinder(
  extensions: readonly string[],
  isSourceFile: (file: string) => boolean,
): (repoPath: string) => string | undefined {
  const conventionalEntryFiles = ['index', 'src/index', 'main', 'src/main'].flatMap((name) =>
    extensions.map((extension) => `${name}${extension}`),
  );
  return (repoPath) =>
    [...readPackageEntryFiles(repoPath), ...conventionalEntryFiles].find(
      (candidate) => isSourceFile(candidate) && isFileInRepo(repoPath, candidate),
    );
}

function readPackageEntryFiles(repoPath: string): string[] {
  const text = readRepoFile(repoPath, 'package.json');
  if (text === undefined) return [];
  let manifest: unknown;
  try {
    manifest = JSON.parse(text);
  } catch {
    return [];
  }
  if (typeof manifest !== 'object' || manifest === null) return [];
  const { bin, main } = manifest as { bin?: unknown; main?: unknown };
  const binEntryFile =
    typeof bin === 'string' ? bin : typeof bin === 'object' && bin ? Object.values(bin)[0] : undefined;
  return [binEntryFile, main].filter((value): value is string => typeof value === 'string').map(toRepoPath);
}
