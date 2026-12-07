# antatlas-visualizer

A local tool that shows an existing codebase as a tree of features and code workflow, for a vibe
coder and for an AI agent.
Idea: `docs/IDEA.md` · Plan and decisions: `docs/PLAN.md`

## Commands

- Dev (server on 4747 with `node --watch` + Vite on 5173, `/api` proxied): `npm run dev`
- Start (server + built page on 4747): `npm run build && npm start -- --repo <path> [--entry <file>] [--branch <name>] [--port <n>]`
- Store the map at the last commit of the target branch (default `main`; writes
  `.antatlas/map.json` of the repo; HEAD must be at that commit and the code must have no
  uncommitted changes; then the namer gives the texts to the features without a current
  description, and the map is stored again): `node bin/antatlas-viz.ts build --repo <path> [--branch <name>]`
- Test (all): `npm test`
- Test (one): `npx vitest run <path or pattern>`
- Lint (Biome + `tsc --noEmit` for both TypeScript configs): `npm run lint`
- Format: `npm run format`
- Name and describe the features with Claude Code (`claude -p`, Opus; writes into
  `.antatlas/features.json` of the repo): `node bin/antatlas-viz.ts name --repo <path> [--entry <file>]`
- Check the stored map, without the model (the tree of the features with the level and the functions
  of each feature, and «(no code of its own)» on a feature on a load without code; then the functions
  of the code that are not on the map, S40b; exit code 1 when a feature needs a split or a function is
  not on the map, 2 without a stored map):
  `node bin/antatlas-viz.ts check --repo <path> [--branch <name>]`
- Report what an edit of the lines of a file affects (the functions of the stored map that hold the lines now, their
  callers with their features, and the tests; S59; it reads only the stored map and git, also without the entry
  file; exit code 2 without a stored map or with a wrong argument, 1 when git cannot read the diff):
  `node bin/antatlas-viz.ts impact --repo <path> --file <file> --lines <first>[-<last>]`
- The hook `PostToolUse` of Claude Code after an `Edit` or a `Write` (S60a; it reads the input of the hook on stdin;
  when the edit changed a function of the stored map, it prints the JSON of the hook with the report of `impact` as
  `additionalContext`; else it prints nothing; the exit code is always 0):
  `node bin/antatlas-viz.ts edit-hook --repo <path>`
  This repo runs it (S60b): `.claude/settings.json` → `PostToolUse` (the matcher `Edit|MultiEdit|Write`,
  `timeout: 10`) → `node "$CLAUDE_PROJECT_DIR"/bin/antatlas-viz.ts edit-hook --repo "$CLAUDE_PROJECT_DIR"`. The
  hooks `solo-guard.sh` and `wait-guard.sh` of `PreToolUse` stay. `wait-guard.sh` (solo 0.15.0) denies a `Bash`
  command that waits: a loop with a `sleep`, or a `sleep` of more than 30 s.
- The hook `PostToolUse` of Claude Code after a search (S63a; it reads the input of the hook on stdin; after a `Bash`
  search or a `Grep` in the repo whose pattern is a plain identifier, it prints the JSON of the hook with the callers,
  their features and the tests of each function of the stored map with the name, as `additionalContext`; else it
  prints nothing; the exit code is always 0):
  `node bin/antatlas-viz.ts search-hook --repo <path>`
  This repo runs it (S63b): `.claude/settings.json` → a second `PostToolUse` entry (the matcher `Bash|Grep`,
  `timeout: 10`) → `node "$CLAUDE_PROJECT_DIR"/bin/antatlas-viz.ts search-hook --repo "$CLAUDE_PROJECT_DIR"`.
- Measure the work of Claude Code in a repo from its session logs (S61c; it reads only the logs of
  `$CLAUDE_CONFIG_DIR/projects`, default `~/.claude/projects`, also the logs of the subagents, S61d; it prints the
  sessions, the tasks, the API calls, the estimated cost, and the shares of the search-only calls, the edit calls and
  the test-run calls; then the reports of `edit-hook`, the searches for a reported name and the full test runs after a
  report, S61d; the reports of `search-hook`, S63b; the repo cards of `session-hook`: `Repo cards: N (sessions with a
  card: M)`, the median and the largest size in bytes, and their estimated cost with its part of the cost of these
  sessions, or only `Repo cards: 0`, S67c; the last block compares the tasks with the card of a feature in their prompt and the other tasks, or
  tells `Tasks with a card: 0`, S62e; only the API calls at or after `--since` and before `--until` count; `--compare` prints two reports,
  «Before <date>» and «From <date>», each in the limits of `--since` and `--until`; a date is a value of `Date.parse`:
  `2026-12-04` is 00:00 UTC):
  `node bin/antatlas-viz.ts meter --repo <path> [--since <date>] [--until <date>] [--compare <date>]`
- Print the card of a feature for a coding agent (S62c; it reads only the stored map and git, also without the entry
  file; at most 8,192 bytes on stdout, with the lines of the functions in the working tree; `--feature` is the id or the
  exact name of the feature; exit code 1 when no feature or more than one feature has the name: stderr then lists the
  path and the id of each one; 2 without a stored map, with a map that cannot be read or without `--feature`):
  `node bin/antatlas-viz.ts card --repo <path> --feature <name or id>`
- The hook `SessionStart` of Claude Code: the card of the repo at the start of a session (S67a; it reads the input of
  the hook on stdin; at the source `startup`, `clear` or `compact` and with a stored map, it prints the JSON of the hook
  with the card as `additionalContext`, at most 4,096 bytes: the commit, the branch and the date of the map, the top
  features with the first sentence of their descriptions, the uncommitted files on the map, the line of the hooks and
  the command `card`; `resume` and each error give no output; the exit code is always 0):
  `node bin/antatlas-viz.ts session-hook --repo <path>`
  This repo runs it: `.claude/settings.json` → `SessionStart` (the matcher `startup|clear|compact`, `timeout: 10`) →
  `node "$CLAUDE_PROJECT_DIR"/bin/antatlas-viz.ts session-hook --repo "$CLAUDE_PROJECT_DIR"`.
- Add the hooks `edit-hook`, `search-hook` and `session-hook` into `.claude/settings.local.json` of a repo (S66, S67a;
  two `PostToolUse` groups, `Edit|MultiEdit|Write` and `Bash|Grep`, and one `SessionStart` group,
  `startup|clear|compact`, `timeout: 10`, the command `node '<absolute path>/bin/antatlas-viz.ts'
  <hook> --repo "$CLAUDE_PROJECT_DIR"`; the other settings stay; a second run changes nothing, or puts in the current
  path of the tool; a hook that `.claude/settings.json` already has is not added again; a warning when git does not
  ignore the file; `--remove` removes only these hooks, and a file that becomes `{}` and an empty `.claude/` go away;
  exit code 1 for a settings file that is not a JSON object, 2 for a wrong argument):
  `node bin/antatlas-viz.ts setup --repo <path> [--remove]`
- Build (the page only, Vite → `dist/web/`): `npm run build`
- Gate (all checks; git's pre-commit hook runs it before every commit; each check has a time limit of 300 s, or
  `SOLO_GATE_LIMIT=<seconds>`, and fails at the limit): `scripts/gate.sh`

## Structure

One folder of `src/` for each feature of the product (`docs/PLAN.md` → S16). The name of a feature
folder is a verb: what the feature does. A shared folder has a noun name: what it holds. Another
feature imports only the `index.ts` of a feature.

