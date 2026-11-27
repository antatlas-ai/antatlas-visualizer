# antatlas-visualizer

A local tool that shows an existing codebase as a tree of features and code workflow, for a vibe
coder and for an AI agent.
Idea: `docs/IDEA.md` · Plan and decisions: `docs/PLAN.md`

## Commands

- Dev (server on 4747 with `node --watch` + Vite on 5173, `/api` proxied): `npm run dev`
- Start (server + built page on 4747): `npm run build && npm start -- --repo <path> [--entry <file>] [--port <n>]`
- Test (all): `npm test`
- Test (one): `npx vitest run <path or pattern>`
- Lint (Biome + `tsc --noEmit` for both TypeScript configs): `npm run lint`
- Format: `npm run format`
- Name and describe the features with Claude Code (`claude -p`, Opus; writes into
  `.antatlas/features.json` of the repo): `node bin/antatlas-viz.ts name --repo <path> [--entry <file>]`
- Build (the page only, Vite → `dist/web/`): `npm run build`
- Gate (all checks; git's pre-commit hook runs it before every commit): `scripts/gate.sh`

## Structure

- `bin/antatlas-viz.ts` — the CLI: `--repo`, `--entry` (from the repo root), `--port`; selects the
  language and the entry file, then starts the server. The command `name` runs the namer instead.
- `src/server/` — Hono: `app.ts` (routes: `GET /api/map`, the static page), `main.ts` (binds
  127.0.0.1, reads the feature file and builds the map for each request), `host-guard.ts` (refuses
  a Host that is not local).
- `src/engine/` — the core engine: the tree of calls from the entry point down to the deepest
  function. Other modules use only `index.ts` (`findTarget`, `buildMap`). `target.ts` (selects the
  language and the entry), `build-map.ts` (the steps: the call graph → the walk → the features →
  `CodeMapSchema.parse`; the caller gives the named features), `language.ts` (the contract of a
  language), `call-tree.ts` (the walk), `add-features.ts` (finds the features in the tree, for each
  language; a feature on the load of a module gets its parts), `languages/index.ts` (the list of languages), `languages/typescript/` (the adapter on
  the checker of `typescript/unstable/sync`; it reads TypeScript and JavaScript: `call-graph.ts`,
  `entry-file.ts`). The languages now: `typescript`, `javascript`.
- `src/map/` — pure rules on the map that two or more modules use; no `node:` modules, so the page
  uses them too. `named-feature-node.ts` (`findNamedFeatureNode`: the node of an entry of the
  feature file), `feature-branch.ts` (`findFeatureBranch`, `listFeatureModules`: the branch of a
  feature and the modules that it touches).
- `src/repo/` — the only code that reads and writes the files of the analysed repo. `repo-path.ts`
  (`isFileInRepo`, `readRepoFile`: only a regular file that is really inside the repo),
  `feature-file.ts` (reads and writes `.antatlas/features.json` of the repo).
- `src/namer/` — gives correct names to the guessed features, and a description to each feature
  without one, with a language model. `llm.ts` (the small `Llm` interface; tests use a fake),
  `claude-code.ts` (the adapter on `claude -p`: the login of Claude Code, no API key),
  `feature-groups.ts` (a feature at the top with the features of its branch, the outline of its
  calls and relations, its files), `name-features.ts` (one request for each group, 4 at a time;
  the entries of the feature file), `description-check.ts` (finds a sentence of more than 25
  words: the descriptions are in ASD-STE100), `main.ts` (the `name` command). A name or a
  description that is in the feature file stays.
- `src/shared/map.ts` — the `zod` map contract (a nested tree; a node can be the top of a
  `feature`; `feature.parts` are the sibling nodes of the feature: the calls of the parent into the
  module that the feature node loads), shared by the server, the page and the AI agent. `src/shared/feature-file.ts` — the
  `zod` contract of `.antatlas/features.json`: a person or an AI agent gives names to features.
- `src/web/` — the page: React, React Flow (`@xyflow/react`) draws the map, ELK (`elkjs`) computes
  the layout (`lib/layout.ts`). `lib/fetch-map.ts` (`GET /api/map`), `lib/feature-list.ts` (the
  feature list and its search), `lib/collapse.ts` (the visible tree when the user collapses
  branches), `features/map/FeatureSearch.tsx` (the search field with the dropdown list),
  `features/map/FeaturePanel.tsx` (the name, the description and the modules of the selected
  feature).
- `tests/` — Vitest, Node environment. `tests/fixtures/sample-app/` (TypeScript),
  `tests/fixtures/sample-js/` (CommonJS, an Express shape) and `tests/fixtures/ts-cases/` (edge cases:
  classes, string keys, imports of types only) are small repos for the engine tests; the root
  `tsconfig.json` excludes `tests/fixtures`. `tests/cc-api.test.ts` reads the private repo
  `cc_api` from `CC_API_REPO` (default `~/dev/antatlas/cc_api`) and skips when it does not exist.

## Conventions

- Tests: `tests/**/*.test.ts` — QA writes new files here.
- Node 26 runs the Node-side `.ts` files directly (type stripping): no build step for them. Use
  only erasable TypeScript syntax (no `enum`, no parameter properties) and import relative files
  with the `.ts` extension.
- The server binds 127.0.0.1 only, and every route goes through the Host guard.
- Validate every boundary with the `zod` schema in `src/shared/`.
- To add a language: write an adapter in `src/engine/languages/<language>/` that implements
  `Language`, and add it to `src/engine/languages/index.ts`. The adapter imports only
  `src/engine/language.ts` and `src/repo/`. Do not change the walk, the schema or the page for it.
- Module boundaries: `tests/architecture.test.ts` holds the import rules of each folder of `src/`
  (`docs/PLAN.md` → S11). A new folder of `src/` needs a rule there. Put a rule into `src/map/`
  only when two or more modules use it.
- `typescript` is pinned (the engine uses its unstable API). Change it only when
  `tests/typescript-calls.test.ts` passes.
- Names: a function starts with a verb (`findFeatureBranch`), a boolean is a question (`isBranch`,
  `hasOnlyTypes`), an event handler starts with `on` (`onFeatureSelect`). Use full words; only
  `id`, `url`, `http`, `db`, `api`, `io` are short. In the names of the code, `entry` is only the
  entry file; the type of an entry of the feature file is `NamedFeature`, and its variables are
  `namedFeature`. The text (comments, test titles, messages) can say "an entry of the feature
  file". The fields of `/api/map` and `.antatlas/features.json` do not change with a rename: they
  are the data of the users.
- Design: SOLID at solo scale — one responsibility for each module; external services, the clock
  and random values behind small interfaces; no abstraction without a second case or a test need.

## Workflow

Solo loop: the owner designs and writes the plan; bare `/solo` picks the next stage. Before each
stage, show «What I will do» and wait for «go» — no option menus. Commit per stage:
`stage(Sxx): <title>` with trailer `Solo-Stage: Sxx`. New ideas go to `docs/PLAN.md` → Later, not
into the current stage. Write docs, commit messages and code comments in ASD-STE100 Simplified
Technical English. Never edit a test locked by QA (`.git/solo-qa/`); never bypass the pre-commit
hook without the owner's OK.
