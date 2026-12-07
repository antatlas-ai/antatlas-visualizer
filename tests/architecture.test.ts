import { readdirSync, readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { join, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The modules of `src/` and the direction of their imports (docs/PLAN.md → S11, S14 and S16 →
// Details). A rule that only a document tells breaks with no sign: this test makes it a check.

const ROOT = fileURLToPath(new URL('..', import.meta.url));

interface ModuleRule {
  /** The other modules (a rule name) and the files (a path from the repo root) that the module can import. */
  imports: readonly string[];
  /** True for an external package that the module can import. Without it, the module can import each package. */
  isPackageAllowed?: (name: string) => boolean;
}

/** The only entrance of the feature that builds the map: the other features import only this file. */
const BUILD_CODE_MAP_ENTRANCE = 'src/build-code-map/index.ts';
/** The contract of a language: the walk and the adapters know only this file of the call graph. */
const LANGUAGE_CONTRACT = 'src/build-code-map/read-call-graph/language.ts';
const FEATURE_FILE_SCHEMA = 'src/analysed-repo/feature-file-schema.ts';
const NAMED_FEATURE_NODE = 'src/analysed-repo/find-named-feature-node.ts';
/** The adapter on the hook of Claude Code: the only file of `report-function-impact` that imports `zod` (S60a). */
const CLAUDE_CODE_EDIT_HOOK = 'src/report-function-impact/claude-code-edit-hook.ts';
/** The adapter on the hook of Claude Code after a search (S63a): it imports `zod` and `agent-tool-calls`. */
const CLAUDE_CODE_SEARCH_HOOK = 'src/report-function-impact/claude-code-search-hook.ts';
/** The adapter on the hook `SessionStart` of Claude Code (S67a): the only file of `make-repo-card` that imports `zod`. */
const CLAUDE_CODE_SESSION_HOOK = 'src/make-repo-card/claude-code-session-hook.ts';
/** The only entrance of the feature that makes the card of a feature: the card of a task imports only this file. */
const MAKE_FEATURE_CARD_ENTRANCE = 'src/make-feature-card/index.ts';

// One folder for each feature of the product, and the shared folders (S16, S61a). The steps of a feature
// are modules of their own: their rules keep the map independent of the language.
const RULES: Readonly<Record<string, ModuleRule>> = {
  // Shared: the shape of the map and the rules to read it. The page reads it too: only `zod`.
  'code-map-contract': { imports: [], isPackageAllowed: (name) => name === 'zod' },
  // Shared: the only code that reads and writes the files of the analysed repo.
  'repo-files': { imports: [], isPackageAllowed: (name) => isBuiltin(name) },
  // Shared: the feature file of the analysed repo. It reads and writes through `repo-files` only.
  'analysed-repo': { imports: ['code-map-contract', 'repo-files'], isPackageAllowed: (name) => name === 'zod' },
  // Shared: the searches and the reads in the tool calls of the agents (S61a). Only the modules of Node.
  'agent-tool-calls': { imports: ['code-map-contract'], isPackageAllowed: (name) => isBuiltin(name) },
  // ◆ Build the code map. The call graph: the repo and its language give the functions and their calls.
  'read-call-graph': { imports: ['code-map-contract', 'repo-files'] },
  // An adapter of a language: `src/build-code-map/read-call-graph/languages/<language>/`.
  adapter: { imports: [LANGUAGE_CONTRACT, 'repo-files'] },
  // The walk from the entry knows only the contract of a language.
  'walk-call-tree': { imports: ['code-map-contract', LANGUAGE_CONTRACT], isPackageAllowed: () => false },
  // The search for the tested functions knows only the contract of a language too.
  'find-tests': { imports: ['code-map-contract', LANGUAGE_CONTRACT], isPackageAllowed: () => false },
  // The search for the features uses only the tree and the entries of the feature file.
  'find-features': {
    imports: ['code-map-contract', FEATURE_FILE_SCHEMA, NAMED_FEATURE_NODE],
    isPackageAllowed: () => false,
  },
  // The steps → the contract. The caller reads the feature file and gives its entries.
  'build-code-map': {
    imports: [
      'read-call-graph',
      'walk-call-tree',
      'find-tests',
      'find-features',
      'code-map-contract',
      FEATURE_FILE_SCHEMA,
    ],
  },
  // Shared: the interface of a language model and its adapter on `claude -p` (S68b). The namer and the card of a task
  // use it. Only the modules of Node and `zod`.
  'language-model': { imports: [], isPackageAllowed: (name) => isBuiltin(name) || name === 'zod' },
  // ◆ Name and describe the features. ◆ Show the code map. They do not know each other.
  'name-and-describe-features': {
    imports: [BUILD_CODE_MAP_ENTRANCE, 'code-map-contract', 'analysed-repo', 'repo-files', 'language-model'],
  },
  'show-code-map': { imports: [BUILD_CODE_MAP_ENTRANCE, 'code-map-contract', 'analysed-repo', 'repo-files'] },
  // ◆ Update the code map: build it and store it at the last commit of the target branch (S19). The
  // server does not know it either: the entry point gives its functions to the server.
  'update-code-map': { imports: [BUILD_CODE_MAP_ENTRANCE, 'code-map-contract', 'analysed-repo', 'repo-files'] },
  // ◆ Review the changes of the features: remove the mark of a reviewed feature from the stored map
  // (S21). It does not build the map. The entry point gives its function to the server.
  'review-feature-changes': { imports: ['code-map-contract', 'analysed-repo'] },
  // ◆ Watch the changes of the code, live (S23). Only the modules of Node: the entry point gives it
  // the project files and the stored map, and gives the observer to the server.
  'watch-code-changes': { imports: [], isPackageAllowed: (name) => isBuiltin(name) },
  // ◆ Watch the searches of the agents, live (S31): it reads the session logs of the agents, and the
  // paths of the repo through `repo-files`. The entry point gives the observer to the server.
  'watch-agent-searches': {
    imports: ['agent-tool-calls', 'code-map-contract', 'repo-files'],
    isPackageAllowed: (name) => isBuiltin(name) || name === 'zod',
  },
  // ◆ Report the impact of a function (S57a): its callers, their features and its tests. It reads only the map.
  'report-function-impact': {
    imports: ['code-map-contract', CLAUDE_CODE_EDIT_HOOK, CLAUDE_CODE_SEARCH_HOOK],
    isPackageAllowed: () => false,
  },
  // The adapter on the input of the hook of Claude Code (S60a): a `zod` schema checks it. No module of Node.
  'claude-code-edit-hook': { imports: ['report-function-impact'], isPackageAllowed: (name) => name === 'zod' },
  // The adapter on the input of the hook after a search (S63a): `findSearchCommands` reads the command. No module of
  // Node in the adapter itself.
  'claude-code-search-hook': { imports: ['agent-tool-calls'], isPackageAllowed: (name) => name === 'zod' },
  // ◆ Measure the work of a coding agent in a repo (S61b): it reads the session logs of the agent. No other feature
  // imports it: the entry point gives it the log folder.
  'measure-agent-work': {
    imports: ['agent-tool-calls'],
    isPackageAllowed: (name) => isBuiltin(name) || name === 'zod',
  },
  // ◆ Make the card of a feature (S62a): what a coding agent must know about one feature. It reads only the map.
  'make-feature-card': { imports: ['code-map-contract'], isPackageAllowed: () => false },
  // ◆ Make the card of a task (S68b): it selects the features of the text of a task, then it gives their cards. It
  // reads only the map; the entry point gives the readers and the model. Only `zod`: the schema of the answer.
  'make-task-card': {
    imports: ['code-map-contract', MAKE_FEATURE_CARD_ENTRANCE, 'language-model'],
    isPackageAllowed: (name) => name === 'zod',
  },
  // ◆ Install the hooks of antatlas for Claude Code in a repo (S66). It writes the settings only through `repo-files`.
  'install-agent-hooks': { imports: ['analysed-repo', 'repo-files'], isPackageAllowed: (name) => name === 'zod' },
  // ◆ Make the card of the repo (S67a): what a coding agent must know at the start of a session. It reads only the
  // map; the entry point gives the values of git.
  'make-repo-card': { imports: ['code-map-contract', CLAUDE_CODE_SESSION_HOOK], isPackageAllowed: () => false },
  // The adapter on the input of the hook `SessionStart` (S67a): a `zod` schema checks it. No module of Node.
  'claude-code-session-hook': { imports: [], isPackageAllowed: (name) => name === 'zod' },
  // The page of `show-code-map`. A module of Node (`node:fs` or `fs`) does not work in the browser.
  'web-page': { imports: ['code-map-contract'], isPackageAllowed: (name) => !isBuiltin(name) },
};

/** The list of the languages: the only file of the call graph that imports an adapter. */
const LANGUAGE_LIST = 'src/build-code-map/read-call-graph/languages/index.ts';
const ADAPTER_FOLDER = 'src/build-code-map/read-call-graph/languages/';

/** The modules inside a folder of `src/`, by the start of the path of their files. The first match wins. */
const INNER_MODULES: readonly (readonly [path: string, rule: string])[] = [
  ['src/analysed-repo/repo-files.ts', 'repo-files'],
  ['src/build-code-map/read-call-graph/', 'read-call-graph'],
  ['src/build-code-map/walk-call-tree.ts', 'walk-call-tree'],
  ['src/build-code-map/find-tests.ts', 'find-tests'],
  ['src/build-code-map/find-features.ts', 'find-features'],
  ['src/build-code-map/collect-features.ts', 'find-features'],
  ['src/show-code-map/web-page/', 'web-page'],
  [CLAUDE_CODE_EDIT_HOOK, 'claude-code-edit-hook'],
  [CLAUDE_CODE_SEARCH_HOOK, 'claude-code-search-hook'],
  [CLAUDE_CODE_SESSION_HOOK, 'claude-code-session-hook'],
];

interface Module {
  /** The key of the rule in `RULES`. */
  rule: string;
  /** The files with the same id are one module: they can import each other. */
  id: string;
}

/** The module of a file (a path from the repo root); `undefined` when the file is not in a folder of `src/`. */
function findModule(file: string): Module | undefined {
  const adapterPath = file.startsWith(ADAPTER_FOLDER) ? file.slice(ADAPTER_FOLDER.length).split('/') : [];
  if (adapterPath.length > 1) return { rule: 'adapter', id: `adapter:${adapterPath[0]}` };
  for (const [path, rule] of INNER_MODULES) if (file.startsWith(path)) return { rule, id: rule };
  const parts = file.split('/');
  const name = parts[1];
  if (parts[0] !== 'src' || name === undefined || parts.length < 3) return undefined;
  return { rule: name, id: name };
}

/** Why the import is not permitted; `undefined` when the rules permit it. */
function findBrokenRule(from: string, specifier: string): string | undefined {
  const source = findModule(from);
  if (!source) return 'the file is not in a folder of src/';
  const rule = RULES[source.rule];
  if (!rule) return `the module ${source.id} has no rule in tests/architecture.test.ts`;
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
    ['src/name-and-describe-features/index.ts', '../build-code-map/build-map.ts'],
    ['src/name-and-describe-features/index.ts', '../show-code-map/index.ts'],
    ['src/show-code-map/index.ts', '../build-code-map/walk-call-tree.ts'],
    ['src/show-code-map/index.ts', '../name-and-describe-features/index.ts'],
    ['src/show-code-map/web-page/App.tsx', '../../analysed-repo/repo-files.ts'],
    ['src/show-code-map/web-page/App.tsx', '../../analysed-repo/feature-file.ts'],
    ['src/show-code-map/web-page/App.tsx', '../../build-code-map/index.ts'],
    ['src/show-code-map/web-page/App.tsx', 'node:path'],
    ['src/show-code-map/web-page/App.tsx', 'fs'],
    ['src/build-code-map/build-map.ts', './read-call-graph/languages/typescript/open-call-graph.ts'],
    ['src/build-code-map/build-map.ts', '../analysed-repo/feature-file.ts'],
    ['src/build-code-map/read-call-graph/languages/typescript/open-call-graph.ts', '../../../walk-call-tree.ts'],
    ['src/build-code-map/read-call-graph/languages/typescript/open-call-graph.ts', '../../find-target.ts'],
    ['src/build-code-map/walk-call-tree.ts', './read-call-graph/find-target.ts'],
    ['src/build-code-map/walk-call-tree.ts', 'typescript'],
    ['src/build-code-map/find-features.ts', '../analysed-repo/feature-file.ts'],
    ['src/code-map-contract/find-feature-branch.ts', 'node:fs'],
    ['src/code-map-contract/find-feature-branch.ts', '../build-code-map/index.ts'],
    ['src/code-map-contract/code-map-schema.ts', 'react'],
    ['src/code-map-contract/code-map-schema.ts', '../analysed-repo/feature-file-schema.ts'],
    ['src/analysed-repo/feature-file.ts', 'node:fs'],
    ['src/analysed-repo/repo-files.ts', '../build-code-map/index.ts'],
    ['src/tools/report.ts', '../code-map-contract/code-map-schema.ts'],
    ['src/show-code-map/index.ts', '../update-code-map/index.ts'],
    ['src/show-code-map/web-page/App.tsx', '../../update-code-map/index.ts'],
    ['src/update-code-map/index.ts', '../show-code-map/index.ts'],
    ['src/update-code-map/update-map.ts', '../build-code-map/build-map.ts'],
    ['src/update-code-map/update-map.ts', '../name-and-describe-features/index.ts'],
    ['src/show-code-map/index.ts', '../review-feature-changes/index.ts'],
    ['src/review-feature-changes/mark-feature-reviewed.ts', '../build-code-map/index.ts'],
    ['src/review-feature-changes/mark-feature-reviewed.ts', '../update-code-map/index.ts'],
    ['src/show-code-map/index.ts', '../watch-code-changes/index.ts'],
    ['src/watch-code-changes/watch-code-changes.ts', '../analysed-repo/map-file.ts'],
    ['src/watch-code-changes/watch-code-changes.ts', '../code-map-contract/code-change-events.ts'],
    ['src/watch-code-changes/watch-code-changes.ts', 'chokidar'],
    ['src/show-code-map/index.ts', '../watch-agent-searches/index.ts'],
    ['src/watch-agent-searches/watch-agent-searches.ts', '../analysed-repo/feature-file.ts'],
    ['src/watch-agent-searches/watch-agent-searches.ts', '../watch-code-changes/index.ts'],
    ['src/watch-agent-searches/watch-agent-searches.ts', 'chokidar'],
    ['src/report-function-impact/find-function-impact.ts', '../update-code-map/index.ts'],
    ['src/report-function-impact/find-function-impact.ts', 'zod'],
    ['src/report-function-impact/report-edit-impact.ts', 'zod'],
    ['src/report-function-impact/index.ts', 'zod'],
    [CLAUDE_CODE_EDIT_HOOK, 'node:fs'],
    [CLAUDE_CODE_EDIT_HOOK, '../update-code-map/index.ts'],
    [CLAUDE_CODE_SEARCH_HOOK, 'node:path'],
    [CLAUDE_CODE_SEARCH_HOOK, '../analysed-repo/map-file.ts'],
    ['src/report-function-impact/report-search-impact.ts', '../agent-tool-calls/find-search-commands.ts'],
    ['src/report-function-impact/find-searched-functions.ts', 'zod'],
    ['src/agent-tool-calls/find-search-commands.ts', '../watch-agent-searches/index.ts'],
    ['src/agent-tool-calls/find-search-commands.ts', '../analysed-repo/repo-files.ts'],
    ['src/agent-tool-calls/find-search-commands.ts', 'zod'],
    ['src/measure-agent-work/read-claude-code-session.ts', '../code-map-contract/code-map-schema.ts'],
    ['src/measure-agent-work/index.ts', '../watch-agent-searches/index.ts'],
    ['src/measure-agent-work/index.ts', '../analysed-repo/repo-files.ts'],
    ['src/measure-agent-work/read-claude-code-session.ts', 'typescript'],
    ['src/watch-agent-searches/index.ts', '../measure-agent-work/index.ts'],
    ['src/show-code-map/index.ts', '../measure-agent-work/index.ts'],
    ['src/make-feature-card/collect-feature-card.ts', '../report-function-impact/index.ts'],
    ['src/make-feature-card/collect-feature-card.ts', 'zod'],
    ['src/make-feature-card/collect-feature-card.ts', 'node:fs'],
    ['src/install-agent-hooks/index.ts', 'node:fs'],
    ['src/install-agent-hooks/index.ts', '../code-map-contract/to-one-line-value.ts'],
    ['src/install-agent-hooks/index.ts', '../update-code-map/index.ts'],
    ['src/make-repo-card/make-repo-card.ts', 'zod'],
    ['src/make-repo-card/make-repo-card.ts', '../update-code-map/index.ts'],
    ['src/make-repo-card/index.ts', '../analysed-repo/map-file.ts'],
    [CLAUDE_CODE_SESSION_HOOK, 'node:fs'],
    [CLAUDE_CODE_SESSION_HOOK, '../code-map-contract/code-map-schema.ts'],
    ['src/language-model/language-model.ts', '../code-map-contract/code-map-schema.ts'],
    ['src/language-model/claude-code-language-model.ts', '../name-and-describe-features/index.ts'],
    ['src/make-task-card/make-task-card.ts', '../make-feature-card/collect-feature-card.ts'],
    ['src/make-task-card/make-task-card.ts', '../name-and-describe-features/index.ts'],
    ['src/make-task-card/make-task-card.ts', '../analysed-repo/map-file.ts'],
    ['src/make-task-card/make-task-card.ts', 'node:child_process'],
    // The board of the task cards (S68d): the entry point gives the reader, the follower and the preview to the server.
    ['src/show-code-map/index.ts', '../make-task-card/index.ts'],
    ['src/show-code-map/http-server/create-routes.ts', '../../make-task-card/make-task-card-record.ts'],
    ['src/show-code-map/web-page/map-view/TaskCardsView.tsx', '../../../make-task-card/index.ts'],
    ['src/make-task-card/make-task-card-record.ts', 'node:fs'],
  ])('refuses %s → %s', (from, specifier) => {
    expect(findBrokenRule(from, specifier)).toBeDefined();
  });

  it.each([
    ['src/name-and-describe-features/index.ts', '../build-code-map/index.ts'],
    ['src/show-code-map/index.ts', '../build-code-map/index.ts'],
    ['src/build-code-map/read-call-graph/languages/index.ts', './typescript/open-call-graph.ts'],
    ['src/build-code-map/read-call-graph/languages/typescript/open-call-graph.ts', '../../language.ts'],
    ['src/build-code-map/read-call-graph/languages/typescript/open-call-graph.ts', './find-entry-files.ts'],
    ['src/build-code-map/walk-call-tree.ts', './read-call-graph/language.ts'],
    ['src/build-code-map/find-features.ts', '../analysed-repo/find-named-feature-node.ts'],
    ['src/build-code-map/collect-features.ts', './find-features.ts'],
    ['src/analysed-repo/feature-file.ts', './repo-files.ts'],
    ['src/show-code-map/web-page/App.tsx', '../../code-map-contract/find-feature-branch.ts'],
    ['src/code-map-contract/code-map-schema.ts', 'zod'],
    ['src/update-code-map/update-map.ts', '../build-code-map/index.ts'],
    ['src/update-code-map/check-map-update.ts', '../analysed-repo/map-file.ts'],
    ['src/update-code-map/read-git-state.ts', 'node:child_process'],
    ['src/review-feature-changes/mark-feature-reviewed.ts', '../analysed-repo/map-file.ts'],
    ['src/watch-code-changes/watch-code-changes.ts', 'node:fs'],
    ['src/watch-code-changes/watch-code-changes.ts', './find-git-folders.ts'],
    ['src/watch-agent-searches/find-searched-files.ts', '../analysed-repo/repo-files.ts'],
    ['src/watch-agent-searches/track-agent-searches.ts', '../code-map-contract/agent-search-event-schema.ts'],
    ['src/watch-agent-searches/read-codex-searches.ts', 'zod'],
    [
      'src/show-code-map/web-page/map-view/listen-to-code-changes.ts',
      '../../../code-map-contract/code-change-events.ts',
    ],
    ['src/report-function-impact/find-function-impact.ts', '../code-map-contract/find-node-features.ts'],
    [CLAUDE_CODE_EDIT_HOOK, 'zod'],
    [CLAUDE_CODE_EDIT_HOOK, './report-edit-impact.ts'],
    ['src/report-function-impact/index.ts', './claude-code-edit-hook.ts'],
    [CLAUDE_CODE_SEARCH_HOOK, 'zod'],
    [CLAUDE_CODE_SEARCH_HOOK, '../agent-tool-calls/find-search-commands.ts'],
    ['src/report-function-impact/index.ts', './claude-code-search-hook.ts'],
    ['src/agent-tool-calls/find-search-commands.ts', '../code-map-contract/agent-search-event-schema.ts'],
    ['src/agent-tool-calls/find-search-commands.ts', 'node:path'],
    ['src/watch-agent-searches/read-codex-searches.ts', '../agent-tool-calls/find-search-commands.ts'],
    ['src/measure-agent-work/index.ts', '../agent-tool-calls/find-search-commands.ts'],
    ['src/measure-agent-work/index.ts', './read-claude-code-session.ts'],
    ['src/measure-agent-work/read-claude-code-session.ts', 'zod'],
    ['src/measure-agent-work/list-claude-code-session-files.ts', 'node:fs'],
    ['src/make-feature-card/collect-feature-card.ts', '../code-map-contract/find-function-callers.ts'],
    ['src/make-feature-card/index.ts', './collect-feature-card.ts'],
    ['src/install-agent-hooks/index.ts', '../analysed-repo/repo-files.ts'],
    ['src/install-agent-hooks/agent-hook-settings-schema.ts', 'zod'],
    ['src/make-repo-card/make-repo-card.ts', '../code-map-contract/find-first-sentence.ts'],
    ['src/make-repo-card/index.ts', './claude-code-session-hook.ts'],
    [CLAUDE_CODE_SESSION_HOOK, 'zod'],
    ['src/name-and-describe-features/index.ts', '../language-model/claude-code-language-model.ts'],
    ['src/language-model/claude-code-language-model.ts', 'node:child_process'],
    ['src/make-task-card/make-task-card.ts', '../make-feature-card/index.ts'],
    ['src/make-task-card/select-task-features.ts', '../language-model/language-model.ts'],
    ['src/make-task-card/select-task-features.ts', 'zod'],
    // The schema of a record of the task cards (S68d): the hook writes it, the server and the page read it.
    ['src/make-task-card/make-task-card-record.ts', '../code-map-contract/task-card-record-schema.ts'],
    ['src/show-code-map/http-server/parse-task-card-records.ts', '../../code-map-contract/task-card-record-schema.ts'],
    ['src/show-code-map/web-page/map-view/TaskCardsView.tsx', '../../../code-map-contract/task-card-record-schema.ts'],
  ])('permits %s → %s', (from, specifier) => {
    expect(findBrokenRule(from, specifier)).toBeUndefined();
  });
});