- `bin/antatlas-viz.ts` — the CLI: `--repo`, `--entry` (from the repo root: the map then has only
  this entry file), `--branch` (the target branch, default `main`), `--port`; selects the language
  and the entry files, then starts the server.
  It gives the functions of `update-code-map`, the observer of `watch-code-changes` and the
  observer of `watch-agent-searches` to the server: the server does not import these features. The
  status of the server counts the features that wait for a split with `countWaitingSplits` of the
  namer (S36). Without the entry file in the working tree,
  the server still starts when the repo has a stored map. The server finds the entry file again for
  each status and each update: a commit can rename or remove it (`tests/antatlas-viz.test.ts`
  starts the CLI). The command `name` runs the namer instead; the command `build` stores the map; the command
  `check` reads the stored map, also without the entry file. The command `impact` (S59) runs before the search of
  the entry file: it reads the stored map (`readMapFile`) and gives `readWorkingTreeDiff` of `update-code-map` to
  `reportEditImpact`; `--file` is a path from the repo root or an absolute path, and the repo and the file become real
  paths (a file outside the repo, also through a symbolic link, a symbolic link without its target and a folder are
  usage errors, qa of S59); `--lines` is `N` or `N-M`, at most 10,000 lines. An unknown option or an option without
  its value is a usage error of each command: the exit code 2. The command `edit-hook` (S60a) runs before the check of
  the repo and before the search of the entry file: it reads stdin in chunks (more than 10 MB: no output), then
  `readClaudeCodeEdit`, the same real path of the file in the repo as `impact`, `readMapFile` and
  `reportEditImpact` with `readWorkingTreeDiff`; the file on disk must have the lines of the patch at their places
  (`isEditInFile`) before the report, and the same text after it: else another edit moved the lines of this edit, and
  the hook gives no output (qa of S60a); it prints `writeClaudeCodeHookOutput` only when the edit changed a
  function of the map (`editedFunctionCount`). Each refusal and each error give no output and the exit code 0: the
  hook never stops the agent. It has no timer of its own: the timeout of the hook in the settings stops it.
  The command `search-hook` (S63a) has the same frame (`HOOK_COMMANDS`): it reads stdin first, then
  `readClaudeCodeSearch` with `isPathInRepo` (the real path of the folder and of each path of the search is the repo or
  is inside it), and reads the map (`readMapFile`) only when the input has a searched name: each `Bash` call of the
  agent runs the hook. Then `reportSearchImpact`; it prints `writeClaudeCodeHookOutput` only when
  `searchedFunctionCount > 0`. It does not read git.
  The command `meter` (S61c) runs before the search of the entry file: it needs no map. It reads the logs of the
  `claude-code` folder of `findAgentLogFolders` for the real path of the repo (`readClaudeCodeSessions`), gives each
  task to `countTaskWork` with the period of `--since` and `--until`, and prints `formatWorkReport`. With `--compare`
  (S61d), it prints two reports: «Before <date>» ends at the date or at `--until`, and «From <date>» starts at the
  date or at `--since`; the date is in the ISO form. A wrong date is a usage error; a log that it cannot read gives
  the exit code 1.
  The command `card` (S62c) runs before the search of the entry file, as `impact`: the real path of the repo,
  `readMapFile`, `findFeaturesByName`, then `makeFeatureCard` with `readWorkingTreeDiff`. It writes the card with
  `process.stdout.write`, and a line end only when the card has fewer than 8,192 bytes. Each name, path, id and value of
  `--feature` in a message goes through `toOneLineValue`. A map that `readMapFile` cannot read gives the exit code 2;
  each line of its error goes through `toOneLineValue` without a cut (`replaceControlCharacters`, qa of S62c): the
  error can show a value of the map or a part of the bad JSON.
  The command `setup` (S66) runs before the search of the entry file: `installAgentHooks` (or `uninstallAgentHooks`
  with `--remove`) of `install-agent-hooks` with the real path of the repo and the path of this file, then
  `formatHookChanges`, and the warning when `canGitKeepFile` of `update-code-map` is true for
  `.claude/settings.local.json`.
  The command `session-hook` (S67a) is the third command of `HOOK_COMMANDS`: stdin, `readClaudeCodeSessionStart` of
  `make-repo-card`, the real path of the repo, `readMapFile`, `readUncommittedFiles` and `readCommitDate` of
  `update-code-map`, then `makeRepoCard` with the path of this file and `writeSessionStartOutput`.
  The server gets `readFeatureCard` (S62d): `makeShownFeatureCard` of `make-feature-card` with `readMapFile` and
  `readWorkingTreeDiff` of `repoPath` of the server start. The server does not import `make-feature-card`.
  `readRepoCard(realRepoPath)` (S67b) → `{ text }` or `{ problem: 'no-map' | 'git-error' }`: the steps of the card of
  `session-hook`; `session-hook` and the server use it, so the page shows the same text that the agent gets. The server
  gets `readAgentContext` (S67b): `readRepoCard` of the real path of the repo, `findInstalledAgentHooks` of
  `install-agent-hooks`, and the commands `setup` and `build` (`quoteShellWord` of `make-repo-card`). The server imports
  neither `make-repo-card` nor `install-agent-hooks`.
- `src/build-code-map/` — ◆ builds the map of a repo. Other features use only `index.ts`
  (`findTarget`, `buildMap`, `findMissingFunctions`). `build-map.ts`: the call graph → the walk → the tests → the
  features → the list of the features → `CodeMapSchema.parse`; the caller gives the named features.
  `find-missing-functions.ts`: the functions of the code that are not on a map (S40b). The steps:
  - `read-call-graph/` — the repo and its language give the functions and their calls.
    `language.ts` (the contract of a language: `Language`, `CallGraph`, `CodeFunction`,
    `EntryFiles` (the main entry file and the other entry files); `canChangeMap` tells the files
    that `build` checks for uncommitted changes; `isTestFile`: a file that the page does not mark as
    edited, S42a), `find-target.ts` (selects the language by its main
    entry file, then adds its other entry files), `languages/index.ts` (the list of
    languages), `languages/typescript/` (the adapter on the checker of `typescript/unstable/sync`;
    it reads TypeScript and JavaScript: `open-call-graph.ts` (one project of the checker for each
    entry file), `find-entry-files.ts` (the main entry file, then the pages:
    `find-page-entry-files.ts`, the `<script type="module" src>` of each `index.html`, S28b); a JSX
    tag of a component is a call, and a name in a JSX attribute is an argument, S28a;
    `findNamedFunctions`: the functions that the code names without a call, in an object, a table or a
    condition, and the functions of a class that it creates or names, S40a; `listFunctions`: all of the
    functions with a name of the repo, S40b; `excluded-code.ts`: the list of the exclusions, S41: the
    search for the functions and for the pages does not go into `node_modules`, `dist`, `build`, the
    folders that start with a dot and the tests (the folders `tests`, `test`, `__tests__`, `e2e`, the files
    `*.test.*`, `*.spec.*`, `*.e2e.*`, `*.cy.*`). The code of the tests is not on the map, also when the code
    of the product calls it; an entry file stays on the map with its calls; `listTests` and
    `find-test-type.ts` (`findTestType`): the test files and the type of each one, S42a: the name of the
    folder or of the file wins, then the code tells it); an assertion of `expect` that only names a function is
    not a call of it (qa of S44). The languages now: `typescript`, `javascript`.
  - `walk-call-tree.ts` — the tree of the calls from the entry points down to the deepest
    function. With more than one entry point, the root is a node `repo` (S28b). A second walk then
    adds each function that no call reaches below the first code that names it: the tree of the calls
    does not change (S40a). The functions that the two walks do not reach (the migrations, dead code)
    are in `unreached`, by file, next to the tree (S40b). It does not depend on the language.
  - `find-tests.ts` — `findTests` (S42a): the test files, and the functions of the map that each one
    calls, also through the helpers of the tests. It follows only the code of the tests (`isTestFile`),
    not a load of a module of the product. The code of the tests has no nodes: the list `tests` of the
    map points to the nodes of the product. It knows only the contract of a language.
  - `find-features.ts` — finds the features in the tree, for each language, and does not change
    the tree; a feature on the load of a module gets its parts; a load without code (no parts and
    no function below it) is not a guessed feature or action (S35); an entry of the feature file
    wins; the search in the tree of the main entry point is the same as with one entry point, and
    each other entry point is one feature with its actions, also a `repeat` one (S28b).
  - `collect-features.ts` — the list `features` of the map, with the parent of each feature, also
    through the parts.
- `src/name-and-describe-features/` — ◆ gives correct names to the guessed features, and a
  description to each feature without one, with a language model. `index.ts` (the `name` command:
  `runNamer`, in rounds: after each write it builds the map again and splits the large new
  sub-features, until no feature needs a split or a round gives no new feature, S34; a request
  that failed goes again in the next round, at most 3 requests of each group in one run, S36; before
  the rounds, without the model, it moves the entry of each feature on a load without code to the
  main call into its module, S35; `countWaitingSplits`: the features that the namer splits, S36; the
  `check` command: `runSubFeatureCheck`), `check-sub-features.ts`
  (`checkSubFeatures`: the level, the functions of its own and the need of a split of each feature,
  S34, and the main call of a feature on a load without code, S35), `move-empty-load-entries.ts`
  (`moveEmptyLoadEntries`: the entry gets `function`, and `line` when another node has the same
  file and name; the name and the description stay, S35), `language-model.ts` (the small `LanguageModel` interface; tests use a fake),
  `claude-code-language-model.ts` (the adapter on `claude -p`: the login of Claude Code, no API
  key), `find-feature-groups.ts` (a feature at the top with the features of its branch, the
  outline of its calls and relations, its files; `findGroupsOfFeatures`: the group of a feature
  to split),
  `name-features.ts` (one request for each group, 4 at a time; the entries of the feature file;
  `findGroupsToSplit` and the request of a split, S32: the model chooses 2 to 8 sub-features of a
  large feature, each one a new entry of the feature file; only a feature with 2 nodes that are
  not one below the other; a feature with sub-features gets new ones in the rest of its code, and
  the prompt names its sub-features, S34; no sub-feature goes in when an entry of the feature file
  finds a node below the large feature that was not a feature at the time of the read: another
  namer split it),
  `find-sub-feature-nodes.ts` (the nodes where a sub-feature can start: no mark, not
  `isAbstract`, not a file, found by an entry, not in the branch of a smaller feature and not above
  one; `hasNodeBelowAnother`, `hasSeparateNodes`),
  `find-long-sentences.ts` (finds a sentence of more than 25 words: the descriptions are in
  ASD-STE100). A name or a description that is in the feature file stays; a description with
  `isStale` in the stored map gets a new text, unless a person changed it during the run.
  `runNamer` gives the anchors of the described features and of the new sub-features
  (`NamingResult`): the next write of the map removes their marks. After the namer, `name` stores
  the map again.
