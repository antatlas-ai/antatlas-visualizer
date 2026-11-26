import { existsSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { toRepoPath } from '../repo-path.ts';

export const TYPESCRIPT_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts'] as const;

const FALLBACK_ENTRIES = ['index.ts', 'src/index.ts', 'main.ts', 'src/main.ts'];

// Finds the entry file of a TypeScript repo. The order:
// 1. `bin` in `package.json` (a string, or the first value of an object);
// 2. `main` in `package.json`;
// 3. `index.ts`, `src/index.ts`, `main.ts`, `src/main.ts`.
// A candidate counts only when it is a TypeScript file that exists. Thus a `bin` that points to
// built JavaScript (for example, `dist/cli.js`) does not count.
export function findTypeScriptEntry(repoPath: string): string | undefined {
  return [...packageEntries(repoPath), ...FALLBACK_ENTRIES].find((candidate) => isTypeScriptFile(repoPath, candidate));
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

function isTypeScriptFile(repoPath: string, candidate: string): boolean {
  // An entry outside the repo does not count.
  if (isAbsolute(candidate) || candidate === '..' || candidate.startsWith('../')) return false;
  if (!TYPESCRIPT_EXTENSIONS.some((extension) => candidate.endsWith(extension))) return false;
  if (candidate.endsWith('.d.ts')) return false;
  return statSync(join(repoPath, candidate), { throwIfNoEntry: false })?.isFile() ?? false;
}
