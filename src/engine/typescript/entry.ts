import { existsSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { toRepoPath } from '../repo-path.ts';

// The TypeScript checker reads TypeScript and JavaScript. Each one is a separate language in the
// list, so that a repo shows its true language.
export const TYPESCRIPT_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts'] as const;
export const JAVASCRIPT_EXTENSIONS = ['.js', '.jsx', '.mjs', '.cjs'] as const;

/** The files that the adapter reads as code: a declaration file (`.d.ts`) is not code. */
export function isCodeFile(path: string): boolean {
  if (path.endsWith('.d.ts')) return false;
  return [...TYPESCRIPT_EXTENSIONS, ...JAVASCRIPT_EXTENSIONS].some((extension) => path.endsWith(extension));
}

export const findTypeScriptEntry = entryFinder(TYPESCRIPT_EXTENSIONS);
export const findJavaScriptEntry = entryFinder(JAVASCRIPT_EXTENSIONS);

// Finds the entry file of a repo. The order:
// 1. `bin` in `package.json` (a string, or the first value of an object);
// 2. `main` in `package.json`;
// 3. `index`, `src/index`, `main`, `src/main` with the first extension of the language.
// A candidate counts only when the file exists and has an extension of the language. Thus, for
// TypeScript, a `bin` that points to built JavaScript (for example, `dist/cli.js`) does not count.
function entryFinder(extensions: readonly string[]): (repoPath: string) => string | undefined {
  const fallbacks = ['index', 'src/index', 'main', 'src/main'].map((name) => `${name}${extensions[0]}`);
  return (repoPath) =>
    [...packageEntries(repoPath), ...fallbacks].find((candidate) => isEntryFile(repoPath, candidate, extensions));
}

function packageEntries(repoPath: string): string[] {
  const file = join(repoPath, 'package.json');
  if (!existsSync(file)) return [];
  let manifest: unknown;
  try {
    manifest = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return [];
  }
  if (typeof manifest !== 'object' || manifest === null) return [];
  const { bin, main } = manifest as { bin?: unknown; main?: unknown };
  const binEntry = typeof bin === 'string' ? bin : typeof bin === 'object' && bin ? Object.values(bin)[0] : undefined;
  return [binEntry, main].filter((value): value is string => typeof value === 'string').map(toRepoPath);
}

function isEntryFile(repoPath: string, candidate: string, extensions: readonly string[]): boolean {
  // An entry outside the repo does not count.
  if (isAbsolute(candidate) || candidate === '..' || candidate.startsWith('../')) return false;
  if (!isCodeFile(candidate) || !extensions.some((extension) => candidate.endsWith(extension))) return false;
  return statSync(join(repoPath, candidate), { throwIfNoEntry: false })?.isFile() ?? false;
}