- `src/update-code-map/` — ◆ stores the map in `.antatlas/map.json` at the last commit of the
  target branch (S19). `index.ts` (`checkMapUpdate`, `updateMap`, the `build` command:
  `runMapUpdate`), `read-git-state.ts` (git with a list of arguments, no shell: the last commit of
  the branch, HEAD, the uncommitted changes from one `git status`: staged, unstaged and new; the
  changed and the added files between two commits; `readFileChangesBetween`: the changed lines of
  each file between two commits, one run of `git diff` for each file, S50; `readChangedLinesBetween`: the
  changed lines of each file (`git diff -U0`, `parseChangedLines`), S52; `readLastFileChanges`: the
  last commit of each file up to a commit, with its lines, fix of S50; `readWorkingTreeDiff`: the parts of
  `git diff -U0 --inter-hunk-context=0 --text` of one file between a commit and the working tree, only for a commit id
  that git knows as a commit; after a staged removal, a file that is on disk again is compared with the file of the
  commit, S58a; no code calls it yet: the entry point gives it to the report of S59; the two readers of `-U0` use
  `--text`: a source file that git takes as binary still gives its lines (qa of S58a);
  `parse-file-diff.ts`: `parseFileDiff`; `parseDiffPartRanges`: the heads `@@ -a,b +c,d @@`, a head without a count
  has the count 1, and `parseChangedLines` uses it, S58a; one rule for a head, only at the start of a line of the
  output, split at `\n`), `check-map-update.ts` (why
  the map needs an update, what stops the update now, and the changed project files `changedFiles`;
  `checkStoredMapWithoutEntry`: the status of the stored map when the working tree has no entry
  file: the update waits, and the changed files are the ones of the modules of the map;
  `waitingSplitCount` with the rule that the entry point gives, `WaitingSplitCounter`, S36),
  `check-map-functions.ts` (`runFunctionCheck`: the second part of `check`, only for a map at the
  last commit and a working tree at its commit; a newer feature file does not stop it, S40b), `update-map.ts` (builds the map, checks again, marks the old
  descriptions from `git diff` between the commit of the earlier map and the new commit, writes
  the file (`mark-changed-features.ts`: `change` `new` or `changed` on a feature until the user
  reviews it, S21; a marked feature gets `changedModules`, its changed files, S24,
  `newModules`, the part of them that git added, S25, and `changedSince`, the commit of the earlier
  map when the mark starts: the last view of the user, S50; the rule by function, S52:
  `find-changed-functions.ts` (`findChangedFunctions`: a changed line belongs to the innermost function whose
  `line`–`endLine` holds it, else to the top-level code of its file; a removal outside each function changes only
  the top-level code, not each function of the file, qa of S53); only a feature whose own function changed
  is `changed`, with `changedFunctions`; each update finds the changes again from `changedSince`; a map without
  `endLine` or a mark without `changedSince` keeps the rule by file); then runs the namer that the entry point gives (`FeatureNamer`, S20) when a feature
  has no current description, a feature needs a split (`findFeaturesToSplit(map)`, S32, S34) or a
  feature on a load without code can move (`findEmptyLoadFeatures(map)`, S35), and writes the
  file again at the same commit; the namer writes no
  text when the code changed (`isCodeUnchanged`); a failure of the namer or of the second write is
  only `namingProblem`). `build` and the automatic update of the page run the namer.
- `src/review-feature-changes/` — ◆ removes the mark `change` (with `changedModules`, `newModules` and `changedSince`) of a reviewed feature
  and of each feature below it (`findFeaturesBelow`) from
  `.antatlas/map.json`, at the same commit, without a build (`markFeatureReviewed`, S21).
  `markAllFeaturesReviewed` removes the marks of the features that the page shows with a mark, in one
  write (S33; a mark that the page does not show yet stays). `read-feature-changes.ts`
  (`readFeatureChanges`, S50, S53): a group for the selected feature and for each marked feature below it; each
  changed function of a group with only its lines (the innermost function of each line), a mark of the rule by
  file with each changed file, from `changedSince` to the commit of the map; the entry point gives the reads of git
  (`FileChangesReader`: `readFileChangesBetween` and `readLastFileChanges` of `update-code-map`). Without
  `changedSince`, or when git does not know it, each file shows its last commit (`lastChange`, fix of S50). The entry point gives them to the
  server: the buttons «Mark as viewed» and «Mark all as viewed» of the page, and the changes.
- `src/watch-code-changes/` — ◆ watches the changes of the code, live (S23a). `index.ts`
  (`watchCodeChanges(repoPath, { isProjectFile, mapFile, onCodeChange }) → { close }`),
  `watch-code-changes.ts` (`fs.watch` of Node with `recursive`: the project files and the stored
  map in the repo folder, each `.gitignore`, `HEAD` and `index` of the working tree, `refs/heads/`
  and `packed-refs` of git; it ignores
  `node_modules/`, `.git/` and the lock files of git; one signal after 300 ms without a change),
  `find-git-folders.ts` (the git folder and the common git folder: a repo in a folder of a git
  repo and a linked worktree work too). Only the modules of Node: the entry point gives the project
  files (`canChangeMap` and the feature file; without the entry file, each file) and the stored map.
- `src/watch-agent-searches/` — ◆ watches the searches of the agents in the repo, live (S31a), and
  their reads of its files (S39b). A search reads the files and does not change them: the session logs of the agents tell it.
  `index.ts` (`watchAgentSearches(repoPath, { logFolders, onAgentSearch }) → { close }`,
  `findAgentLogFolders`: `$CLAUDE_CONFIG_DIR/projects` and `$CODEX_HOME/sessions`, by default in
  the home folder; a log folder that the server cannot read stops only the searches of its agent),
  `follow-log-lines.ts` (`fs.watch` with `recursive`: the new full lines of each `.jsonl` file
  after the start; a new file from its first byte), `agent-log-reader.ts` (the
  contract of a reader: a step `start` or `end` of a search), `read-claude-code-searches.ts` (the
  tool call `Grep`, `Glob`, `Read`, or `Bash` with a search or a read, and its result: the times of the two records),
  `read-codex-searches.ts` (`item_completed` of a `CommandExecution`: `started_at_ms` and
  `completed_at_ms`; the two readers parse a command with `findSearchCommands` of the shared folder
  `src/agent-tool-calls/`, S61a), `find-searched-files.ts` (a path starts from the folder of the command; a line of a
  file that the same call reads is not a result of its search; only a file
  or a folder that is really inside the repo), `track-agent-searches.ts` (the events of one repo; a
  start older than 2 minutes is history). The format of a log is not a contract of the agent: one
  reader for each agent, with the tests on its lines (`tests/support/agent-log-lines.ts`).
