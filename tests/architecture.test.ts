import { readdirSync, readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { join, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The modules of `src/` and the direction of their imports (docs/PLAN.md → S11 and S14 → Details).
// A rule that only a document tells breaks with no sign: this test makes it a check.

const ROOT = fileURLToPath(new URL('..', import.meta.url));

interface ModuleRule {
  /** The other modules (a folder name) and the files (a path from the repo root) that the module can import. */
  imports: readonly string[];
  /** True for an external package that the module can import. Without it, the module can import each package. */
  isPackageAllowed?: (name: string) => boolean;
}

// One folder for each large abstraction, in the order of the steps of the map (S14).
const RULES: Readonly<Record<string, ModuleRule>> = {
  // The contract of the map: the server, the page and the AI agent read it.
  map: { imports: [], isPackageAllowed: (name) => name === 'zod' },
  // The only code that reads and writes the files of the analysed repo.
  repo: { imports: [], isPackageAllowed: (name) => isBuiltin(name) },
  // ① The call graph: the repo and its language give the functions and their calls.
  'call-graph': { imports: ['map', 'repo'] },
  // An adapter of a language: `src/call-graph/languages/<language>/`.
  adapter: { imports: ['src/call-graph/language.ts', 'repo'] },
  // ② The walk from the entry knows only the contract of a language.
  'call-tree': { imports: ['map', 'src/call-graph/language.ts'], isPackageAllowed: () => false },
  // ③ The features over the tree. The page uses them too: no `node:` modules and no packages.
  features: {
    imports: ['map', 'src/knowledge/feature-file-schema.ts', 'src/knowledge/named-feature-node.ts'],
    isPackageAllowed: () => false,
  },
  // ④ The knowledge about the code: the feature file. It reads and writes through `repo` only.
  knowledge: { imports: ['map', 'repo'], isPackageAllowed: (name) => name === 'zod' },
  // The steps ① → ② → ③ → the contract. The caller reads the feature file and gives its entries.
  engine: { imports: ['call-graph', 'call-tree', 'features', 'map', 'src/knowledge/feature-file-schema.ts'] },
  namer: { imports: ['src/engine/index.ts', 'features', 'knowledge', 'map', 'repo'] },
  server: { imports: ['src/engine/index.ts', 'features', 'knowledge', 'map', 'repo'] },
  // A module of Node (`node:fs` or `fs`) does not work in the browser.
  web: { imports: ['map', 'features'], isPackageAllowed: (name) => !isBuiltin(name) },
};

/** The list of the languages: the only file of the call graph that imports an adapter. */
const LANGUAGE_LIST = 'src/call-graph/languages/index.ts';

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
  if (name === 'call-graph' && parts[2] === 'languages' && parts.length > 4) {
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
    ['src/namer/main.ts', '../engine/build-map.ts'],
    ['src/server/main.ts', '../call-tree/walk-call-tree.ts'],
    ['src/web/App.tsx', '../repo/repo-path.ts'],
    ['src/web/App.tsx', '../knowledge/feature-file.ts'],
    ['src/web/App.tsx', 'node:path'],
    ['src/web/App.tsx', 'fs'],
    ['src/engine/build-map.ts', '../call-graph/languages/typescript/call-graph.ts'],
    ['src/engine/build-map.ts', '../knowledge/feature-file.ts'],
    ['src/call-graph/languages/typescript/call-graph.ts', '../../../call-tree/walk-call-tree.ts'],
    ['src/call-graph/languages/typescript/call-graph.ts', '../../find-target.ts'],
    ['src/call-tree/walk-call-tree.ts', '../call-graph/find-target.ts'],
    ['src/call-tree/walk-call-tree.ts', 'typescript'],
    ['src/features/feature-branch.ts', 'node:fs'],
    ['src/features/feature-branch.ts', '../engine/index.ts'],
    ['src/features/find-features.ts', '../knowledge/feature-file.ts'],
    ['src/knowledge/feature-file.ts', 'node:fs'],
    ['src/map/code-map.ts', 'react'],
    ['src/map/code-map.ts', '../features/feature-branch.ts'],
    ['src/repo/repo-path.ts', '../engine/index.ts'],
    ['src/tools/report.ts', '../map/code-map.ts'],
  ])('refuses %s → %s', (from, specifier) => {
    expect(findBrokenRule(from, specifier)).toBeDefined();
  });

  it.each([
    ['src/namer/main.ts', '../engine/index.ts'],
    ['src/call-graph/languages/index.ts', './typescript/call-graph.ts'],
    ['src/call-graph/languages/typescript/call-graph.ts', '../../language.ts'],
    ['src/call-graph/languages/typescript/call-graph.ts', './entry-file.ts'],
    ['src/call-tree/walk-call-tree.ts', '../call-graph/language.ts'],
    ['src/features/find-features.ts', '../knowledge/named-feature-node.ts'],
    ['src/knowledge/feature-file.ts', '../repo/repo-path.ts'],
    ['src/web/App.tsx', '../features/feature-branch.ts'],
    ['src/map/code-map.ts', 'zod'],
  ])('permits %s → %s', (from, specifier) => {
    expect(findBrokenRule(from, specifier)).toBeUndefined();
  });
});
