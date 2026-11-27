import { readdirSync, readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { join, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The modules of `src/` and the direction of their imports (docs/PLAN.md → S11 → Details).
// A rule that only a document tells breaks with no sign: this test makes it a check.

const ROOT = fileURLToPath(new URL('..', import.meta.url));

interface ModuleRule {
  /** The other modules (a folder name) and the files (a path from the repo root) that the module can import. */
  imports: readonly string[];
  /** True for an external package that the module can import. Without it, the module can import each package. */
  isPackageAllowed?: (name: string) => boolean;
}

const RULES: Readonly<Record<string, ModuleRule>> = {
  shared: { imports: [], isPackageAllowed: (name) => name === 'zod' },
  // The page uses the rules of the map too: no `node:` modules and no packages.
  map: { imports: ['shared'], isPackageAllowed: () => false },
  repo: { imports: ['shared'] },
  engine: { imports: ['shared', 'map', 'repo'] },
  // An adapter of a language: `src/engine/languages/<language>/`.
  adapter: { imports: ['src/engine/language.ts', 'repo'] },
  namer: { imports: ['src/engine/index.ts', 'map', 'repo', 'shared'] },
  server: { imports: ['src/engine/index.ts', 'map', 'repo', 'shared'] },
  // A module of Node (`node:fs` or `fs`) does not work in the browser.
  web: { imports: ['shared', 'map'], isPackageAllowed: (name) => !isBuiltin(name) },
};

/** The list of the languages: the only file of the engine that imports an adapter. */
const LANGUAGE_LIST = 'src/engine/languages/index.ts';

interface Module {
  /** The key of the rule in `RULES`. */
  rule: string;
  /** The files with the same id are one module: they can import each other. */
  id: string;
}

/** The module of a file (a path from the repo root); `undefined` when the file is not in a folder of `src/`. */
function findModule(file: string): Module | undefined {
  const parts = file.split('/');
  const name = parts[1];
  if (parts[0] !== 'src' || name === undefined || parts.length < 3) return undefined;
  if (name === 'engine' && parts[2] === 'languages' && parts.length > 4) {
    return { rule: 'adapter', id: `adapter:${parts[3]}` };
  }
  return { rule: name, id: name };
}

/** Why the import is not permitted; `undefined` when the rules permit it. */
function findBrokenRule(from: string, specifier: string): string | undefined {
  const source = findModule(from);
  if (!source) return 'the file is not in a folder of src/';
  const rule = RULES[source.rule];
  if (!rule) return `src/${source.id}/ has no rule in tests/architecture.test.ts`;
  if (!specifier.startsWith('.')) {
    if (!rule.isPackageAllowed || rule.isPackageAllowed(specifier)) return undefined;
    return `${source.rule} cannot import the package ${specifier}`;
  }
  const target = posix.normalize(posix.join(posix.dirname(from), specifier));
  const module = findModule(target);
  if (!module) return `${target} is not in a folder of src/`;
  if (module.id === source.id) return undefined;
  if (from === LANGUAGE_LIST && module.rule === 'adapter') return undefined;
  if (rule.imports.includes(module.rule) || rule.imports.includes(target)) return undefined;
  return `${source.rule} can import only ${[...rule.imports, 'its own files'].join(', ')}`;
}

// An import or an export with `from` starts a line (Biome formats the code). A comment line does not.
const STATIC_IMPORT = /^(?:import|export)\s(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]/gm;
const DYNAMIC_IMPORT = /\bimport\(\s*['"]([^'"]+)['"]/g;
const COMMENT_LINE = /^\s*(?:\/\/|\/\*|\*)/;

function readImportSpecifiers(text: string): string[] {
  const specifiers = [...text.matchAll(STATIC_IMPORT)].map((match) => match[1] as string);
  for (const line of text.split('\n')) {
    if (COMMENT_LINE.test(line)) continue;
    for (const match of line.matchAll(DYNAMIC_IMPORT)) specifiers.push(match[1] as string);
  }
  return specifiers;
}

const FILES = readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })
  .filter((path) => /\.tsx?$/.test(path))
  .map((path) => `src/${path.split(sep).join('/')}`);

const IMPORTS = FILES.flatMap((file) =>
  readImportSpecifiers(readFileSync(join(ROOT, file), 'utf8')).map((specifier) => ({ file, specifier })),
);

describe('the module boundaries of src/', () => {
  it('reads the imports of all of the files', () => {
    expect(FILES.length).toBeGreaterThan(20);
    expect(IMPORTS.length).toBeGreaterThan(50);
  });

  it('keeps each import inside the rules of its module', () => {
    const broken = IMPORTS.flatMap(({ file, specifier }) => {
      const reason = findBrokenRule(file, specifier);
      return reason === undefined ? [] : [`${file} → ${specifier}: ${reason}`];
    });
    expect(broken).toEqual([]);
  });

  it.each([
    ['src/namer/main.ts', '../engine/add-features.ts'],
    ['src/server/main.ts', '../engine/build-map.ts'],
    ['src/web/App.tsx', '../repo/repo-path.ts'],
    ['src/web/App.tsx', 'node:path'],
    ['src/web/App.tsx', 'fs'],
    ['src/engine/build-map.ts', './languages/typescript/call-graph.ts'],
    ['src/engine/languages/typescript/call-graph.ts', '../../call-tree.ts'],
    ['src/map/feature-branch.ts', 'node:fs'],
    ['src/map/feature-branch.ts', '../engine/index.ts'],
    ['src/shared/map.ts', 'react'],
    ['src/repo/repo-path.ts', '../engine/index.ts'],
    ['src/tools/report.ts', '../shared/map.ts'],
  ])('refuses %s → %s', (from, specifier) => {
    expect(findBrokenRule(from, specifier)).toBeDefined();
  });

  it.each([
    ['src/namer/main.ts', '../engine/index.ts'],
    ['src/engine/languages/index.ts', './typescript/call-graph.ts'],
    ['src/engine/languages/typescript/call-graph.ts', '../../language.ts'],
    ['src/engine/languages/typescript/call-graph.ts', './entry-file.ts'],
    ['src/web/App.tsx', '../map/feature-branch.ts'],
    ['src/shared/map.ts', 'zod'],
  ])('permits %s → %s', (from, specifier) => {
    expect(findBrokenRule(from, specifier)).toBeUndefined();
  });
});