- `src/report-function-impact/` — ◆ tells a coding agent what a change of a function affects (S57a). `index.ts` is
  the only entrance. `find-function-impact.ts` (`findFunctionImpact(map, functionKeys)` → `FunctionImpact[]`, in the
  order of the map: the tree, then `unreached`; one item for each node of a function with a key, also for two functions
  with one key (a getter and a setter on one line), qa of S57a; for each function its name, file, line and feature;
  `callers`: each caller one time with its feature (`findCallFeature`), also the top-level code of a file
  (`isTopLevelCode`, S57b) and the code of `unreached` without a feature, not the function itself in a direct
  recursion; `callingFeatures`: the features of the callers without the feature of the function; `tests`: the file and
  the type of each test file; `callerTests`, S64: only for a function without a test file of its own, the test files of
  its callers one level up (also the top-level code of a file and the code of `unreached`), each file one time with its
  first caller; a key that is not on the map or the key of a file gives no item; an empty `callers` is
  «no caller on the map»), `format-function-impact.ts` (`formatFunctionImpact(impacts)`, S57b: the short text of the
  report, plain text: one block for each function in the order of the impacts, «called by», «other features» and
  «tests» (without a test file of its own: the tests of the callers, `<file> (<type>) · through <caller>`, S64; without
  them too: `tests: none`); each list shows its first 5 items, then «and N more» (`listFirstItems`); each value of the map is on one
  line, at most 100 characters, and a control of the text direction becomes a space (`toOneLineValue`), qa of S57b;
  the two rules are in `code-map-contract/to-one-line-value.ts` since S62b; the text has at most 2,048 bytes in
  UTF-8, and the last line tells the number of the cut lines; an empty list gives an empty text),
  `find-edited-functions.ts` (`findEditedFunctions(map, file, editedLines, parts, removalPoints)` →
  `{ functionKeys, newCodeLines }`,
  S58b: a pure function, it does not run git; `editedLines` are the lines of the file in the working tree, and `parts`
  are the parts of the diff from the commit of the map; the functions of the file: the nodes `function` and `method`
  without a mark and with `endLine`, in the tree and in `unreached`, one for each id; `shiftFunctionRanges` gives
  their current lines; each line alone: the innermost functions that hold it (`findInnermostFunctions`), all of the
  keys for one range; the key has the first line at the commit of the map; `functionKeys` in the order of the map:
  the first node of each key, qa of S58b;
  `newCodeLines`: the lines in no function of the map, new code or top-level code, in the order of the lines;
  `removalPoints`: the lines before the removals of an edit, each one belongs to the innermost function that holds the
  line before it and the line after it, as in `findChangedFunctions`, qa of S60a),
  `report-edit-impact.ts` (`reportEditImpact({ map, file, lines, removalPoints, readDiffParts })` →
  `{ text, editedFunctionCount }` or `{ problem }`, S59: `lines` is a list of ranges, one for `impact` and one for each
  part of an edit of Claude Code, S60a; `removalPoints` are the removals of an edit of Claude Code; the first line
  tells the first 5 places, then «and N more», and the lines of the new code too (`listFirstItems` of
  `code-map-contract/to-one-line-value.ts`, S62b), qa of S60a;
  a commit of the map that is not a full commit id is a problem, and the report does not show it, qa of S59; a file
  with no node in the tree or in `unreached` gives one line, and the diff is not read; `readDiffParts`
  (`DiffPartsReader` of `code-map-contract/shift-function-ranges.ts`, S62b; `index.ts` exports it as before) gives the
  parts of the diff from the commit of the map, the entry point gives the reader of git;
  then `findEditedFunctions` → `findFunctionImpact` → `formatFunctionImpact`, and one line for each continuous range of
  `newCodeLines`; the name of the file is on one line with `toOneLineValue` of `code-map-contract`),
  `claude-code-edit-hook.ts` (S60a, the adapter on the hook `PostToolUse` of Claude Code: `readClaudeCodeEdit(payload)`
  → `{ filePath, lineRanges, removalPoints, linesAfterEdit }` or `undefined`: a `zod` schema checks the input; the
  lines come from `tool_response.structuredPatch` of this edit only, also for a `Write`: each group of adjacent changed
  lines of a part gives its `+` lines after the edit, and a group with only removed lines gives a removal point, the
  line before the removal (0 at the start of the file): the function just above a removed function did not change,
  qa of S60a; `linesAfterEdit`: the lines without a change and the added lines of the patch, and
  `isEditInFile(edit, fileText)` tells if the file still has them at their places (without a byte order mark and `\r`);
  a failed call (a text as `tool_response`), another tool or event, an input without a patch or a patch without an
  edited line gives `undefined`; `writeClaudeCodeHookOutput(text)` → the JSON of the output; the tests use the real
  inputs of `tests/support/claude-code-hook-payloads.ts`), `find-searched-functions.ts` (`findSearchedFunctions(map,
  names)` → the keys of `toFunctionKey`, S63a: the functions whose name, or whose last part after `.`, is a searched
  name; the same nodes as `findEditedFunctions`, in the order of the map), `report-search-impact.ts`
  (`reportSearchImpact({ map, names })` → `{ text, searchedFunctionCount }` or `{ problem }`, S63a: the first line
  `The functions of the map with the searched name <names> (the map at <7 characters>):` with the first 5 names, then
  `findFunctionImpact` → `formatFunctionImpact`; the lines of the map, no read of git; a commit that is not a full
  commit id is a problem), `claude-code-search-hook.ts` (S63a, the adapter on the hook after a search:
  `readClaudeCodeSearch(payload, isInRepo)` → `{ names }` or `undefined`; a `zod` schema checks the input; `Bash`: the
  searches of `findSearchCommands` of `agent-tool-calls`, not the reads; `Grep`: `tool_input.pattern` in
  `tool_input.path` or `cwd`; a name is a pattern that is a plain identifier (`^[A-Za-z_$][\w$]*$`), and `isInRepo` of
  the entry point accepts the folder and each path of the search; a path that the shell expands is refused; a failed
  call, another tool or event gives `undefined`; the tests use the real inputs `BASH_GREP_SEARCH_PAYLOAD`,
  `GREP_TOOL_SEARCH_PAYLOAD` and `BASH_GIT_LOG_PAYLOAD`), `find-test-command.ts` (S65: `findTestCommand(packageFile,
  testFiles)` → `npx vitest run <files>`, `npx jest <files>`, `node --test <files>` or `undefined`: the runner from
  `scripts.test` first, then from the names of the dependencies; another runner, no package file, no test file, more
  than 20 test files or a file with a control character gives no command; a file with another character than a letter,
  a digit, `.`, `/`, `_`, `-` or `@` goes in single quotes; `TestRunnerPackage`: its own plain type of the package
  file; `listImpactTestFiles`: `tests`, then `callerTests` of each impact, each file one time). The last line of the
  report of an edit and of a search is `run: <command>` (`formatTestCommandLine` of `report-edit-impact.ts`), after the
  text of `formatFunctionImpact`: the limit of 2,048 bytes does not cut it. It imports only `code-map-contract`; only the two adapters
  import `zod`, and only the adapter of the searches imports `agent-tool-calls`. The commands `impact`, `edit-hook` and
  `search-hook` of `bin/antatlas-viz.ts` call it (S59, S60a, S63a).
- `src/measure-agent-work/` — ◆ measures the work of a coding agent in a repo: the meter (S61b). `index.ts` is the only
  entrance (`readClaudeCodeSessions(logFolder, repoPath)` → `AgentSession[]`, in the order of the first task; a session
  without a task is not in the list; `countTaskWork`, `formatWorkReport`, S61c). No other feature imports it: the
  command `meter` of `bin/antatlas-viz.ts` gives the log folder (`findAgentLogFolders` of `watch-agent-searches`).
  `agent-session.ts` (the contract of a
  reader of a log: `AgentSession` (`id`, `isSubagent`: the log of a subagent, S61d, `tasks`, `repoCards`: `RepoCard`
  (`at`, `byteCount`), the repo cards of `session-hook`, S67c), `AgentTask` (`prompt`,
  `startedAt`, `apiCalls`: one prompt of the user and the API calls up to the next prompt), `ApiCall` (`messageId`,
  `model`, `at`, `folder`, `usage`, `toolCalls`, `hookReports`: the reports of `edit-hook` after its tool calls,
  S61d, `searchHookReports`: the reports of `search-hook`, S63b), `TokenUsage` (`input`, `cacheRead`, `cacheWrite5m`, `cacheWrite1h`, `output`), `ToolCall`),
  `read-claude-code-session.ts` (`readClaudeCodeSession(lines)`: a `zod` schema reads each line; one API call for each
  `message.id` of an `assistant` record, with the `tool_use` parts of all of its lines, not the model `<synthetic>`; a
  prompt is a `user` record with a string or a list of `text` parts only, not `isMeta`, not `isCompactSummary`, and not
  a text that starts with `<task-notification>`, `<local-command-stdout>`, `<local-command-caveat>` or
  `[Request interrupted by user`; a slash command is a prompt; a prompt without an API call gives no task, and an API
  call before the first prompt is in no task; a line that it cannot parse gives nothing; without
  `usage.cache_creation`, each cache write is a write for 5 minutes; a report of `edit-hook`, S61d: an `attachment`
  record of the type `hook_additional_context` with a `hookName` that starts with `PostToolUse:` and a text that
  starts with `The impact of the edit of `; it belongs to the API call with the tool call `toolUseID`; a report of
  `search-hook`, S63b: the same record with a text that starts with `The functions of the map with the searched name `;
  a repo card, S67c: the same record with the `hookName` `SessionStart` or `SessionStart:<source>` and a text that
  starts with the line `AntAtlas card of the repo` (its own copy of the mark), its time and its size in UTF-8; the
  tests use the real record `REPO_CARD_RECORD`),
  `list-claude-code-session-files.ts` (`listClaudeCodeSessionFiles(logFolder, repoPath)` → `{ path, isSubagent }[]`:
  the `*.jsonl` files at the top of `<logFolder>/<the repo path, each character that is not a letter or a digit
  becomes "-">`, by name, and after each one the logs of its subagents, `<session id>/subagents/agent-*.jsonl`, S61d;
  the log of a subagent is one more session, and its first prompt is the prompt of the agent; no project folder gives
  an empty list), `read-impact-report.ts` (`readImpactReport(text)`, S61d: the names of the reported functions and
  of their callers, the last part after a `.`, not `top-level code`, and `hasTests`: a block `tests N:`; it reads the
  format of S57b, and the tests use the real reports of `EDIT_HOOK_REPORTS`), `count-task-work.ts`
  (`countTaskWork(task, period)` →
  `TaskWork`, S61c: only the API calls with `at` at or after `since` and before `until`; the number and the estimated
  cost of the API calls, of the search-only calls (at least one tool call, and each one is `Read`, `Grep`, `Glob`, a
  `Bash` command where `findSearchCommands` finds a search or a read, or a `Bash` command that starts with
  `git diff|log|show|status|blame`, also after `cd <folder> &&`), of the edit calls (`Edit`, `MultiEdit`, `Write`,
  `NotebookEdit`) and of the test-run calls (`npm test`, `npx vitest`, `vitest run`, `scripts/gate.sh`); the cost of
  each kind of token; the search-only calls before the first edit; the cost: input × 1, cache read × 0.1, cache write
  for 5 min × 1.25, for 1 h × 2.0, output × 5.0, in the price of one input token; S61d: `hookReports`, and two counts
  of the misses after a report, only in the tool calls of the later API calls of the task in the period:
  `reportedNameSearches` (a `Grep`, or a search of `findSearchCommands` that is not a read, whose pattern has a
  reported name as a word) and `fullTestRunsAfterReport` (a part of a `Bash` command that is `npm test`,
  `npx vitest run` or `vitest run` with only options and redirections, after a report with `hasTests`; not the gate);
  `countRepoCardWork(session, period)` → `RepoCardWork[]`, S67c: each repo card with its time in the period, its
  later API calls in the period up to the next card of the session, and the cost: bytes / 4 × (1.25 + 0.1 × the later
  API calls)),
  `format-work-report.ts` (`formatWorkReport(sessionWorks)`, S61c: the plain text of the meter, as the baseline of
  the agent context plan (§1); only the tasks with an API call in the period, and the sessions with such a task;
  «Sessions: N (subagents: M)», S61d; the median and p90 (the nearest rank `ceil(0.9 × n)`) of the search-only calls
  before the first edit, only for the tasks with an edit; then «Hook reports: N (tasks with a report: M)», «Searches
  for a reported name: N» and «Full test runs after a report with tests: N», S61d; «Search hook reports: N (tasks with a report: M)»,
  S63b; the repo cards of the sessions in the report, S67c: «Repo cards: N (sessions with a card: M)», the median and
  the largest size, and the estimated cost as a part of the cost of the sessions with a card, or only «Repo cards:
  0»; the last block, S62e: «Tasks with a
  card / without a card: N / M», the median and p90 of the search-only calls before the first edit, the median of the
  API calls and of the estimated cost of a task, side by side, a group without a value shows `-`; without a task with a
  card, only «Tasks with a card: 0»). `has-feature-card.ts` (`hasFeatureCard(prompt)`, S62e: a line of the prompt is
  the first line of a card, `AntAtlas card of the feature «…»`, and the next line starts with `Path: `; the meter keeps
  its own copy of the mark, and a test gives it the output of `formatFeatureCard`; `countTaskWork` gives `hasCard` only
  to the task whose prompt holds the card).
  The format of the log is not a contract of Claude Code: the
  tests use the builders of `tests/support/agent-log-lines.ts`. It imports only `agent-tool-calls`, `zod` and the
  modules of Node.
