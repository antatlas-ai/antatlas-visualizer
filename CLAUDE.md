# antatlas-visualizer

A local tool that shows an existing codebase as a tree of features and code workflow, for a vibe coder and for an AI
agent. Idea: `docs/IDEA.md` · Plan and decisions: `docs/PLAN.md` (the table of the stages; the card of a stage
is in the prompt).

## Commands

- Dev (the server on 4747 with `node --watch`, Vite on 5173, `/api` proxied): `npm run dev`
- Start: `npm run build && npm start -- --repo <path> [--entry <file>] [--branch <name>] [--port <n>]`
- Build the page (Vite → `dist/web/`): `npm run build`
- Test: `npm test` · one file: `npx vitest run <path or pattern>`
- Lint (Biome and `tsc --noEmit` for the two TypeScript configs): `npm run lint` · Format: `npm run format`
- Gate (all checks; git's pre-commit hook runs it; each check stops at 300 s, or `SOLO_GATE_LIMIT=<seconds>`):
  `scripts/gate.sh`

The CLI: `node bin/antatlas-viz.ts <command> --repo <path>`.

| Command | What it does |
|---|---|
| `build [--branch <name>]` | Stores the map at the last commit of the branch (default `main`) in `.antatlas/map.json`, then the namer describes the new features. HEAD must be at that commit, with no uncommitted changes. |
| `name [--entry <file>]` | Names and describes the features with `claude -p` into `.antatlas/features.json`. |
| `check [--branch <name>]` | Checks the stored map: the features that need a split, the functions that are not on the map. |
| `impact --file <file> --lines <first>[-<last>]` | Tells what an edit of these lines affects: the functions, their callers with their features, the tests. |
| `card --feature <name or id>` | Prints the card of a feature for a coding agent. |
| `context --task "<text>"` | Prints the card of a task: the features that the text names, else that `claude-haiku-5-5` selects, or `No card: <reason>`. |
| `meter [--since <date>] [--until <date>] [--compare <date>]` | Measures the work and the cost of Claude Code in the repo from its session logs. |
| `setup [--remove]` | Adds (or removes) the hooks of AntAtlas in `.claude/settings.local.json` of the repo. |
| `edit-hook` · `search-hook` · `session-hook` | The hooks of Claude Code: `PostToolUse` after an edit, `PostToolUse` after a search, `SessionStart`. |
| `prompt-hook` | The hook `UserPromptSubmit`: the card of the task before each prompt, one time in a context; each decision goes into `<git dir>/antatlas/task-cards.jsonl`. |
| `agent-hook` | The hook `PreToolUse` on `Agent`: the card of the task after the prompt of each subagent; each decision goes into the same file, with the type of the agent. |

Exit codes: 0 is a success, 1 is a problem that the command found, 2 is a usage error or no stored map. A hook always
exits with 0 and gives no output on an error.

This repo runs the five hooks from `.claude/settings.json`, and also `solo-guard.sh` and `wait-guard.sh`
(`PreToolUse`). `wait-guard.sh` denies a `Bash` command that waits: a loop with a `sleep`, or a `sleep` of more than
30 s.

## Structure

One folder of `src/` for each feature of the product (◆). A feature folder has a verb name: what the feature does. A
shared folder has a noun name: what it holds. The map tells the files and the functions of each feature:
`card --feature <name>`, and the repo card at the start of a session.

| Folder | What it does |
|---|---|
| `bin/antatlas-viz.ts` | The CLI and the entry point. It selects the language and the entry files, and gives the functions of the features to the server. |
| `src/build-code-map/` ◆ | Builds the map: the call graph of the language, the tree of the calls, the tests, the features. |
| `src/name-and-describe-features/` ◆ | Names, describes and splits the features with a language model. |
| `src/update-code-map/` ◆ | Stores the map at the last commit of the branch and marks the changed features. It has the reads of git. |
| `src/review-feature-changes/` ◆ | Removes the marks of the reviewed features, and gives the changes of a feature. |
| `src/watch-code-changes/` ◆ | Watches the files of the repo, live. |
| `src/watch-agent-searches/` ◆ | Watches the searches and the reads of the agents in their session logs, live. |
| `src/report-function-impact/` ◆ | The report for an agent after an edit or a search: the callers, their features, the tests, the test command. |
| `src/measure-agent-work/` ◆ | The meter: the work and the cost of the tasks of Claude Code. |
| `src/make-feature-card/` ◆ | The card of a feature for an agent. |
| `src/make-task-card/` ◆ | The card of a task: from the text of a task to its features and their cards. |
| `src/make-repo-card/` ◆ | The card of the repo at the start of a session. |
| `src/install-agent-hooks/` ◆ | Installs the hooks of AntAtlas in a repo (`setup`). |
| `src/show-code-map/` ◆ | The server (Hono) and the page (React, React Flow, ELK): the themes «Feature tree» (the default) and «Code calls». |
| `src/code-map-contract/` | Shared: the schema of the map (`zod`) and the queries of the map. No `node:` modules: the page uses it. |
| `src/analysed-repo/` | Shared: the files of the analysed repo, the feature file and `package.json`. `repo-files.ts` is the only code that reads and writes the files of the repo. |
| `src/agent-tool-calls/` | Shared: the searches and the reads in the commands of the agents. |
| `src/language-model/` | Shared: the interface of a language model and its adapter on `claude -p`. |

- Another feature imports only the `index.ts` of a feature. `tests/architecture.test.ts` holds the import rules of each
  folder. A new folder of `src/` needs a rule there. Code that two features use goes into a shared folder.
- The entry point gives the functions of one feature to another feature, for example the readers of git to the
  server. The server does not import `update-code-map`, `make-feature-card`, `make-repo-card` or `install-agent-hooks`.
- Git keeps `.antatlas/features.json` (the names and the descriptions), but not `.antatlas/map.json`.
- `tests/fixtures/` has small repos for the engine tests; the root `tsconfig.json` excludes them.
  `tests/cc-api.test.ts` reads the private repo `CC_API_REPO` (default `~/dev/antatlas/cc_api`) and skips without it.
  The tests use the real lines of the session logs (`tests/support/agent-log-lines.ts`) and the real inputs of the
  hooks (`tests/support/claude-code-hook-payloads.ts`).

## Conventions

- **This file holds only the commands and the rules.** Do not describe a file, a function or a stage here: the map
  describes the code (`card`, the repo card), and `docs/PLAN.md` holds the stages. A new CLI command gets one line in
  the table. Each line of this file goes into each session and each subagent.
- Tests: `tests/**/*.test.ts`. QA writes new files there. A test tree writes the feature of a node next to the node;
  `tests/support/feature-tree.ts` makes the list `features` from it.
- Node 26 runs the `.ts` files directly (type stripping): no build step. Use only erasable TypeScript (no `enum`, no
  parameter properties). Import relative files with the `.ts` extension.
- Change a file of `src/`, `bin/` or `tests/` only with `Edit`, `MultiEdit` or `Write`, not with a shell command: the
  hooks see only these tools.
- The server binds 127.0.0.1 only. Each route goes through the Host guard; a POST comes only from the page of its own
  Host.
- Validate each boundary with a `zod` schema: the map (`code-map-schema.ts`), the feature file
  (`feature-file-schema.ts`), the input of each hook.
- A new language: an adapter in `src/build-code-map/read-call-graph/languages/<language>/` that implements `Language`,
  in the list of `languages/index.ts`. It imports only `read-call-graph/language.ts` and
  `src/analysed-repo/repo-files.ts`. The walk, the schema and the page do not change.
- `typescript` is pinned: the engine uses its unstable API. Change it only when `tests/typescript-calls.test.ts`
  passes.
- Names: a function starts with a verb (`findFeatureBranch`), a boolean is a question (`isBranch`), an event handler
  starts with `on`. Use full words; only `id`, `url`, `http`, `db`, `api`, `io` are short. In the code, `entry` is
  only the entry file; an entry of the feature file is `NamedFeature` (`namedFeature`). The fields of `/api/map` and
  `.antatlas/features.json` do not change with a rename: they are the data of the users.
- File names tell what the module does: a file with logic has the verb name of its main function
  (`find-long-sentences.ts`); a contract or a schema has a noun name with its role (`code-map-schema.ts`); an adapter
  has the name of the technology and of its contract (`claude-code-language-model.ts`); a React component has its own
  name (`MapView.tsx`); `index.ts`, `main.tsx` and `App.tsx` keep their names. A test file has the name of the module.
- Design: SOLID at solo scale. External services, the clock and random values go behind small interfaces. No
  abstraction without a second case or a test need.

## Workflow

Solo loop: the owner designs and writes the plan; bare `/solo` picks the next stage. Before each stage, show «What I
will do» and wait for «go» — no option menus. Commit per stage: `stage(Sxx): <title>` with trailer
`Solo-Stage: Sxx`. New ideas go to `docs/PLAN.md` → Later, not into the current stage. Write docs, commit messages and
code comments in ASD-STE100 Simplified Technical English. Never edit a test locked by QA (`.git/solo-qa/`); never
bypass the pre-commit hook without the owner's OK.