- `src/make-feature-card/` — ◆ makes the card of a feature: what a coding agent must know about one feature before a
  task (S62a). `index.ts` is the only entrance. `collect-feature-card.ts` (`collectFeatureCard(map, featureId)` →
  `FeatureCard`, or `undefined` for an unknown feature id; it reads only the map: `path` (the names of the features
  from the top feature down to the feature, through `parent`; the last name is the feature), `description`, `isStale`;
  `ownFunctions`: the functions with code of the feature itself, without the features below it, one for each key of
  `toFunctionKey`, in the order of the tree, with `endLine`; `subFeatures`: the names of the features just below it;
  `callers` (`OutsideCaller`): the calls of the own functions (`findFunctionCallers`) whose feature (`findCallFeature`)
  is another feature, not the feature and not a feature below it; a call from code in no feature is not in the list;
  each pair of a caller and a called function one time; the top-level code of a file has `isTopLevelCode`;
  `sharedCode`: the functions with code of `sharedNodes` of `findFeatureBranch` with the nodes of the features below
  it as `excludedNodes`, in the order of the tree; `tests`: the test files that call the own functions
  (`findFunctionTests`); `change` and `changedFunctions` of the feature). `index.ts`: `makeFeatureCard(map,
  featureId, readDiffParts)` → the short text of the card, or `undefined` for an unknown feature id (S62b): the stored
  map with its `commit`, and the reader of git that the entry point gives (`DiffPartsReader`). `find-current-lines.ts`
  (`findCurrentLines(map, card, readDiffParts)` → `CurrentLines`, S62b: the current lines of the own functions, of the
  callers that are functions and of the shared code, by the key of `toFunctionKey`; it finds the nodes with
  `listFunctionsByFile`, reads git one time for each file in the order of the card, and gives the nodes to
  `shiftFunctionRanges`; a function without a current range has `isFirstLineChanged`; git that cannot read one file
  gives the lines of the map for the whole card (`map-commit`); a commit of the map that is not a full commit id is not
  read and not shown (`map-unknown-commit`)). `format-feature-card.ts` (`formatFeatureCard(card, currentLines)`, S62b:
  plain text, at most 8,192 bytes in UTF-8; the first line `AntAtlas card of the feature «<name>»` is the mark that the
  meter finds (S62e); then `Path:`, `Description:` (at most 600 characters; `(no description)`; `(older than the
  code)`), `Lines:` (`in the working tree`, `at the commit <7 characters> of the map (git cannot read the diff)` or
  `of the map (its commit is not a full commit id)`), and the lists `Own functions N:` (`name file:line-endLine`),
  `Sub-features N:`, `Called by other features N:` (`caller file:line → function (feature «…»)`, `top-level code of
  file`), `Shared code N:`, `Tests N:` (`file (type)`) and, only with a mark, `Not reviewed: <change>, N changed
  functions:`; an empty list keeps its head with 0; each text of the map goes through `toOneLineValue`. The limit in
  steps: the full text; the lists after the own functions by name only, at most 20 items each; each list at most 5
  items, the own functions too; a cut of the last lines with «and N more lines (the limit of 8192 bytes)»).
  `find-features-by-name.ts` (`findFeaturesByName(map, nameOrId)` → `FoundFeature[]`, S62c: the feature whose `id` is
  the value; when no id is the value, each feature whose `name` is the value exactly, in the order of the map; each one
  with its `id` and `path` (`findFeaturePath` of `collect-feature-card.ts`, the same path as the card)).
  `make-shown-feature-card.ts` (`makeShownFeatureCard({ map, commit, entries, featureId, readDiffParts })` →
  `{ text }` or `{ problem, isMapChanged }`, S62d: the card of the feature of the panel of the page; no stored map,
  another commit or other entry files (`isSameFileList`, `listMapEntries`) → `isMapChanged: true`; an unknown feature →
  `isMapChanged: false`; else the text of `makeFeatureCard`; a pure function: the caller reads the stored map). The
  command `card` (S62c) calls `findFeaturesByName` and `makeFeatureCard`; the server of the page calls
  `makeShownFeatureCard` through the entry point (S62d). It imports only `code-map-contract`, and no package.
- `src/install-agent-hooks/` — ◆ installs the hooks of antatlas for Claude Code in a repo (S66). `index.ts` is the only
  entrance (`installAgentHooks(repoPath, toolPath)`, `uninstallAgentHooks(repoPath)` → `{ changes, isChanged }`:
  they read and write `.claude/settings.local.json` only through `repo-files.ts`; `removeRepoFile` and
  `removeEmptyRepoFolder` are there since S66). The kinds (S67a): `edit-hook` and `search-hook` in `PostToolUse`,
  `session-hook` in `SessionStart` (`HOOK_EVENTS`). `agent-hook-settings-schema.ts` (`parseSettingsText`: a JSON
  object, and a `zod` schema checks only `hooks.PostToolUse` and `hooks.SessionStart`; the code changes the value of `JSON.parse`, so the keys keep their
  order; `formatSettingsText`: `JSON.stringify` with the indentation (2 spaces by default, 4 spaces or a tab from the
  file) and the line ends of the old text, and its line end at the end of the file), `make-agent-hook.ts`
  (`makeAgentHookGroup`: the group of a kind, the path of the tool in single quotes; `findAgentHookKind`: a hook of
  antatlas is a command with `antatlas-viz.ts` and the word `edit-hook`, `search-hook` or `session-hook`),
  `add-agent-hooks.ts`
  (`addAgentHooks`: a pure function, text → `{ text, changes }`; exactly the current hook: no change; else the hooks of
  the kind go away and the current group goes at the place of the first one, or at the end; a kind that the shared
  settings `.claude/settings.json` have: `in-shared-settings`, not added), `remove-agent-hooks.ts`
  (`removeAgentHooks`: a group, the list of an event and `hooks` go away only when the removal made them empty; `{}` →
  the text `undefined`, the file goes away), `format-hook-changes.ts` (`formatHookChanges`: the path of the file, one
  line for each change with its event, «No change»). `find-hooks-in-settings-files.ts` (`findHooksInSettingsFiles`;
  `index.ts` gives `findInstalledAgentHooks(repoPath)` for `.claude/settings.json`, then `.claude/settings.local.json`,
  S67b: each hook of antatlas with its kind, event, settings file and matcher; a file that exists but cannot be read
  or parsed gives a problem, not an error). It imports only `analysed-repo` (`repo-files.ts`) and `zod`.
- `src/make-repo-card/` — ◆ makes the card of the repo: what a coding agent must know about the repo at the start of a
  session (S67a). `index.ts` is the only entrance. `make-repo-card.ts` (`makeRepoCard({ map, commitDate,
  uncommittedFiles, repoPath, toolPath })` → the text, a pure function: plain text, at most 4,096 bytes in UTF-8; the
  first line `AntAtlas card of the repo` (`REPO_CARD_MARK`) is the mark for the meter (S67b); then `Map: <7
  characters> of <branch>, <date>`, `Top features N:` (each feature without `parent`, in the order of the map, with the
  first sentence of its description (`findFirstSentence` of `code-map-contract`, at most 200 characters),
  `(no description)` and `(older than the code)`), `Uncommitted files on the map N:` (each uncommitted file that is the
  file of a node of the tree or of `unreached`, the first 10, then «and N more»), the line of the hooks, and the
  command of `card` with the paths in single quotes; each text of the map goes through `toOneLineValue`; the limit in
  steps: the full text, the top features by name only, a cut of the last lines with «and N more lines (the limit of
  4096 bytes)»). `claude-code-session-hook.ts` (the adapter on the hook `SessionStart`: `readClaudeCodeSessionStart`
  → `{ source }` only for `startup`, `clear` and `compact`, a `zod` schema checks the input, the tests use the real
  input `SESSION_START_PAYLOAD`; `writeSessionStartOutput`). It imports only `code-map-contract`; only the adapter
  imports `zod`. The command `session-hook` of `bin/antatlas-viz.ts` calls it.
- `src/show-code-map/` — ◆ shows the map in the browser. `index.ts` (`startServer`: binds
  127.0.0.1, gives the stored map; without one, it builds the map of the working tree in memory;
  it starts the observers that the entry point gives, and its `close` stops the observers and the
  streams of the pages).
  - `http-server/` — Hono: `create-routes.ts` (routes: `GET /api/map`, `GET /api/map/status`,
    `POST /api/map/build`, `POST /api/features/review`, `POST /api/features/review-all` (S33),
    `GET /api/features/changes` (S50: `featureId`, `commit`, each of `entries`; 400 for a commit that
    is not a commit id, 409 for another map, 404 for an unknown feature),
    `GET /api/features/card` (S62d: the same query and the same errors as `GET /api/features/changes`, as JSON; the
    card in `text/plain; charset=utf-8`, without a line end at the end: `readFeatureCard` of the entry point),
    `GET /api/agent-context` (S67b: `AgentContextSchema`, `readAgentContext` of the entry point; an error gives 500),
    `GET /api/map/events` (server-sent events:
    the changes of the code), `GET /api/agent-searches/events` (server-sent events
    `agent-search`: the searches of the agents, S31a), the static page), `share-code-changes.ts`
    (one observer for all of the open pages; `queueCodeChanges`: one write at a time for each page,
    and one event for the changes during a write), `share-agent-searches.ts` (each search to each
    page, in its order; at most 100 events wait for a page that does not read), `host-guard.ts` (refuses a Host that is not local),
    `origin-guard.ts` (accepts a POST only from the page of its own Host; the proxy of Vite keeps
    the Host: `changeOrigin: false`). The built page: each HTML page has `Cache-Control: no-cache` (fix of S53).
  - `web-page/` — React, React Flow (`@xyflow/react`) draws the map, ELK (`elkjs`) computes the
    layout of «Classic». Two themes (S55): «Feature tree» (the default: the features as a metro map, S37a) and
    «Classic» (the tree of the code). `data-theme="feature-tree"` on `<html>` gives «Feature tree» its colors, and
    `metroView` of `App.tsx` keeps its open lines and branches. The cards of S29b went away in S55.
    `map-view/`: `store-theme-choice.ts` (`readThemeChoice`, `storeThemeChoice`: the choice in
    `localStorage`, one for each browser, host and port; «Feature tree» without a stored «Classic», also for the
    values `experimental` and `feature-tree` from before S55, and when the storage fails),
    `ThemeSwitch.tsx` (the radio group «Theme» of the header), `store-live-changes-choice.ts` and
    `LiveChangesSwitch.tsx` (the switch «Live changes» of the header, S30: on by default, the choice
    in `localStorage`; off hides each «✎ edited» and the amber pulse), `list-feature-tags.ts`
    (`listFeatureTags`: the marks of a feature as words, also for the size of a station; `formatActionCount`,
    `measureTagWidth`; `findFirstSentence` is in `code-map-contract` since S67a), `layout-metro-map.ts` (S37a:
    `layoutMetroMap`: the hub (`APP_CARD_ID`), a line for each top feature with actions, its stations and
    interchanges, one line for the top features without actions, and the pipes, without ELK; no pipe
    crosses a pipe or a label; `findPipeRoute`: the pipes from the hub to a station;
    `findFirstOpenStations`: each line, and the branches above a mark; `MeasureText`: the measure of a
    name, `measure-text-width.ts` is the canvas of the browser), `MetroMapView.tsx` (the
    stations and the pipes at the zoom 1; a station that the panel covers moves next to it),
    `use-feature-view.ts` (`useFeatureView`: the first view, the place of the clicked item and the
    fit requests of the view), `move-next-to-panel.ts` and `measure-panel.ts` (the panel does not
    cover a clicked or a found item),
    `FeatureTooltip.tsx`, `use-hovered-feature.ts` and `place-feature-tooltip.ts` (S38: the tooltip
    with the path, the marks and the description of a feature, on the canvas of each theme: after
    300 ms of the pointer, or with the keyboard focus; the pointer can go to it and select its text; a
    click, a move or a new size of the map and Escape hide it; it is at the first side of its node
    that covers no other node and not the panel, above in «Classic», next to the station in «Feature
    tree»; the feature of the open panel has none; a text that is too high for the map gets a wider
    tooltip; not in the lists of a narrow screen),
    `list-metro-rows.ts` and `MetroMapList.tsx` («Feature tree» at 640 px or less,
    S37b: a list with the pipes and the symbols of the stations at the left), `use-list-scroll.ts`
    (the list scrolls to the selected feature; `--panel-height` of `FeaturePanel.tsx` is the space
    that it keeps for the panel), `StationSymbol.tsx`, `FeatureTags.tsx` (the marks
    as words), `use-media-query.ts`, `layout-tree.ts` (the boxes: the label, the classes, the text for a screen
    reader, and the words «new code» and «changed code» next to their colors; `hideEditedMarks`:
    «Live changes» off removes «✎ edited» from the boxes before the next layout of ELK), `fetch-map.ts` (`GET /api/map`), `list-features.ts` (the
    feature list and its search), `nest-feature-parts.ts` (one box for each feature: the page
    moves the parts of a feature below its box; the map does not change; `findNestedFeatureBranch`:
    the code and the shared code of a feature come from the map, the path to it from the page), `add-unreached-branch.ts`
    (`addUnreachedBranch`, S40c: the branch «Not reached» of «Classic», the last one below the root: the
    folders, the files and the functions of `unreached`; a `PageNode` of the kind `group` is only on the
    page, and the lines from and to it are dashed: not calls; the groups are closed when the map opens, and
    the measure of a large map does not count them; «Feature tree» and its list have one card with
    the number of the functions: it opens the branch in «Classic»), `collapse-branches.ts` (the
    visible tree when the user collapses branches), `MapView.tsx` (no drag, no delete and no focus
    on the links: Tab goes from box to box, S29a; after «Show the code», the box of the feature gets
    the focus), `FeatureSearch.tsx` (the search field with the dropdown tree of the features:
    the groups, the keys `→`/`←` without a query, the panel of the active feature; `markRequest`:
    a count of the header opens it with only the features with one mark), `group-features.ts`
    (`groupFeatures`: the visible lines of the tree by `parent`, S27; a query opens each group with
    a match and shows the groups above a match as context; a mark (`FeatureMark`: `new`,
    `changed`, `edited`) shows only the marked features; `countMarks`; `filterFeatures` finds the
    path, the node name and the file; `listFeatureGroups`: the features with features below them, for «Expand all»;
    `findGroupsAbove`: the features above the selected features), `FeatureMarkButtons.tsx` (the counts of the marks in the
    header: «● 1 new», «● 2 changed», «✎ 5 edited», and «✓ Mark all as viewed»: one click removes
    each mark `new` and `changed`, S33; «✎ edited» stays), `MapLegend.tsx` (the button «Legend» and the
    dialog that tells each sign of the map in the current theme, S29a; without the signs of the
    uncommitted changes while «Live changes» is off),
    `TestCoverageDialog.tsx` (S45: the button «Test coverage · 64%» of the header and its dialog: the total, and a
    line for each type of the tests with its number of test files, its functions and its percent; a line opens the
    list of its test files, closed first, S46), `count-covered-functions.ts` (`countCoveredFunctions`, S44: the part of the functions with code that run in
    a test: also the code below the functions that a test calls, with the functions that the code only names; no test
    runs; `countTestCoverage`, S45: the total and each type; a function can run in more than one type), `add-feature-tests.ts` (`addFeatureTests`: a function belongs to its nearest feature;
    the tests of each feature with the functions that they call, the number of the test files below it, S43a, and
    `testCount`: the test files of the feature and of the features below it, each file one time, S49; `TEST_SIGN`: the
    sign «☑» of the tests, S49; `findTestNames`: the test files on the box of a function in «Classic»:
    «☑ log-in.test.ts»; `listFeatureTags` gives the tag «☑ 4 tests», and «Classic» has the same line),
    `count-file-tests.ts` (`countFileTests`, S49: the number of the test files that call the functions of each file
    themselves; the lists of the files of the panel show it: «☑ 5 tests»),
    `explain-feature-modules.ts` (`explainFeatureModules`, S51: why each module is in the selected feature: «its
    code» (its functions in the file), «calls» (the functions of the file that it runs as shared code) and «through»
    (the features just below it); the panel and the dialog of the changes show it),
    `split-feature-modules.ts` (`splitFeatureModules`, S47: the files of a feature in two lists: the ones that only
    this feature, with the features below it, includes, and the other files that it uses. A file with code of other
    code, or with a function that other code calls directly, is an other file; a call of the feature itself does not
    count. A function without code (`isAbstract`) is not code of the feature (qa of S47). It reads the calls of the map,
    not the imports),
    `FeaturePanel.tsx` (the name, the description, the tests (S43a) and the files (S47) of the selected feature; the two
    lists of the files keep their open state from feature to feature (qa of S47); «Close» and Escape close it; at the bottom of a narrow screen; «Show the code» opens «Classic» with the
    same feature; the line of the mark tells the number of the changed functions since the last view, S52, and
    «Mark as viewed» is below it; a feature with its own mark `changed` has «Show the changes» next to it: it opens
    and closes the panel «Changes», S54; «Copy for the agent» in the two themes, S62d: `App.tsx` gives `onCopyCard`
    with the shown map and the id of the selected feature, and a map without a commit has no button; «Copying…» and
    disabled during the request, then «Copied» for 2 s; a failure: «Cannot copy: <the message>» with `role="status"`
    for 4 s), `copy-feature-card.ts` (`copyFeatureCard(cardText, pageClipboard)`, S62d: in the click handler, before
    the text comes: `navigator.clipboard.write` with a `ClipboardItem` of `text/plain` whose Blob comes later, so that
    the browser keeps the user gesture; without `ClipboardItem`, `writeText` after the request; a failed request gives
    the message of the server; `readPageClipboard`: the clipboard of the page, with its own small types, because the
    tests run in Node), `request-feature-card.ts` (`requestFeatureCard`: `GET /api/features/card`, S62d),
    `AgentContextView.tsx` (S67b: the panel «Agent context», «What AntAtlas sends to the agent»: the header button
    «Agent context» after «Test coverage» opens it in the frame of the panel «Changes» (`.feature-changes-view`); only
    one of the two is open; the focus goes to its heading; «Close» and Escape close it first, and the focus returns to
    the button; four blocks with «When», «Form», «Hook» and «Size»: the card of the repo, the card of the selected
    feature (`requestFeatureCard`), the report after an edit and after a search (only the rule); it loads again on each
    event of `GET /api/map/events`, and a failed update keeps the old texts), `describe-agent-context.ts`
    (`describeHookTime`: the words of a matcher; `SETUP_MATCHERS`: the matchers of `setup` for a hook that is off, a
    test compares them; `findHookStatus`, `countHooksOn`, `describeTextSize`: bytes and ≈ tokens = bytes / 4),
    `request-agent-context.ts` (`requestAgentContext`: `GET /api/agent-context`, S67b),
    `FeatureChangesView.tsx` (S53: the panel «Changes» at the right of the map; only a feature with its own mark
    `changed` has it, and «Show the changes» of `FeaturePanel` opens it, S54:
    «Changed modules» (each changed file with its changed functions), then the changed code of each changed function
    of the feature and of the marked features below it, as the diff of an editor: the old and the new line numbers,
    `ins` and `del` lines in green and red, the colors of the code (`prism-react-renderer`, the themes `vsLight` and
    `vsDark`); 200 lines, then «Show all N lines»; «Affected»: the features that call the changed functions, a click
    selects one; «No change since your last view.»; «Close», a new selection of a feature, «Mark as viewed» and a new
    map without the mark `changed` of the feature (a review on another page, qa of S54) close it; on a narrow screen
    it is above the panel of the feature), `find-affected-features.ts` (`findAffectedFeatures`, on the calls of `findFunctionCallers` and the rule `findCallFeature`),
    `describe-feature-changes.ts` (the texts of the mark and of the panel «Changes», `canShowChanges` (S54), `listChangedModules`,
    `numberDiffLines`, `cutDiffParts`, `findCodeLanguage`), `request-feature-changes.ts` (`GET /api/features/changes`),
    `decide-map-update.ts` (`decideMapUpdate`: the page starts the update of an old map itself,
    when it opens and when the user returns to it; it waits when a blocker stops the update, or
    when HEAD is not at the commit of a current map; it shows a newer map that another page or
    `build` stored),
    `MapUpdateBar.tsx` (the progress of the update, its result, or why it waits; no button),
    `request-map-update.ts` (`GET /api/map/status`, `POST /api/map/build`; the server runs one
    update at a time, and a page that opens during it gets its result),
    `request-feature-review.ts` (`POST /api/features/review`: the button «Mark as viewed» of `FeaturePanel`;
    `POST /api/features/review-all` with the ids of the marked features: the button «Mark all as
    viewed» of the header),
    `use-stored-map.ts` (`useStoredMap`, S26: the requests of the map and of its status for `App.tsx`:
    the first load, the update of an old map, the events of the server and the return of the user;
    it gives each map to the page in the correct order, and `App.tsx` keeps only the view; the
    number of the features that wait for a split: the title shows «⚠ N features wait for a split»,
    S36; the warnings are at the start of the small line of the title, qa of S36),
    `listen-to-code-changes.ts` (`EventSource` on `GET /api/map/events`: on each change, and when
    the connection opens, the page checks the map at once; on `map-change`, and when the
    connection opens again, it reads the map again; during an update, it reads the status in a
    request of its own for the marks «✎ edited now»), `find-map-difference.ts` (`findMapDifference`:
    a map with the same tree and another commit, other texts or other marks of the features, or another
    `unreached` (a commit of the migrations), keeps the view and the selected feature), `find-edited-features.ts` (`findEditedFeatures`: the features whose
    `modules` have a file of `changedFiles` of the status; the box, the search, the panel and the
    header show «✎ edited»; the map does not change, S23b; `markEditedFeatures`: the marks only
    while «Live changes» is on, S30; `findOutsideEdits`, S39a: a changed file that is in no feature marks the
    top features with files of its folder, or «Not reached» without them; only a file with an extension of
    the map; the panel and the tooltip name it «in no feature»; an amber glow pulses around the box, the station and the line of
    the list, and stays without the pulse with `prefers-reduced-motion`),
    `find-search-lights.ts` (S31b: the violet light of the searches of the agents; a search pulses
    for its real time, then its files with a match keep a trace that fades in 5 steps of 2 s;
    a folder that the command names does not light its files: only the named files and the files
    with a match; `now` is an argument), `find-searched-features.ts` (the light of each feature and each box; a
    class after the layout, ELK does not compute the layout again), `use-agent-searches.ts` (only
    while «Live changes» is on), `listen-to-agent-searches.ts` (`EventSource` on
    `GET /api/agent-searches/events`), `AgentSearchStatus.tsx` (the line of the last search or
    read at the top of the map; a read has a turquoise light with the times of a search, and a search wins
    over a read of the same brightness, S39b), `find-changed-branches.ts`
    (`findChangedBranches`: the green nodes of new code, the blue nodes of changed code that
    existed, and the branches that the page opens, S24, S25: the nodes of the `changedModules` of a
    marked feature, in its own branch (without the branches of the features below it, which have
    their own marks) and in its shared code; a file of `newModules` is green, another changed file
    is blue, a file that did not change has no color; without the list, the full branch is green for
    `new` and blue for `changed`; a node with the two colors is blue; `findNewlyMarkedFeatures`: on
    a map with the same tree, the features with a new mark open their full branches again).
- `src/code-map-contract/` — shared: the shape of the map and the rules to read it. The server, the
  page and the AI agent read it. `code-map-schema.ts`: the `zod` schema: a nested tree, and next to it the
  list `features` (S15). A feature has `nodes` (the feature node, then its parts: the calls of the
  parent into the module that the feature node loads), `parent` (the nearest feature above, also
  through the parts), `modules`, and in a stored map `isStale` and `change` (`new` or `changed`:
  the user did not review it) with `changedModules` (the changed files of a marked feature; absent:
  each module counts), `newModules` (the files of `changedModules` that did not exist at the last
  review, S25), `changedSince` (the commit of the last view, S50; only with `changedModules`) and
  `changedFunctions` (the changed functions of the feature itself: file, name, line, S52). A node of a function has
  `endLine`, its last line (S52). A map with more than one entry file has `entries` and the root `repo`;
  `listMapEntries` gives the entry files of each map, also of an old one, and `isSameFileList`
  compares two lists of them (S28b). `unreached` has the functions that no code of the tree reaches, by
  file: they are in no feature, and the marks of the tree and the features do not point to them (S40b).
  `tests` has the test files: the file, the type (`unit`, `integration`, `e2e`) and the ids of the nodes
  of the functions that it calls, without the code of the test (S42a).
  A node of the
  tree has no feature. A node of a function without
  code (an interface member, an abstract method) has `isAbstract`: it is never a feature. `find-feature-branch.ts`
  (`indexNodes`, `findFeatureBranch`, `findFeatureNodes`, `listFeatureModules`, `findFeaturesBelow`: the index of the
  nodes of a tree, made one time for all of the features; the branch of a feature, also without the
  nodes of the features below it; only the nodes of a feature, without the shared code; the modules that it touches;
  the features below a feature). The
  page highlights the branch with it, and the build of the map counts the `modules`. No `node:`
  modules: the page uses this folder. `map-update-status-schema.ts`: the status of the stored map
  (the reasons for an update, what stops it now, `isUpdating`: the server runs an update,
  `changedFiles`: the project files with uncommitted changes, without the tests (S42a), and `waitingSplitCount`: the features
  that wait for a split; it is not a reason for an update, S36).
  `feature-changes-schema.ts`: the answer of `GET /api/features/changes` (S50, S53): the groups of the
  selected feature and of the marked features below it; each changed function (`FunctionChange`) with the state
  of its file (`added`, `modified`, `removed`, `unchanged`) and its parts of `git diff` (the first lines, the
  line of git above the part, the lines), or the changed files of a mark of the rule by file; `problem`
  (`last-view-unknown`, `commit-unknown`); `CommitIdSchema`. `find-function-at-line.ts` (S52, S53:
  `listFunctionsByFile`, `findInnermostFunctions`, `toFunctionKey`: the function that holds a line; the key has the
  file, the first line and the name, because two functions can start on the same line, qa of S53).
  `shift-function-ranges.ts` (`shiftFunctionRanges`, S58a: the current `line` and `endLine` of each function of a file
  from the parts of the diff (`DiffPartRange`) between the commit of the map and the working tree; each result keeps
  its node of the map, and thus the key of the map. A part above moves the two lines, a part inside moves the last
  line; a part that covers the first line and has new lines keeps the function (an edit of the signature); a removal
  of the first line without new lines gives no current range; `DiffPartsReader`, S62b: the type of the reader of the
  parts of the diff of one file from the commit of the map, which the entry point gives to `report-function-impact`
  and `make-feature-card`). `to-one-line-value.ts` (S62b, from `format-function-impact.ts` of S57b: the shared text
  rules of the report of an edit and of the card; `toOneLineValue(value, maxLength = 100)`: a value of the map on one
  line, a control character, a control of the text direction, U+2028 and U+2029 become a space, a longer value gets
  «…»; `listFirstItems(items, formatItem, maxItems = 5)`: the first items, then «and N more»).
  `find-first-sentence.ts` (`findFirstSentence`, S67a, from `list-feature-tags.ts` of the page: the first sentence of a
  description; the page and the card of the repo use it).
  `agent-context-schema.ts` (S67b: the answer of `GET /api/agent-context`: `repoCard` (`{ text }` or `{ problem }`),
  `hooks` (kind, event, settings file, matcher), `settingsProblems`, `setupCommand`, `buildCommand`).
  `find-node-features.ts` (`findNodeFeatures`, S56a: the feature of each node: the feature whose own nodes, without
  the features below it, hold the node; the panel «Changes» of the page uses it; `findCallFeature`, S57a: the one rule
  for the feature of a call: a `repeat` or a `recursion` node has its own feature, an expanded node has the feature of
  its caller; `findAffectedFeatures` and `report-function-impact` use it).
  `find-function-callers.ts` (`findFunctionCallers`, S56b: each call of the functions with a set of keys of
  `toFunctionKey`, in the order of the tree, in one pass: the node of the function (the expanded node, a `repeat` or a
  `recursion` node) and its parent, the caller; a caller can be the top-level code of a file, and a node of a file is
  never a call; a reference without a call (S40a) is a call on the map; only the nodes of the index that it gets: no
  `unreached`; `findAffectedFeatures` of the page uses it). `find-function-tests.ts` (`findFunctionTests`, S56b: the
  test files of `tests` of the map that call one of the nodes, in the order of the map; the nodes without a mark; a
  map without `tests` gives an empty list).
  `code-change-events.ts`: the names of the events of `GET /api/map/events` (`map-change`,
  `code-change`). `agent-search-event-schema.ts`: an event of `GET /api/agent-searches/events`
  (`id`, `agent`, `phase`, `kind`: `read`, absent for a search (S39b), `startedAt`, `endedAt`,
  `summary`, `files`, `folders`; no output of a
  command). `mark-stale-features.ts` (`markStaleFeatures`:
  `isStale` on a feature whose description is older than its code; `build` and the namer use it.
  `findFeatureAnchors`: the anchor of a feature from one build to the next: the file and the name
  of its node, and the line when another node has the same file and name. `matchEarlierFeatures`:
  the feature of the earlier map, by the anchor or by the file, the name and the nearest line;
  `findNodeAnchors`: the same anchor for a node without a feature).
  `find-features-to-split.ts` (`findFeaturesToSplit`, S32, S34: a feature with 10 functions of its
  own or more (`countOwnFunctions`: the functions with code of its branch without the branches of
  the features below it; no load of a file, no mark, no `isAbstract`), at each depth; the namer
  splits it, and `updateMap` runs the namer for it). `find-empty-load-features.ts`
  (`findEmptyLoadFeatures`, S35: a feature on a load with no parts and no function of its own,
  and the main call into its module: a call of a function of the file from another file, in the
  code of the feature above (its branch without the features below it; at the top, the code
  outside each feature), not a feature, with the largest branch).
- `src/analysed-repo/` — shared: the files of the analysed repo and its feature file.
  `repo-files.ts` is the only code that reads and writes the files of the repo (`isFileInRepo`,
  `readRepoFile`, `writeRepoFile`, `readModifiedTime`, `listRepoFiles`: only a regular file that is really inside the
  repo; a write replaces the file in one step, keeps its permissions (qa of S66) and can keep its modified time). `map-file.ts`: the stored map `.antatlas/map.json`
  (the map of `/api/map` with `branch` and `commit`). The feature file `.antatlas/features.json` (what a person, an AI
  agent or the namer tells about the code, and its anchor): `feature-file-schema.ts` (the `zod`
  contract), `find-named-feature-node.ts` (`findNamedFeatureNode`: the node of an entry of the feature
  file, by `file`, `function` and `line`), `feature-file.ts` (reads and writes it through
  `repo-files.ts`). `package-file.ts` (S65): `readPackageFile(repoPath)` → the parts of `package.json` at the repo
  root that tell the test runner (`scripts.test`, `dependencies`, `devDependencies`), `undefined` without the file, an
  error for a file that is not JSON or has a wrong shape; the commands `impact`, `edit-hook` and `search-hook` give it
  to the report, and a package file that cannot be read removes only the line `run:`. In this repo, git keeps the
  feature file, but not the stored map.
- `src/agent-tool-calls/` — shared: the tool calls of the agents (S61a). `watch-agent-searches` and the meter
  (S61c–S61d) and the adapter of the search hook of `report-function-impact` (S63a) use it. No `index.ts`, as the other shared folders. Only
  `code-map-contract` and the modules of Node. `find-search-commands.ts` (`SearchCommand`: one search or one read of a
  shell command or of a tool of the agent; `findSearchCommands`: the searches and the reads of a shell command;
  `isExpandedWord`, `summarizeSearch`, `summarizeRead`; the reads: `cat`, `head`, `tail` and `sed -n` with a file and
  without an output into a file, `isRead`; the search programs: `grep`, `rg`, `git grep`, `ag`, `ack`, `find`, `fd`;
  the quotes, the escapes, the redirections, the here-documents (only at a `<<` outside the quotes) and each `cd`
  (until the end of its subshell); a filter of a pipe without a path and a folder with a variable are not searches).
- `tests/` — Vitest, Node environment. `tests/fixtures/sample-app/` (TypeScript),
  `tests/fixtures/sample-js/` (CommonJS, an Express shape), `tests/fixtures/ts-cases/` (edge cases:
  classes, string keys, imports of types only), `tests/fixtures/react-app/` (a React page: JSX) and
  `tests/fixtures/server-and-page/` (a CLI and a page with shared code: two entry files; the test
  writes its `web/index.html` into a copy)
  are small repos for the engine tests; the root
  `tsconfig.json` excludes `tests/fixtures`. `tests/cc-api.test.ts` reads the private repo
  `cc_api` from `CC_API_REPO` (default `~/dev/antatlas/cc_api`) and skips when it does not exist.

## Conventions

- Tests: `tests/**/*.test.ts` — QA writes new files here.
  A test tree writes the feature of a node next to the node; `tests/support/feature-tree.ts` makes
  the list `features` from it.
- Node 26 runs the Node-side `.ts` files directly (type stripping): no build step for them. Use
  only erasable TypeScript syntax (no `enum`, no parameter properties) and import relative files
  with the `.ts` extension.
- Change a file of `src/`, `bin/` or `tests/` only with `Edit`, `MultiEdit` or `Write`, not with a shell command:
  the hook of S60b sees only these tools (S61d).
- The server binds 127.0.0.1 only, and every route goes through the Host guard.
- Validate every boundary with a `zod` schema: the map in `src/code-map-contract/code-map-schema.ts`, the feature file
  in `src/analysed-repo/feature-file-schema.ts`.
- To add a language: write an adapter in `src/build-code-map/read-call-graph/languages/<language>/`
  that implements `Language`, and add it to `src/build-code-map/read-call-graph/languages/index.ts`.
  The adapter imports only `read-call-graph/language.ts` and `src/analysed-repo/repo-files.ts`. Do
  not change the walk, the schema or the page for it.
- Module boundaries: `tests/architecture.test.ts` holds the import rules of each folder of `src/`
  and of the steps inside `build-code-map/` (`docs/PLAN.md` → S11, S14, S16). A new folder of
  `src/` needs a rule there. A new file goes into the folder of its feature; code that two features
  use goes into a shared folder; code that only one feature needs stays in that feature.
- `typescript` is pinned (the engine uses its unstable API). Change it only when
  `tests/typescript-calls.test.ts` passes.
- Names: a function starts with a verb (`findFeatureBranch`), a boolean is a question (`isBranch`,
  `hasOnlyTypes`), an event handler starts with `on` (`onFeatureSelect`). Use full words; only
  `id`, `url`, `http`, `db`, `api`, `io` are short. In the names of the code, `entry` is only the
  entry file; the type of an entry of the feature file is `NamedFeature`, and its variables are
  `namedFeature`. The text (comments, test titles, messages) can say "an entry of the feature
  file". The fields of `/api/map` and `.antatlas/features.json` do not change with a rename: they
  are the data of the users.
- File names tell what the module does. A file with logic has the verb name of its main function
  (`find-long-sentences.ts` → `findLongSentences`). A contract or a schema has a noun name with
  its role (`code-map-schema.ts`, `language-model.ts`). An adapter has the name of the technology
  and of its contract (`claude-code-language-model.ts`). A React component has its own name
  (`MapView.tsx`). The usual entrances keep their names: `index.ts`, `main.tsx`, `App.tsx`. A test
  file has the name of the module that it tests (`tests/layout-tree.test.ts`).
- Design: SOLID at solo scale — one responsibility for each module; external services, the clock
  and random values behind small interfaces; no abstraction without a second case or a test need.

## Workflow

Solo loop: the owner designs and writes the plan; bare `/solo` picks the next stage. Before each
stage, show «What I will do» and wait for «go» — no option menus. Commit per stage:
`stage(Sxx): <title>` with trailer `Solo-Stage: Sxx`. New ideas go to `docs/PLAN.md` → Later, not
into the current stage. Write docs, commit messages and code comments in ASD-STE100 Simplified
Technical English. Never edit a test locked by QA (`.git/solo-qa/`); never bypass the pre-commit
hook without the owner's OK.
