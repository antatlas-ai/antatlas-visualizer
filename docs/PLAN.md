# antatlas-visualizer — plan

The owner's plan. The owner gives the details of each stage when it starts.

> **S39a–S39b**
>
> - **Goal** — The live view shows the work that it does not show now.
> - **Context** — The read of a file by an agent is not visible. A new file without imports goes into
>   no feature.
> - **Tasks**
>   1. Show the read of a file by an agent.
>   2. Fix the new file without imports that goes into no feature.

> **S40a–S40c**
>
> - **Goal** — The map shows all of the functions of the repo.
> - **Context** — The map does not show some functions now.
> - **Tasks**
>   1. Tell how to fix this.

> **S41–S42**
>
> - **Goal** — The map shows the code of the product without the code of the tests, and a separate list
>   on the map shows the tests.
> - **Context** — «Not reached» shows 455 functions. They are there because the search goes into the tests.
> - **Tasks**
>   1. Make a list of exclusions (the owner calls it «whitelist»). Put the tests in it: the search for the
>      map does not go into the folder `tests`.
>   2. Make a separate list that the map shows: what already has tests, and the type of these tests.

> **S43a–S43b**
>
> - **Goal** — The map shows the tests, and it shows clearly what each test covers.
> - **Context** — The page now shows the tests as the button «Tests · 56» and a modal dialog (S42b).
> - **Tasks**
>   1. Show the tests on the map.
>   2. Show which tests cover which features and which points.
>   3. Design it with the best UX/UI practices for this case.
> - **Unclear** — «Points» can be the functions of the map, or only the API endpoints. I read it as the functions: they include the endpoints.

> **S44**
>
> - **Goal** — The header of the page shows the test coverage in percent.
> - **Context** — The header now has the button «Tests · N» with the number of the test files (S42b, S43b).
> - **Tasks**
>   1. Show the test coverage in % instead of the button «Tests».
> - **Unclear** — «Coverage» can be the part of the functions that the tests run, by the calls of the map, or a
>   measure of a run of the tests. «Instead of the button» can be a new text of the button, or no button and no
>   list of the tests.

> **S45**
>
> - **Goal** — The owner sees the test coverage in a simpler form.
> - **Context** — The button «Test coverage · 64%» opens a list of the test files (S43b, S44).
> - **Tasks**
>   1. Improve how the page shows the test coverage.
>   2. Show only the types of the tests, their quantity and the percentage.
> - **Constraints** — Do not show the modules.
> - **Unclear** — «Percentage» can be the part of the functions that the tests of a type run, or the part of the
>   tests that have this type. «Quantity» can be the number of the test files or of the test cases. «Modules» can
>   be the test files of the list, or also the features and the functions of each test.

> **S46**
>
> - **Goal** — The owner sees closed lists of the tests by type, and opens a list on demand.
> - **Context** — The pasted code is the list of the tests: the groups «Unit · 39» and «Integration · 18» with all of
>   their test files open.
> - **Tasks**
>   1. Show the list of each type (unit, integration) as closed.
>   2. Let the owner open a list when the owner wants.

> **S47**
>
> - **Goal** — Each feature shows the modules that only this feature includes.
> - **Context** — The panel of a feature shows a list of its files now. Example: «6 files»,
>   `src/analysed-repo/repo-files.ts`, `src/watch-agent-searches/find-search-commands.ts`,
>   `src/watch-agent-searches/find-searched-files.ts`, `src/watch-agent-searches/follow-log-lines.ts`,
>   `src/watch-agent-searches/track-agent-searches.ts`, `src/watch-agent-searches/watch-agent-searches.ts`. The owner
>   is not sure that the list has only the modules of this feature.
> - **Tasks**
>   1. Check if the list has only the modules that this feature includes. Be 100% sure.
>   2. Show for each feature only the modules that this feature includes.

> **S48**
>
> - **Goal** — The page shows the test coverage in a better form, without the test tube icons.
> - **Context** — The cards, the boxes and the legend show the tests with the sign «🧪» («🧪 2 tests»,
>   «🧪 log-in.test.ts»). The owner does not like these icons. The header shows «Test coverage · 64%».
> - **Tasks**
>   1. Find the best form to show the test coverage. Claude proposes it.
> - **Constraints** — Do not use the test tube icons.
> - **Unclear** — «Test coverage» can be only the marks of the tests on the map, or also the button and the dialog
>   of the header.

> **S49**
>
> - **Goal** — Each feature and each module shows the number of its tests, with a new sign in place of the test tube.
> - **Context** — After S48, each feature shows a percent and a meter («100%»). The owner does not understand «100%»,
>   and rejects it.
> - **Tasks**
>   1. Show the number of the tests next to each module and next to each feature.
>   2. Find a new sign for the tests in place of the test tube, and show it in the legend. Claude proposes it.
> - **Constraints** — Do not show a percent on the features and the modules. Do not use the test tube icon.
> - **Unclear** — «Module» can be a file of the code (as in S47), or a box of «Classic».

> **S50a–S50b**
>
> - **Goal** — The user sees which changes happened in the code of a feature with the mark `changed`.
> - **Context** — Now a click on a feature with the mark `changed` shows only the modules where the code changed.
> - **Tasks**
>   1. When the user clicks a feature with the mark `changed`, show which changes happened, not only the modules with
>      the changes.
> - **Unclear** — «Which changes» can be the changed functions of the feature, or the changed lines of the code (a
>   diff).

> **S51**
>
> - **Goal** — The owner knows clearly which modules belong to which feature, and why one module can be in many
>   features.
> - **Context** — The page shows «98 changed». The owner thinks that one module cannot be in 5 features.
> - **Tasks**
>   1. Tell whether one module can be in many features. If it can, explain how.
>   2. The page shows why a module is in a feature, and where that happens.

> **S52–S53**
>
> - **Goal** — The owner opens a changed feature and sees at once the real code that changed, as a diff in Cursor or
>   WebStorm, and the affected modules. The count of changed features is true.
> - **Context** — The page shows «29 changed». The owner does not understand this number. One change cannot change 29
>   features: these features are only affected. The owner opens «Interactive map page», then «Open the branches of
>   changed code». The dialog shows nothing useful, and the tag «changed» is not clear.
> - **Tasks**
>   1. When the owner opens a changed feature, show the real changed code as a diff, as Cursor or WebStorm shows it.
>   2. Show the affected modules.
>   3. Make «changed» true: one change does not mark 29 features as changed.

> **S53 (an addition of the owner)**
>
> - **Goal** — When the owner selects any feature, the owner knows which module changed and which code changed.
> - **Tasks**
>   1. When the owner selects a feature, show which module of it changed.
>   2. Show the code that changed.

> **S54**
>
> - **Goal** — Only a feature with the mark «changed» has the panel «Changes», and the user opens it with a click.
> - **Context** — Now the panel «Changes» opens at once for each selected feature. The panel of the feature is in the
>   left corner of the map.
> - **Tasks**
>   1. Show the panel «Changes» only for a feature with the mark «changed».
>   2. Open the panel «Changes» with a click in the panel of the feature.

> **S55**
>
> - **Goal** — The theme «Experimental» becomes the theme «Feature tree», and the old theme «Feature tree» goes away.
> - **Context** — The page has three themes: «Classic», «Feature tree» (S29b: cards) and «Experimental» (S37a: a metro
>   map). The owner does not support the old «Feature tree» from now on.
> - **Tasks**
>   1. Give the name «Feature tree» to the theme «Experimental».
>   2. Remove the old theme «Feature tree» and its code.
>   3. Open «Feature tree» (the metro map) by default.

> **S56a–S61d, S63–S67**
>
> - **Goal** — Get a detailed plan of the engine in many small stages that development can follow after a `/clear`.
> - **Context** — The engine now is the report of the impact of an edit: after the agent edits a function, it gets the
>   callers of the function and the tests that call it.
> - **Tasks**
>   1. Build a detailed plan of the engine.
>   2. Split each large entity into as many small stages as possible. Build one entity after the other, each in a
>      stage of its own.
>   3. Put the stages in a logical order: the core first, then the scaling, step by step.
>   4. In each stage, give attention to the structure of the code, the names, the clarity and the correct place in the
>      architecture.
> - **Constraints** — Do not try to do everything in one stage.

> **S62a–S62e**
>
> - **Goal** — The agent gets the context of a feature before a task, and does not search for it.
> - **Context** — The main idea of the owner: make a map from the features that exist, and send it to the agent for
>   each task. Then the agent understands what to do. The owner accepted the proposal of Claude (2026-12-04): this
>   comes after S61d, and in the first version a person selects the feature on the map.
> - **Tasks**
>   1. Make the card of a feature from the map.
>   2. Send the card to the agent with the task.

> **S68a–S68f**
>
> - **Goal** — Before each technical task, the agent gets the correct context from the map automatically, and does
>   not search the code.
> - **Context** — The card of S62 needs a click of a person. The owner does not want manual work. Keep to the first
>   idea: the agent gets the context before each task. The map already has the paths of the features, the changes,
>   the descriptions, the modules and the relations.
> - **Tasks**
>   1. Design the card that goes to the agent before each technical task.
>   2. Put into the card the maximum of the data of the map, for example the modules, the imports and the relations.
>      Then the agent does not search.
>   3. Show the context on the AntAtlas board as a separate view: the card that AntAtlas will send, and the card that
>      it sent.
>   4. Make a plan of stages, and start the development.
> - **Constraints** — No manual step for a person.

> **S69**
>
> - **Goal** — `CLAUDE.md` does not make the context window of a session grow any more.
> - **Context** — `CLAUDE.md` has 81 KB (30,500 tokens). It goes into each session and each subagent. Each stage adds
>   text to «Structure».
> - **Tasks**
>   1. Remove the descriptions from `CLAUDE.md`.
>   2. Analyze the text: keep what the agent needs, and remove the rest.
>   3. Stop the text that makes the window grow.
> - **Constraints** — Cut with judgment: keep the necessary parts.

> **S69 (an addition of the owner)**
>
> - **Goal** — The plugin `sdd` does not load in the sessions of this repo.
> - **Tasks**
>   1. Turn off the plugin `sdd` in this repo.

| Id | Stage | Talk | Status |
|---|---|---|---|
| S01 | Stack choice | Claude proposes | done |
| S02 | Initialization of the project and the dependencies | — | done |
| S03 | Core engine: the engine that draws the relations | ask the owner | done |
| S04 | Add `cc_api` as one more test repo for the visualization | — | done |
| S05 | Split the app into features | Claude proposes | done |
| S06 | Collapse the branches of the tree | — | done |
| S07 | A new module: a correct name for each feature and each action | — | done |
| S08 | A description of each feature from its workflow and its relations | — | done |
| S09 | Show the number of modules in a selected feature | — | done |
| S10 | Use ASD-STE100 for the descriptions of the features | — | done |
| S11 | Architecture: module boundaries and their check | Claude proposes | done |
| S12 | Names: each name of the code tells what the code does | — | done |
| S13 | Features: the branch of a feature holds the code of the feature | Claude proposes | done |
| S14 | Folders: one folder for each large abstraction of the map | Claude proposes | done |
| S15a | Features: a separate layer of the map — the engine writes `features` | Claude proposes | done |
| S15b | Features: a separate layer of the map — the page and the namer read `features` | — | done |
| S16 | Folders: one folder for each feature of the product | Claude proposes | done |
| S17 | One box for each feature on the page | — | done |
| S18 | No false features on the calls through an interface | — | done |
| S19a | Live check: the map is stored at a commit of the target branch, and the page updates it | Claude proposes | done |
| S19b | Live check: the descriptions of the changed features are marked as old | Claude proposes | done |
| S20 | The namer runs automatically after an update of the map | — | done |
| S21 | Mark the new and changed features until the user reviews them | — | done |
| S22 | The page updates the map automatically and shows the progress | — | done |
| S23a | An observer that tracks all of the changes in the code, live: the observer and a live signal to the page | — | done |
| S23b | A live mark «✎ edited now» on each feature with uncommitted files, without a build | — | done |
| S24 | The branch of a new or changed feature is open and green: each new module, not only the first | — | done |
| S25 | Changed code of a module that existed is blue, new code is green | — | done |
| S26 | Move the requests of the map and of the status into a hook of their own | — | done |
| S27 | Group the features under their parent features in the search list | — | done |
| S28a | The engine reads JSX: a component in JSX is a branch | — | done |
| S28b | The map has more than one entry: the code of the page is in the map, and the page highlights its changes | — | done |
| S29a | The page is clear to a non-technical person: the legend, the words of the marks, the keyboard, the header, the panel | Claude proposes | done |
| S29b | The second theme «Feature tree»: a tree of the features that a vibe coder and a non-technical person understand | Claude proposes | done |
| S30 | A live tracker of the changes: the features with uncommitted changes pulse in yellow-orange, and a switch turns it on and off | — | done |
| S31a | A live view of the searches of an agent — the server: the observer of the agent logs and the stream of the searches | — | done |
| S31b | A live view of the searches of an agent — the page: the files where Claude Code or Codex searches light up in violet | — | done |
| S32 | The sub-features of a large feature: find them, name them and describe them; describe the features that have no description | — | done |
| S33 | A button «viewed all»: one click marks all of the new and changed features as viewed | — | done |
| S34 | Sub-features at each depth: a check of all of the features, and a split as deep as the code allows | — | done |
| S35 | A feature on the load of a module holds the code of the module | — | done |
| S36 | A request of the namer that fails gets more attempts, and the page tells the features that wait for a split | — | done |
| S37a | The third theme «Experimental»: the features as a metro map, on a wide screen | Claude proposes | done |
| S37b | The third theme «Experimental»: the metro map on a narrow screen | — | done |
| S38 | A tooltip with the description of a feature when the pointer is on it | — | done |
| S40a | The map shows all of the functions of the repo: the functions that the code names without a call | Claude proposes | done |
| S40b | The map shows all of the functions of the repo: the engine gives the functions that no code reaches, and `check` compares the code with the map | Claude proposes | done |
| S40c | The map shows all of the functions of the repo: the page shows the functions that no code reaches | Claude proposes | done |
| S39a | Live shows the edit of a file that is in no feature | — | done |
| S39b | Live shows the read of a file by an agent | — | done |
| S41 | A list of exclusions: the code of the tests is not on the map | — | done |
| S42a | A separate list on the map: the engine gives what the tests call, and the type of each test file | — | done |
| S42b | A separate list on the map: the page shows what already has tests, and the type of these tests | — | done |
| S43a | The tests are on the map: from a feature and a function to the tests that call it | Claude proposes | done |
| S43b | The tests are on the map: from a test to the features and the functions that it calls | Claude proposes | done |
| S44 | The header shows the test coverage in % instead of the button «Tests» | — | done |
| S45 | The test coverage shows only the types of the tests, their quantity and the percentage | — | done |
| S46 | The list of the tests of each type is closed, and the user opens it on demand | — | done |
| S47 | Each feature shows the modules that only this feature includes | — | done |
| S48 | Show the test coverage in a better form, without the test tube icons | Claude proposes | done |
| S49 | Show the number of the tests next to each feature and each module, with a new sign | Claude proposes | done |
| S50a | A click on a changed feature shows the changes: the map and the server give the changed lines since the last view | — | done |
| S50b | A click on a changed feature shows the changes: the page shows the changed lines in a dialog | — | done |
| S51 | The page shows why each module is in a feature, and where | — | done |
| S52 | A true mark: only the feature whose own function changed is «changed» | — | done |
| S53 | A click on a changed feature shows the changed code at once, as a diff of an editor, and the affected modules | — | done |
| S54 | The panel «Changes» is only for a changed feature, and a click in the panel of the feature opens it | — | done |
| S55 | The metro map of «Experimental» becomes «Feature tree», and the old «Feature tree» goes away | — | done |
| S56a | Shared queries of the map: the feature of each node moves from the page into `code-map-contract` | — | done |
| S56b | Shared queries of the map: the callers of a function, and the test files that call it | — | done |
| S57a | The impact of a function: its callers, their features and its tests (the new feature `report-function-impact`) | — | done |
| S57b | The impact of a function: the short text of the report | — | done |
| S58a | From the current file to the map: the ranges of the functions in the working tree | — | done |
| S58b | From the edited lines to the changed functions of the map | — | done |
| S59 | The command `impact`: the report for the lines of a file | — | done |
| S60a | The hook of Claude Code: the report after each edit | — | done |
| S60b | The hook in this repo, and the first real session with it | — | done |
| S61a | Shared: the parse of the commands of an agent moves into `agent-tool-calls` | — | done |
| S61b | The meter: the session logs of a repo as tasks | — | done |
| S61c | The meter: the numbers of each task, and the command `meter` | — | done |
| S61d | The meter: the reports of the hook, and the searches after them | — | done |
| S62a | The card of a feature: its contents (the new feature `make-feature-card`) | — | done |
| S62b | The card of a feature: the short text | — | done |
| S62c | The command `card`: the card of a feature in the terminal | — | done |
| S62d | The page: the button «Copy for the agent» in the panel of a feature | — | done |
| S62e | The meter: the tasks that start with a card | — | done |
| S63a | The report after a search for the name of a function: the code and the command `search-hook` | — | done |
| S63b | The search hook in this repo, the meter, and a real session with it | — | done |
| S64 | The tests of the callers, when no test calls the function | — | done |
| S65 | The command of the test runner in the report | — | done |
| S66 | The setup of the hooks in any repo | — | done |
| S67a | The card of the repo at the start of a session: the card, the command `session-hook` and `setup` | — | done |
| S67b | «Agent context» on the page: what AntAtlas sends to the agent, in which form, and when | Claude proposes | done |
| S67c | The card of the repo at the start of a session: the meter | — | done |
| S68a | The card of a feature: the files, the calls of other features, the shared code by file, the test command, the uncommitted files and the last commits | — | done |
| S68b | The selection: from the text of a task to the card of the task, and the command `context` | — | todo |
| S68c | The hook before each prompt of the user: `prompt-hook` | — | todo |
| S68d | The board: the panel «Task cards» with «Sent» and «Preview» | — | todo |
| S68e | The meter: the tasks with the card of the task | — | todo |
| S68f | The card of the task for a subagent | — | todo |
| S69 | Cut the start context: `CLAUDE.md` with only the commands and the rules, and the plugin `sdd` off in this repo | — | done |

Talk: `ask the owner` — get the details first · `Claude proposes` — one proposal · `—` — Claude
shows «What I will do». Status: `todo` · `talk` · `building` · `done`.

## Review

- The idea says that an AI agent must understand the result too. No stage names the text map for
  the agent. If S03 includes it, no change is necessary.
- The code parser depends on the core engine. S01 fixes the stack of the shell only; S03 selects
  the parser.
- S03 needs a test repo to check the engine. Name it when S03 starts.
- S04: `cc_api` is JavaScript (68 `.js` files, CommonJS, Express), not TypeScript. The MVP reads
  TypeScript only, so S04 needs JavaScript in the engine. The TypeScript checker reads JavaScript too.
- S04: an Express app connects its routes with `require` of files, not with calls. Without a branch
  for the load of a file, the tree of `cc_api` has 5 nodes. With it, the tree has 197 nodes and a
  depth of 7 (a test run).
- S04: two folders hold `cc_api` at the same commit: `~/dev/antatlas/cc_api` and
  `~/dev/antatlas-trial/cc_api`. Use `~/dev/antatlas/cc_api`.
- S04: `cc_api` is a separate private repo. Do not copy it into `tests/fixtures`. The test reads it
  from a local path and skips when the path does not exist.
- S06: the owner looks at `cc_api` first. The details of S06 can come from what the owner sees.
- S05: the owner asked for the features before the collapse. The collapse moves to S06. It can
  collapse a feature to one node.
- S06 takes the collapse part of the Later item about a large tree. The search for a function
  stays in `## Later`.
- S07: the server builds the map again for each request (S03). A call to a model takes seconds,
  and its text changes from run to run. Keep the names in `.antatlas/features.json`: the model runs
  only on a command, and the page reads the file.
- S07: the names of the nodes (`user`, `login`) do not tell what a feature does. The model must
  get the code of the functions of the branch, not only the tree.
- S07: the model names only the branches that the engine found. A false feature also gets a name.
  A feature that the engine did not find gets no name.
- S08 uses the same request and the same code as S07. S08 adds the description to the answer and
  shows it on the page.
- S09: in TypeScript and JavaScript, a module is a file. The map has the `file` of each node, so
  the page counts the files of a feature. This does not depend on the language.
- S09: a feature also runs the code that another branch expands (the dashed border of S05). On
  `cc_api`, `Log in with email and password` has 3 files below it and touches 5 files.
- S10: a description in the feature file stays (S08). The 41 descriptions of `cc_api` were not in
  STE. S10 removed their `description` fields one time and ran `name` again: the owner asked for
  this exception.
- S10: the names are not in STE either (`Log in` is a phrasal verb). The owner named only the
  descriptions, so the names do not change.
- S10: an STE sentence has more words: a subject and the articles. The limit of 300 characters can
  make the model remove words.
- S11 moves files that 18 test files import. No test has a QA lock. The tests change their import
  lines only, and 6 calls of `buildMap` get the second argument `readFeatureFile(…)`.
- S11: `CLAUDE.md` names the old paths in `Structure` and in the convention «To add a language».
  Update them in the commit of S11.
- S11: the Decisions of S03 and S09 name `src/engine/languages.ts` and `src/web/lib/features.ts`.
  They stay as the record of their stage. The S11 lines give the new paths.
- S11: compare `/api/map` of `cc_api` before and after the stage. The same JSON proves that the
  move changed no behaviour.
- S11: the namer gives the model the files of a group in its own order and without the shared
  code. S11 does not change this, because a change also changes the request of the namer.
- S12: the fields of `.antatlas/features.json` and of `/api/map` are data of the users and the
  contract of the AI agent. S12 renames only the names inside the code, not these fields.
- S12: the engine finds the features from the names of the code. Thus the names of this repo
  change its own map. Compare `/api/map` of `cc_api` before and after: its code does not change,
  thus its JSON must stay the same.
- S14: 5 of the 15 entries of `.antatlas/features.json` of this repo name files that S14 moves
  (`engine/language.ts` 2 times, `engine/target.ts`, `repo/feature-file.ts` 2 times). Change
  their `file` in S14. Else the map loses these names. Git ignores `.antatlas/`: the change is on
  the disk only.
- S14 changes the meaning of `src/map/`: before, the pure rules that two modules use; after, the
  contract of the map. The S11 lines stay as the record of their stage.
- S14: `src/call-tree/` and `src/repo/` hold one file each. The rule «no folder for one file»
  does not apply here: each folder is a module of `tests/architecture.test.ts`, and the owner
  wants one folder for each abstraction.
- S14 does not change three limits of the engine (all in `## Later`): the code of a library is in
  the branch of its first caller, a call through an interface is a leaf, and the page is not on
  the map. Thus `call-graph/` and the page stay almost invisible on the map of this repo.
- S15 changes the fields of `/api/map`. S12 calls them the data of the users and the contract of
  the AI agent. Now only the page and the namer read `/api/map`.
- S15 is larger than one go. The owner accepted a split: S15a adds `features` and keeps
  `node.feature`; S15b moves the page and the namer to `features` and removes `node.feature`.
- S19: the map has two types of data. The engine calculates the tree, the guessed names and
  `modules` from the code. The feature file keeps the names and the descriptions. Only the second
  type can be old for new code.
- S19: the server builds the map from the working tree now. After S19, it reads the files of the
  last commit of the target branch. A change that is not in that commit is not on the map.
- S19: git ignores `.antatlas/` in this repo, thus the feature file is not in a commit. The names
  come from the working tree, and the code comes from the commit.
- S19: the namer builds its map from the working tree too. It must read the same commit as the
  server. Else the `line` of a new entry can point at other code.
- S19 is larger than one go: the snapshot of the commit and the check of the names are two parts.
- S20: two actions update the map: `antatlas-viz build` and the OK button of the page. The namer
  must run after each of them.
- S20: the namer needs `claude` and the login of Claude Code, and a run takes up to a minute. When
  the namer fails, the new map must stay stored. The error goes to the output and to the page.
- S20: a first `build` without `.antatlas/map.json` marks all descriptions as old (S19b). Thus the
  automatic namer gives a new description to each feature (`cc_api`: 41 features). The names stay.
- S20: `tests/architecture.test.ts` refuses the import of the namer into `update-code-map`. The
  entry point gives the namer to the update as a function, as it gives `updateMap` to the server.
- S21: no remarks.
- S22: S19 removed the periodic work of the server. S22 keeps this: the page checks the status
  when it opens and when the user returns to it. The periodic check stays in `## Later`.
- S22: an update cannot start when the code has uncommitted changes or HEAD is not at the last
  commit of the branch. This is the usual state while a person writes code. The page must tell it
  quietly, not as an error.
- S22: two open pages, or a return to the page during an update, can start two updates at the same
  time. The server must run one update at a time.
- S23: the map is at a commit of the target branch (S19). The observer cannot put a change that is
  not in a commit into the map. It can only tell the change at once.
- S23: an observer of the files is not a timer. It does work only when a file changes. Thus it
  keeps the rule of S19 and S22: the server does no periodic work.
- S23: the update writes `.antatlas/map.json`, and the namer writes `.antatlas/features.json`. The
  observer sees these writes too. They must not start a loop of updates.
- S23: `fs.watch` of Node with `recursive` sees each file of the repo, also `node_modules/` and
  `.git/objects/`. The observer must keep only the project files and the refs of git.
- S23: a commit, a `git checkout` and a save of a file are the changes. Git tells a commit in the
  refs of `.git/`, not in the files of the code.
- S24: the stored map tells only the mark of a feature (`new` or `changed`), not its changed
  files. To make only the changed modules of a changed feature green, the map must keep them.
- S24: the page shows `changed` in blue now (S21). The owner asks for green.
- S25: the map tells the changed files of a `changed` feature (`changedModules`), but not which of
  them are new. To make a new file green and a changed old file blue, the map must tell the new files.
- S26: no test checks the order of the requests of the page now. A move can break it, and no test
  fails. The real run must check a commit during an update and a second open page.
- S28: the stage has three parts: JSX in the engine, more than one entry, and a feature for the
  tree of an entry. It is too large for one stage. Split it into S28a and S28b.
- S28: the engine finds a feature in the calls, not in the folders. The tree of the page has no
  guessed feature. Without a feature, the page shows no mark for a file, also when the file is in
  the tree.
- S28: the feature of the page is at the top of the list, next to `show-code-map`. It is not
  inside `show-code-map`, because no call goes from the server to the page.
- S28: after the commit of S28b, the update runs the namer (`claude -p`) for the new feature of
  the page.
- S30: the page already marks a feature with uncommitted files as «✎ edited», with a pale yellow
  background (S23b). S30 makes this mark stronger and adds a switch. The server does not change.
- S30: the selected feature is already orange in the two themes (`--lit`). An orange pulse next to
  an orange ring is not clear. Use amber, between yellow and orange: the pulse tells it apart too.
- S30: the page sees the uncommitted files, not the author of a change. A change by a person also
  pulses.
- S30: the owner also asks «in which module». The panel lists the edited files (S23b). A pulse on
  the boxes of the edited modules of a branch is not in the stage.
- S31: a search reads the files and does not change them. `fs.watch` tells only the writes, thus
  the observer of S23a does not see a search. The session logs of the agents tell each search:
  Claude Code `~/.claude/projects/**/*.jsonl`, Codex `~/.codex/sessions/**/*.jsonl`.
- S31: these log formats are not public contracts. A new version of an agent can change them, and
  the violet light then stops without an error. Keep one reader for each agent, with tests on real
  lines of its log.
- S31: on this machine, Claude Code searches mostly with `grep` and `rg` in `Bash`, not with its
  tools `Grep` and `Glob`. Codex runs only shell commands. The reader of a shell command is the
  main part of the stage.
- S31: a search without a path (`rg foo`) reads all of the repo. Light up the files with a match
  and the files that the command names. Else each search lights up the full map.
- S31: the logs hold the full sessions: the prompts and the code. The server reads them only on
  this machine, keeps only the paths of the files of the repo, and sends nothing out.
- S33: `## Later` has this button since S21. When S33 is done, remove the button from `## Later`.
- S33: git does not keep the stored map, thus the tool cannot return the marks after a click.
  The owner asks for one click: no confirmation. The counts of the header show what the click
  removes.
- S33: «✎ edited» is a live mark of the uncommitted files, not a mark of the stored map. The button
  does not remove it.
- S34: the check of the stored map at `193fe3b` found 4 causes of the 2 levels:
  1. The rule of S32 splits a feature only with 15 modules or more. Each feature of level 2 has
     12 modules or fewer. A count of the modules is a weak measure: «Find a feature in the list»
     has 26 functions in 3 modules.
  2. The rule splits only a feature with no feature below it. After a split, the rest of the
     feature does not split again: «Interactive map page» keeps 83 functions outside its 8
     sub-features, and «Feature naming with AI» keeps 40.
  3. A new sub-feature becomes a feature only after the next build of the map. Thus each level
     waits for one more commit.
  4. Some entries of the feature file have only a file. The feature is then the load of the file,
     and its functions are `repeat` nodes of another feature. «Build and keep a new map» (12
     modules) and «Check if the map is current» have no function of their own. No split can find
     a node in them.
- S34: the code changes only with a commit. The update of the map runs at each new commit of the
  target branch (the page and `build`). A timer between the commits finds nothing new.
- S37: the two repos have different shapes. This repo has 148 features in 4 levels, and «Interactive
  map page» has 40 features directly below it. `cc_api` has 41 features in 2 levels. A metro map
  of all of the stations at one time is hard to read: the design needs a rule for what opens first.
- S37: each feature has one parent. Thus the interchanges of a tree are only the branch points.
  A real metro map also has lines that cross. The shared modules can give such links, but the
  decision of S29 says that these lines hide the tree.
- S37: the marks, the violet light of the searches, the path and the switch «Live changes» work in
  the two themes. A third theme needs them too, or it hides what changed.
- S37: the page has the colors of the marks (green, blue, amber, violet, orange). The colors of the
  metro lines must not look like them.
- S38: the map has a description of each feature (161 of 161 in this repo), but no description of the
  project. Thus the hub, the card of the app and the box `repo` have no text for a tooltip.
- S38: a click on a box of «Classic» does not open the panel. Thus the tooltip is the first way to read
  a description there without the search.
- S39: the two parts do not depend on each other. Together they are larger than 3 hours: the card shows
  a split into S39a (a file that is in no feature) and S39b (the read of a file).
- S39: the stored map is at the last commit. Thus each new file is in no feature before its commit, also
  when another file imports it.
- S39: after the commit, a file that no code calls stays in no feature. S39 changes only the live marks.
- S39 takes two items of `## Later`: the read of a file (S31) and the new file (S31b).
- S40: the map at `3ca981d` shows 426 of the 533 functions with a name in `src/` and `bin/`. It shows no
  function of `tests/` (405). In `cc_api` it shows 116 of 129, and no function of the 26 of the migrations.
- S40: the engine reads only calls and arguments. A name in an object, a table or a condition is not a
  branch. The code of a class method that runs only through an interface is not in the tree.
- S40: the order counts. The first prototype gave each name a branch in the first walk: 24 features moved.
  The second one adds only the missing functions after the walk of now: no feature moved.
- S40: a function that no code reaches (a test, a migration, dead code) needs a place of its own in the map.
- S41: each function of «Not reached» of this repo is in `tests/` (the stored map at `41652d4`). Thus the
  branch and the cards go away here. `cc_api` has no tests: its 13 migrations and `imgService.js` stay.
- S41 changes the decision of S40: there, the tests went into «Not reached» on purpose.
- S42 reads the files that S41 excludes. The order is correct: S41 gives the list, and S42 uses the same list
  to find the tests.
- S42: the names do not tell the type of a test. The 53 test files of this repo are in one folder and have
  the name `*.test.ts`. S42 needs a rule that reads the code of a test.
- S43: the map knows test files, not single test cases. It knows the functions that a file calls itself (S42a).
  Single cases need a change of the engine.
- S43: 136 functions are called by a test. 109 of 253 features have tests, and 75 of these have some functions
  without a test.
- S43 changes two decisions: S29 keeps «Classic» without changes except its audit fixes, and S42b has the dialog.
- S43 is larger than 3 hours: the card shows a split into S43a (the tests on the features and the functions) and
  S43b (the list of the tests, and a selected test on the map).
- S44: the percent depends on the rule. At `f8cec19`, the tests call 147 of the 662 functions themselves (22 %),
  and 426 with the code that these functions call (64 %). A run with `@vitest/coverage-v8` in a clone gave 65 %
  of the functions and 71 % of the lines. It also counts the functions without a name.
- S44: 459 of the 662 functions have the same name in the report of the run. Of the 319 that the calls give, 317
  ran. 54 more ran and the calls do not give them: the number of the calls is too low, not too high.
- S44 changes two decisions: the card of S43a has no percent, and S42a counts only the functions that a test calls
  itself.
- S45 changes the decision of S43b: the list of the tests goes away, and with it the place that selects a test.
- S45: the percentages of the types overlap. At `f9ec1eb`, the unit tests run 298 of the 668 functions (44 %), the
  integration tests 246 (36 %), and all of the tests 430 (64 %): 114 functions run in the two types.
- S46: the pasted list is the page before S45, in a tab that was not loaded again. The dialog of S45 has no names of
  the test files. S46 adds them, closed first: it changes the rule of S45 that the dialog names no file.
- S47: the check at `2c55cda`: the list is not exclusive. `modules` also has the files of the shared code, and the
  files that other features have code in. 251 of 267 features have such a file. `repo-files.ts` is in 39 features.
- S47: most features are one function of a file with code of other features. An exact list of the files of only one
  feature is empty for 218 of 267 features, and for 9 of the 20 at the top.
- S47: `modules` also gives the marks `isStale`, `changed`, «✎ edited» and the violet light. They need the shared files.
- S47: the engine knows calls, not imports of a constant. A feature that only takes a constant from a file does not
  make this file shared.
- S47 changes the decision of S09: there, the panel counts all of the modules that a feature touches.
- S48: a card counts the test files («2 tests»), and the header gives the percent of the functions that the tests run
  (S44). The page has two measures for one subject.
- S48: green, blue, amber, violet and turquoise already have a meaning on the map: new code, changed code, an edit, a
  search and a read. The coverage needs a color that has no other meaning.
- S48: a percent for each feature has the limit of S44: a call through an interface counts nothing. At `c23c576`,
  «Code map engine» gets 21 %: its tests run the TypeScript adapter only through `Language.openCallGraph`.
- S48: at `c23c576`, 87 of the 269 features have 0 %, and 151 have 100 % (the full branch of each feature).
- S49 removes the percent and the meter of each feature from S48. The header keeps «Test coverage · 64%» of S44.
- S49: in S47 the owner calls the files of a feature «modules». The panel is the only place that lists them.
- S50: the panel of a `changed` feature does not list `changedModules` now. Only the colors of «Classic» show the
  changed files. `## Later` has this list since S24: S50 covers it.
- S50: the mark `changed` stays until the review and collects the files of each update. The map keeps only the commit
  of the last update, not the commit of the last review of each feature. Thus the diff of the last update can miss the
  earlier changes of a feature.
- S51: one file is in many features: `layout-feature-tree.ts` has about 15 functions, and 28 marked features use it.
  21 have their own code in it, 3 call its functions as shared code, and 4 have it through a feature below them.
- S52: the commit of S51 changed only `App()` in `App.tsx` (an import, a `useMemo` and a prop). 16 features got
  `changed` because they have a function in `App.tsx`: for example «Open the branches of changed code» (`findOpenedNodes`).
- S51: the mark `changed` works by file, not by function. From `c23c576`, S48 and S49 changed only `listFeatureTags`,
  `computeCardHeight` and `countTagLines` of `layout-feature-tree.ts`, but «Move lower cards down» (only `moveCards`)
  has the mark too. An estimate at `e45559b`: 47 of the 98 `changed` features run a changed function. A mark by
  function needs the last line of each function in the map (the map has only the first line): a stage of its own.

## Stages

### S02 — Initialization of the project and the dependencies

- Done when: `npm run dev` opens the page with a demo tree from the server; `npm test`,
  `npm run lint` and `npm run build` pass.
- Result: the CLI, the Hono server, the React Flow + ELK page with a demo tree, the temporary map
  schema, 7 tests, the quality gate and `CLAUDE.md`.

### S03 — Core engine: the engine that draws the relations

- Details:

  - The engine builds the tree of the code workflow. The tree starts at the entry point and
    ends at the deepest function.
  - Each node is a branch point.
  - The engine finds the entry point (for example, in `index.ts`). The entry point is the top of
    the tree. The tree goes down from it, level by level.

  - The engine is generic: other people use it on their own repos.
  - The languages of these repos are not known. The engine must not depend on one language.

  - The MVP reads TypeScript only.
  - The architecture lets us add more languages later.

- Done when: `npm run dev` shows the tree of this repo: `bin/antatlas-viz.ts` at the top, then
  `startServer` → `createApp` → … down to the deepest function; `curl 127.0.0.1:4747/api/map`
  gives the nested JSON tree; `scripts/gate.sh` passes.
- Result: the engine in `src/engine/` — the `Language` contract, the list of languages, the walk
  of the tree, the TypeScript adapter on the TypeScript 7 checker. The map schema is now a nested
  tree. The CLI has `--entry`. The page draws the tree from the top down. 37 tests; the test repo
  is `tests/fixtures/sample-app/`. Commit `stage(S03): Build the core engine for TypeScript`.

### S04 — Add `cc_api` as one more test repo for the visualization

- Done when: `node bin/antatlas-viz.ts --repo ~/dev/antatlas/cc_api` shows the tree `index.js` →
  `routes/index.js` → `routes/userRouter.js` → `UserController.login` → `UserService.login` and
  below; the tree of `sample-app` does not change; `scripts/gate.sh` passes.
- Result: JavaScript is the second language, on the same adapter. The load of a file (`import`,
  `require`) is a branch. An exported function value is a separate function. The tree of `cc_api`
  has 198 nodes and a depth of 7 (0.1–0.2 s). The page opens on the root when the full tree is
  too small to read. New tests: `tests/fixtures/sample-js/`, `tests/cc-api.test.ts`; 45 tests.
  Commit `stage(S04): Add cc_api as a test repo and read JavaScript`.

### S05 — Split the app into features

- Details:
  - The tool splits all of the app into features. Each branch gets the name of its feature, when
    the engine finds one.
  - The solution is generic: it does not depend on one language.
  - The page has a search field with a dropdown list of all the features.
  - The user selects a feature. The page highlights it in the tree, from the entry point at the
    top down to the deepest node.
- Done when: on `cc_api` the dropdown list shows `user`, `profile`, `conversation`, `message`,
  `liked`, `interlocutor`, `password`, `report` and their actions; the user types `log`, selects
  `user › login`, and the page highlights `index.js` → `routes/index.js` → `routes/userRouter.js` →
  `UserController.login` and all of the nodes below it; `curl 127.0.0.1:4747/api/map` gives the
  `feature` field; `scripts/gate.sh` passes.
- Result: the engine finds the features after the walk (`src/engine/features.ts`) and reads
  `.antatlas/features.json` (`src/engine/feature-file.ts`). A node of the map can have `feature`.
  The page has a search field with a dropdown list of the features. A selected feature is
  highlighted from the entry point down, the other nodes are dimmed. `cc_api` has 8 features and
  33 actions. New tests: `features`, `feature-file`, `feature-list`, more in `map-schema` and
  `cc-api`; 76 tests. Commit `stage(S05): Split the app into features`.

### S06 — Collapse the branches of the tree

- Done when: `cc_api` opens with its features collapsed and the user can read it without a zoom;
  a click on `◆ user` expands it, a second click collapses it; the selection of `user › login` in
  the search expands the path to it and highlights it; «Expand all» shows all 198 nodes,
  «Collapse all» shows the root and its children; `scripts/gate.sh` passes.
- Result: a click on a node with children collapses or expands it; a collapsed node shows `▸ +N`.
  ELK computes the layout of the visible tree again, and the clicked node stays at its place on the
  screen. `cc_api` opens with its features collapsed: 15 nodes instead of 198. The search expands
  the path to the selected feature. New: `src/web/lib/collapse.ts`, `tests/collapse.test.ts`; 89
  tests. Commit `stage(S06): Collapse the branches of the tree`.

### S07 — A new module: a correct name for each feature and each action

- Details:
  - A new module gives a correct name to each feature and to each action of a feature
    (`user`, `user › getUser`).
- Done when: `node bin/antatlas-viz.ts name --repo ~/dev/antatlas/cc_api` names all 8 features
  and 33 actions of `cc_api` and writes `~/dev/antatlas/cc_api/.antatlas/features.json`; the
  dropdown list of `cc_api` shows the new names instead of `user › login`; the search for the old
  name of a node (`login`) finds the action, and the highlight works; `scripts/gate.sh` passes.
- Result: the new module `src/namer/` and the command `antatlas-viz name`. It sends one request for
  each group of features to Claude Code (`claude -p`, Opus) with the outline of the calls and the
  code of the files. It adds the names to `.antatlas/features.json` of the repo. `cc_api`: 8
  requests, 41 names in 15 s (`user` → `Account and sign-in`, `user › login` → `Log in with email
  and password`). The height of a node on the page counts the long lines. New tests: `namer`,
  `claude-code`, `layout`, more in `feature-file`; 114 tests. Commit
  `stage(S07): Give a correct name to each feature and each action`.

### S08 — A description of each feature from its workflow and its relations

- Details:
  - Each feature has a description: what it does, from its workflow and from its relations.
- Done when: `node bin/antatlas-viz.ts name --repo ~/dev/antatlas/cc_api` gives a description to
  all 41 features of `cc_api` and does not change their names; the dropdown list shows a
  description below each feature; a selection of `Account and sign-in › Log in with email and
  password` shows a panel with its description; `/api/map` has `feature.description`;
  `scripts/gate.sh` passes; a description does not use the guessed name of another feature
  (added by fix).
- Result: an entry of `.antatlas/features.json` and a feature of `/api/map` have `description`. The
  command `antatlas-viz name` asks for a name and a description for a guessed feature, and only
  for a description for a feature with a name from the file. It writes the description into the
  entry that names the feature. The outline for the model tells the feature that expands a
  repeated function. `cc_api`: 8 requests, 41 descriptions in 17 s, the 41 names did not change. The
  page shows 2 lines of the description below each feature in the dropdown list, and a panel with
  the full description of the selected feature. 123 tests. Commit
  `stage(S08): Give a description to each feature from its workflow and its relations`.

### S09 — Show the number of modules in a selected feature

- Details:
  - When the user selects a feature, the page shows the number of modules in the feature: the
    modules that the feature touches.
- Done when: on `cc_api` the selection of `Account and sign-in › Log in with email and password`
  shows `5 modules` in the panel, and a click on it shows the list of the 5 files;
  `AI historical figure replies` shows `10 modules`; `scripts/gate.sh` passes.
- Result: the panel of the selected feature shows the number of the modules that the feature
  touches. A click on the number shows the list of the files. `modulesOf` in
  `src/web/lib/features.ts` counts the files of the nodes below the feature and of its shared code.
  `/api/map` does not change. `cc_api`: `Log in with email and password` touches 5 modules,
  `AI historical figure replies` touches 10. 3 new tests in `feature-list`; 131 tests. Commit
  `stage(S09): Show the number of modules in a selected feature`.

### S10 — Use ASD-STE100 for the descriptions of the features

- Details:

  - The namer writes each description in ASD-STE100 Simplified Technical English. The names do
    not change.
  - One time only, the 41 descriptions of `cc_api` get new STE text. The S08 rule stays in the
    code: a description in the feature file stays.
- Done when: `node bin/antatlas-viz.ts name --repo ~/dev/antatlas/cc_api` gives 41 descriptions in
  STE (each sentence has 25 words or fewer, a subject, the present tense and the active voice) and
  does not change the 41 names; the selection of `Account and sign-in › Log in with email and
  password` shows the new description in the panel; `scripts/gate.sh` passes.
- Result: the prompt of the namer has the ASD-STE100 rules for descriptive writing and an example
  in STE. A description has 1 to 4 sentences and 400 characters or fewer. The rules for a name do
  not change. One time only, the 41 descriptions of `cc_api` were removed from its feature file
  and written again: 8 requests in 20 s, 0 new names. Each sentence has 24 words or fewer. The
  words `handle`, `issue`, `verify`, `return` and the others of the list are not in the new text;
  31 of the 41 old descriptions had one. 1 new test in `namer`; 132 tests. Commit
  `stage(S10): Use ASD-STE100 for the descriptions of the features`.

### S11 — Architecture: module boundaries and their check

- Details — the proposal of Claude. The owner accepted it on 2026-11-27.
  - The modules and their imports:

    | Module | What it holds | It imports only |
    |---|---|---|
    | `src/shared/` | the contract: the `zod` schemas of the map and of the feature file | `zod` |
    | `src/map/` (new) | pure rules on the map that two or more modules use; no `node:` modules, thus they work in the browser and in Node | `src/shared/` |
    | `src/repo/` (new) | the only code that reads and writes the files of the analysed repo; it checks that each file is really inside the repo | `src/shared/`, `node:` |
    | `src/engine/` | only the steps that build the map; other modules use only `src/engine/index.ts` | `src/shared/`, `src/map/`, `src/repo/` |
    | an adapter of a language | `src/engine/languages/<language>/` | `src/engine/language.ts`, `src/repo/` |
    | `src/namer/`, `src/server/` | the use cases | `src/engine/index.ts`, `src/map/`, `src/repo/`, `src/shared/` |
    | `src/web/` | the page | `src/shared/`, `src/map/` |

  - `bin/antatlas-viz.ts` and the `main.ts` files connect the modules.
  - The leaks that S11 removes:
    1. The namer imports 4 internal files of the engine.
    2. The engine writes `.antatlas/features.json`.
    3. `buildMap` reads the feature file when the caller gives no named features.
    4. 3 places read the files of the repo, each with its own check. `src/engine/typescript/entry.ts`
       reads `package.json` with no check: a named pipe there stops the CLI.
    5. The modules of a feature (S09) are only in the page.
    6. Only the page checks the map with `CodeMapSchema`.
  - The rules of the map:
    - `buildMap(target, named)` gets the named features as an argument. It reads no file.
    - `buildMap` gives `CodeMapSchema.parse(map)`.
    - `src/engine/language.ts` tells the format of `CodeFunction.name`. The `function` field of
      an entry in the feature file matches it.
  - `tests/architecture.test.ts` reads the imports of `src/` and fails when an import breaks a rule.
  - Not in S11: a DI container, interfaces around the TypeScript API, a split of `TreeNode`, a
    monorepo. No second case exists for them.
  - The behaviour does not change: `/api/map`, the page and the `name` command stay the same.
- Done when: `/api/map` of `cc_api` gives the same JSON as before S11 (an empty diff); the map of
  this repo shows the new folders; the page highlights a feature as before; an import of
  `../engine/features.ts` in `src/namer/` makes `tests/architecture.test.ts` fail;
  `scripts/gate.sh` passes.
- Result: two new modules. `src/repo/` is the only code that reads the files of the analysed repo.
  The adapter reads `package.json` only when it is a regular file inside the repo: before S11, a
  named pipe stopped the CLI, and a link to a file outside the repo selected the entry. `src/map/`
  has `nodeOfEntry`, `highlightOf` and `modulesOf`. Other modules use the engine through
  `src/engine/index.ts`. `buildMap` gets the named features and gives `CodeMapSchema.parse(map)`.
  `tests/architecture.test.ts` checks the imports of the 33 files of `src/`. `/api/map` of `cc_api`
  has the same content as before S11. The keys of a node now come in the order of the schema. The
  page shows `5 modules` for `Log in with email and password`, as in S09. 21 new tests; 156 tests.
  Commit `stage(S11): Architecture: module boundaries and their check`.

### S12 — Names: each name of the code tells what the code does

- Done when: `/api/map` of `cc_api` gives the same JSON as before S12 (an empty diff); the map of
  this repo shows the new names; the page finds a feature, highlights it and shows `5 modules` for
  `Log in with email and password` as before; `scripts/gate.sh` passes.
- Result: about 130 names in `src/`, `bin/` and the helpers of `tests/` tell what the code does.
  The functions start with a verb (`highlightOf` → `findFeatureBranch`), the booleans are questions
  (`accepts` → `isSourceFile`), and the short forms are full words (`AppDeps` →
  `AppDependencies`). Names that did not tell the truth are correct now: `wordsOf` gave a number
  (`countWords`), and two different `moduleOf` were in one file. `entry` is now only the entry
  file. 6 files have new names, for example `engine/features.ts` → `engine/add-features.ts`.
  `/api/map` of `cc_api` gives the same 39 838 bytes as before S12. The map of this repo shows the
  new names. The page finds `Log in with email and password`, highlights it and shows `5 modules`.
  157 tests. Commit `stage(S12): Names: each name of the code tells what the code does`.

### S13 — Features: the branch of a feature holds the code of the feature

- Details — the proposal of Claude. The owner accepted it on 2026-11-27 («go»).
  - The problem: on the map of this repo, the branches of the features hold 9 of about 128
    functions. In an ES module, the load of a module (`import`) and the call of its function
    (`runNamer()`) are different children of the entry. The engine puts the feature on the load,
    and the call stays outside the branch.
  - A feature on the load of a module M also has parts: the calls of the same parent into M. A
    call goes into M when its function is in the file of M, or in a file that M loads (a
    re-export).
  - The engine writes the parts into the map: `feature.parts`, the ids of the sibling nodes. The
    feature file does not change.
  - The engine finds the actions of a feature in the children of the load and of its parts. It
    does not look for features below a part.
  - The page and the namer use the parts: the highlight, the modules, the collapse, the label,
    the group of the namer.
- Done when: on the map of this repo, the selection of «Feature naming with Claude» highlights
  `runNamer` and its branch, and the panel lists the files of `src/namer/` and
  `src/repo/feature-file.ts`; «Local map web server» lists `src/server/app.ts` and
  `src/server/host-guard.ts`; `/api/map` of `cc_api` gives the same JSON as before S13 (an empty
  diff); `scripts/gate.sh` passes.
- Result: a feature on the load of a module has `feature.parts` in `/api/map`: the calls of the
  parent into that module. `src/engine/add-features.ts` finds them by the files of the nodes, thus
  the rule works for each language. The engine finds the actions in the children of the parts, and
  it does not look for features below a part. The highlight, the modules, the collapse, the label
  `◆` and the groups of the namer use the parts. On this repo, «Feature naming with Claude» holds
  `runNamer`: 19 modules (9 before S13), all of the files of `src/namer/` and
  `src/repo/feature-file.ts`. «Local map web server» holds `startServer`: 16 modules with
  `src/server/app.ts` and `src/server/host-guard.ts`. The map has 15 features (5 before S13); the
  namer gave names and descriptions to the 10 new actions in 12 s. `/api/map` of `cc_api` gives
  the same 39 838 bytes as before S13. 18 new tests; 175 tests. Commit
  `stage(S13): Features: the branch of a feature holds the code of the feature`.

### S14 — Folders: one folder for each large abstraction of the map

- Details — the proposal of Claude. The owner accepted it on 2026-11-27.
  - The large abstractions: ① the call graph (the repo and its language give the functions and
    their calls), ② the call tree (the walk from the entry), ③ the features over the tree, ④ the
    knowledge about the code and its anchor (`file`, `function`, `line`), ⑤ the enricher (the
    namer), ⑥ the code map and its views (the server, the page).
  - The problem: the folders tell the technical role (`shared`, `map`, `repo`, `lib`), not the
    abstraction. The code of a feature is in 5 folders. `src/engine/` holds ①, ② and ③. On the map
    of this repo, the 4 steps of `buildMap` all show `src/engine/…`.
  - The folders, in the order of the steps of the map:

    | Folder | Abstraction | It holds | It imports only |
    |---|---|---|---|
    | `src/map/` | ⑥ the contract | `code-map.ts` (was `shared/map.ts`) | `zod` |
    | `src/repo/` | the boundary of the files of the repo | `repo-path.ts`, now also the write | `node:` |
    | `src/call-graph/` | ① | `language.ts`, `find-target.ts`, `languages/` (were in `engine/`) | `map`, `repo` |
    | `src/call-tree/` | ② | `walk-call-tree.ts` (was `engine/call-tree.ts`) | `map`, `call-graph/language.ts` |
    | `src/features/` | ③ | `add-features.ts`, `feature-branch.ts` | `map`, the pure files of `knowledge/` |
    | `src/knowledge/` | ④ | `feature-file-schema.ts`, `named-feature-node.ts`, `feature-file.ts` | `map`, `repo`, `zod` |
    | `src/engine/` | the steps ① → ② → ③ (+ ④) → ⑥ | `build-map.ts`, `index.ts` | the folders above |
    | `src/namer/` | ⑤ | no change | `engine/index.ts`, `features`, `knowledge`, `map`, `repo` |
    | `src/server/` | ⑥ a view | no change | `engine/index.ts`, `features`, `knowledge`, `map`, `repo` |
    | `src/web/` | ⑥ a view | `map-view/` (was `lib/` and `features/map/`) | `map`, `features` |

  - `src/repo/` gets the write of a file (`writeRepoFile`). Then `knowledge/feature-file.ts` uses
    no `node:` module, and `src/repo/` stays the only code that reads and writes the files of the
    repo.
  - The page folder is `map-view/`, not `features/map/` (`## Later`): the word «features» is then
    only the folder of ③.
  - `tests/architecture.test.ts` gets the new rules. The tests change their import lines only.
  - `.antatlas/features.json` of this repo gets the new paths of its 5 entries.
  - The behaviour does not change: `/api/map`, the page and the `name` command stay the same.
- Done when: `/api/map` of `cc_api` gives the same JSON as before S14 (an empty diff); on the map
  of this repo, the children of `buildMap` show `src/call-graph/`, `src/call-tree/` and
  `src/features/`, and the 15 features keep their names; the page finds «Feature naming with
  Claude», highlights it and lists its modules; `scripts/gate.sh` passes.
- Result: 19 files moved. The new folders are `src/map/`, `src/call-graph/`, `src/call-tree/`,
  `src/features/`, `src/knowledge/` and `src/web/map-view/`. `src/shared/` and `src/web/lib/` are
  gone. `src/repo/` got `writeRepoFile`, thus `src/knowledge/` uses no `node:` module. The engine
  imports only the schema of the feature file. `tests/architecture.test.ts` has the new rules and
  12 new cases; 193 tests. `/api/map` of `cc_api` gives the same JSON as before S14 (an empty
  diff). On the map of this repo, the children of `buildMap` show `src/call-graph/language.ts`,
  `src/call-tree/walk-call-tree.ts` and `src/features/add-features.ts`. The 15 features keep their
  names, descriptions and parts; 5 entries of `.antatlas/features.json` got the new paths (on
  the disk: git ignores `.antatlas/`). Biome
  sorted the exports of `src/engine/index.ts`: «Find the language and entry file» is now before
  «Build the call tree map». The page finds «Feature naming with Claude», highlights it and lists
  19 modules, as after S13; the list now tells the abstractions. A feature file that cannot be
  read now gives the error «`.antatlas/features.json` cannot be read», not the error of Node.
  Commit `stage(S14): Folders: one folder for each large abstraction of the map`.

### S15a — Features: a separate layer of the map — the engine writes `features`

- Details — the proposal of Claude. The owner accepted it on 2026-11-27 («go»).
  - The problem: after S13, a feature is a set of sibling branches (the feature node and its
    parts), not one node. The page and the namer each find the features in the tree again, with
    different rules: the list of the page does not look through the parts, the namer does.
  - The map gets `features` next to `root`. Each feature has `id` (the id of the feature node),
    `name`, `source`, `description` (optional), `nodes` (the feature node first, then its parts),
    `parent` (optional: the id of the nearest feature above, also through the parts) and
    `modules` (the files that the feature touches, as on the page).
  - The engine writes `features` after it adds the features to the tree
    (`src/features/collect-features.ts`). `CodeMapSchema` checks `features`: unique ids, the
    nodes are siblings and exist, the first node is the feature node, the parent is a feature.
  - `node.feature` stays in S15a. S15b removes it. `.antatlas/features.json` does not change.
- Done when: without the field `features`, `/api/map` of `cc_api` gives the same JSON as before
  S15a (an empty diff), and its `features` agree with the features of the nodes; on this repo,
  `features` has 15 entries, «Feature naming with Claude» has 19 `modules`, and the actions below
  `runNamer` have it as their `parent`; `scripts/gate.sh` passes.
- Result: `/api/map` has `features` next to `root` (`src/features/collect-features.ts`), and
  `CodeMapSchema` checks the list. Without `features`, `/api/map` of `cc_api` gives the same JSON
  as before S15a. Its 41 features agree with the features of the nodes; 33 of them have a
  `parent`. On this repo, `features` has 15 entries. The 8 actions below `runNamer` have «Feature
  naming with Claude» as their `parent`, and the 4 features of the engine have «Code map engine».
  «Feature naming with Claude» has 21 `modules`, not 19: `buildMap` now also runs
  `src/features/collect-features.ts` and `src/features/feature-branch.ts`. The page shows the same
  21 modules. 16 new tests; 209 tests. Commit
  `stage(S15a): Features: a separate layer of the map — the engine writes features`.

### S15b — Features: a separate layer of the map — the page and the namer read `features`

- Details:
  - `src/features/add-features.ts` does not write `feature` into the nodes. It gives the features
    that it found, and `collect-features.ts` makes the list `features` from them.
  - `TreeNode` has no `feature`. The schema checks only the list `features`.
  - The page and the namer read `map.features`: the list, the path of the names (by `parent`),
    the branch, the collapse, the label `◆`, the groups of the namer.
  - The path of the names goes through the parts now: the actions below `runNamer` show
    «Feature naming with Claude › …».
- Done when: the nodes of `/api/map` of `cc_api` have no `feature`, and its `features` are the
  same as after S15a (an empty diff); the page finds, highlights, collapses and labels the
  features as before (`Log in with email and password` of `cc_api`: 5 modules), and finds «Ask
  Claude for names and descriptions» by the path «Feature naming with Claude › …»;
  `node bin/antatlas-viz.ts name --repo .` has nothing to do and does not call the model;
  `scripts/gate.sh` passes.
- Result: the nodes of `/api/map` have no `feature`: the list `features` is the only place of the
  features. `src/features/add-features.ts` is now `find-features.ts`: `findFeatures` gives the
  features by the id of the node and does not change the tree. The page (the list, the search, the
  branch, the collapse, the label `◆`, the panel) and the namer (the groups, the paths, the
  outline, the texts) read `map.features`. The panel shows the `modules` of the map. `/api/map` of
  `cc_api` has the same `features` as after S15a, and the same tree without `feature`. On this
  repo, the 15 features keep their names, parents, parts and descriptions. The page of `cc_api`
  opens with its 8 features collapsed, with the label `◆`; «Log in with email and password» shows
  5 modules. The page of this repo finds «Feature naming with Claude › Ask Claude for names and
  descriptions»: before S15b, the path did not go through the part `runNamer`.
  `antatlas-viz name --repo .` has nothing to do. A test writes the feature next to a test node
  (`tests/support/feature-tree.ts`). 206 tests: 9 checks of the feature of a node are gone, 6 are
  new. Commit `stage(S15b): Features: a separate layer of the map — the page and the namer read
  features`.

### S16 — Folders: one folder for each feature of the product

- Details — the proposal of Claude. The owner accepted it on 2026-11-27. The owner rejected
  the first names of the folders (generation, naming, viewer, map, repo): they are not
  self-descriptive.
  - The problem: S14 made one top folder for each step of the map (`call-graph`, `call-tree`,
    `features`, `knowledge`, `engine`). The code of the map engine was in 7 top folders. After
    «Collapse all», «Code map engine» stood on `src/call-graph/find-target.ts`, and the namer and
    the server touched 7 folders each.
  - The rule: a top folder of `src/` is one feature of the product, and it holds only the code of
    that feature. The name of a feature folder is a verb: what the feature does. A shared folder
    has a noun name: what it holds. Another feature imports only the `index.ts` of a feature.
  - The folders:

    | Folder | What it does | It holds |
    |---|---|---|
    | `src/build-code-map/` | builds the map of a repo | `index.ts`, `build-map.ts`, `walk-call-tree.ts`, `find-features.ts`, `collect-features.ts`, `read-call-graph/` (was `call-graph/`) |
    | `src/name-and-describe-features/` | gives names and descriptions to the features with Claude | the files of `namer/`; `main.ts` is now `index.ts` |
    | `src/show-code-map/` | shows the map in the browser | `index.ts` (was `server/main.ts`), `http-server/` (`app.ts`, `host-guard.ts`), `web-page/` (was `web/`) |
    | `src/code-map-contract/` | shared: the shape of the map and the rules to read it | `code-map.ts`, `find-feature-branch.ts` (was `features/feature-branch.ts`) |
    | `src/analysed-repo/` | shared: the files of the analysed repo and its feature file | `repo-path.ts`, `feature-file.ts`, `feature-file-schema.ts`, `named-feature-node.ts` (were in `repo/` and `knowledge/`) |

  - The steps of the map are files of `build-code-map/`, not folders: a folder for one file gives
    a path such as `walk-call-tree/walk-call-tree.ts`. `tests/architecture.test.ts` keeps their
    rules for each file: the walk knows only the contract of a language, and the search for the
    features imports no package.
  - `find-feature-branch.ts` is in the shared folder: the engine counts the `modules` of a feature
    with it, and the page highlights the branch with it. The page cannot import the engine, because
    the engine uses `node:fs` and the TypeScript checker.
  - The names of the other files and functions do not change. The behaviour does not change.
  - The folders do not remove the two boxes of each feature below the entry (the load of the
    module and the call into it, S15). That is a different stage.
- Done when: `/api/map` of `cc_api` gives the same JSON as before S16 (an empty diff); on the map
  of this repo, the 15 features keep their names and parents, and «Collapse all» shows only
  `src/build-code-map/`, `src/name-and-describe-features/` and `src/show-code-map/` below the
  entry; `scripts/gate.sh` passes.
- Result: 36 files moved with `git mv`. The top folders of `src/` are `build-code-map/`,
  `name-and-describe-features/` and `show-code-map/`, and the shared folders `code-map-contract/`
  and `analysed-repo/`. `features/feature-branch.ts` is now `code-map-contract/find-feature-branch.ts`.
  `namer/main.ts` and `server/main.ts` are now the `index.ts` of their features.
  `tests/architecture.test.ts` has a rule for each folder and for each step of `build-code-map/`
  (`read-call-graph`, `walk-call-tree`, `find-features`). In `analysed-repo/`, only `repo-path.ts`
  can import a `node:` module. The page and the namer cannot import a file inside `build-code-map/`,
  and the namer and the server cannot import each other: 34 cases, 5 more than before; 213 tests.
  `/api/map` of `cc_api` gives the same JSON as before S16 (an empty diff). On the map of this repo,
  the 15 features keep their names, parents, parts and descriptions. The 15 entries of
  `.antatlas/features.json` got the new paths (on the disk: git ignores `.antatlas/`). After
  «Collapse all», the entry shows only `src/build-code-map/`, `src/name-and-describe-features/`,
  `src/show-code-map/` and its own `exitWithUsage`. Biome sorted the exports of
  `build-code-map/index.ts`: «Build the call tree map» is now before «Find the language and entry
  file». The page finds «Feature naming with Claude» and lists 21 modules. `antatlas-viz name
  --repo .` has nothing to do. Each feature still has two boxes below the entry (`## Later`).
  Commit `stage(S16): Folders: one folder for each feature of the product`.

### S17 — One box for each feature on the page

- Details — the owner said «go» for the card of Claude.
  - The problem: below the entry, each feature has two boxes with the same name: the load of its
    module (`src/name-and-describe-features/index.ts`) and the call into it (`runNamer`). The S15
    parts make this, and the page writes the name of the feature on each part.
  - The page draws a copy of the tree: each part of a feature moves from its parent to the box of
    the feature, after the children of that box (`nestFeatureParts`). The full tree does not change.
  - Only the box of the feature shows `◆` and the name. A part is a normal box. The line from the
    feature to a part is a normal line.
  - `/api/map`, the engine, the namer and the contract of the map do not change. The AI agent sees
    the parts in `features[].nodes`, as before.
- Done when: after «Collapse all», the map of this repo shows 4 boxes below the entry (the 3
  features and `exitWithUsage`), and each name is on one box only; «Feature naming with Claude»
  holds `src/build-code-map/index.ts · repeat` and `runNamer`; the search finds the feature,
  highlights it and lists 21 modules; `/api/map` of `cc_api` gives the same JSON as before S17;
  `scripts/gate.sh` passes.
- Result: `src/show-code-map/web-page/map-view/nest-feature-parts.ts` gives the page a copy of the
  tree with each part below the box of its feature. The page draws, collapses and highlights this
  copy. Only the node of a feature shows `◆` and the name. After «Collapse all», the map of this
  repo shows 4 boxes below the entry: «Code map engine» (+25), «Feature naming with Claude» (+99),
  «Local map web server» (+8) and `exitWithUsage`. «Feature naming with Claude» holds
  `src/build-code-map/index.ts · repeat` and `runNamer`. The search highlights «Feature naming with
  Claude › Ask Claude for names and descriptions» through the box of the feature and `runNamer`.
  «Feature naming with Claude» lists 21 modules. `/api/map` of `cc_api` gives the same JSON as
  before S17. `cc_api` has no parts, so its page does not change. 5 new tests; 1 test now checks
  the reverse: a part has no name. Commit `stage(S17): One box for each feature on the page`.

### S18 — No false features on the calls through an interface

- Details — the owner said «go» for the card of Claude.
  - The problem: a call through an interface has no code: it is a leaf. Below `runNamer`, the
    calls `output.info()` and `output.error()` share the word `Command` (`CommandOutput.info`,
    `CommandOutput.error`). The rule of the actions thus makes 2 false actions. Below
    `findTarget`, `Language.isSourceFile` and `Language.findEntryFile` are 2 more.
  - The adapter tells the engine that a function has no code: `CodeFunction.isAbstract` (a member
    of an interface or an abstract method). The walk writes it into the node, and the map has the
    optional field `isAbstract`. The nodes stay in the tree.
  - A node with `isAbstract` is not in a group of features or of actions, as a marked node.
  - `.antatlas/features.json` of this repo loses the 4 entries of these nodes: an entry of the
    feature file always makes a feature.
- Done when: the map of this repo has 11 features, and no feature on `CommandOutput.info`,
  `CommandOutput.error`, `Language.isSourceFile` or `Language.findEntryFile`; these nodes stay in
  the tree with `isAbstract: true`; `/api/map` of `cc_api` gives the same JSON as before S18;
  `scripts/gate.sh` passes.
- Result: the TypeScript adapter gives `isAbstract: true` to a function without a body, and the
  walk writes it into the node. A node with `isAbstract` is not in a group of features or of
  actions (`src/build-code-map/find-features.ts`). On this repo, 10 nodes have `isAbstract`, also
  the members with a function type (`RouteDependencies.loadMap`). The map has 11 features, not 15:
  `CommandOutput.info`, `CommandOutput.error`, `Language.isSourceFile` and
  `Language.findEntryFile` stay in the tree without a feature. The 4 entries of these nodes are
  gone from `.antatlas/features.json` (on the disk: git ignores `.antatlas/`). Before S18, the
  owner asked to make the feature file again: the namer gave 15 new names and descriptions in
  19 s. `antatlas-viz name --repo .` now has nothing to do. `/api/map` of `cc_api` gives the same
  46 201 bytes as before S18. `renderTree` of the tests shows `(abstract)`. 3 new tests; 1 test
  checks `Sink.write` of `sample-app`. Commit `stage(S18): No false features on the calls through
  an interface`.

### S19 — Live check: the data of the map is current for the last commit of the target branch

- Details:

  - The schema is made at one commit of the target branch (`main`). The tool stores this commit.
  - Each new commit that is pushed to `main` is compared with the stored commit.
  - The tool stores the built map in `.antatlas/map.json`, next to `.antatlas/features.json`.
  - When HEAD is not on the last commit of `main`, or the code has uncommitted changes, `build`
    does not write the map. It tells the user that the map needs an update, and why.
  - The server does no periodic work in S19: no timer, no `git fetch`, no automatic `build`.
    It compares the map with the local `main` only when the page asks for the map.
  - The page shows "the map needs an update" with an OK button. A click on OK updates the map.
- The owner accepted this list, as a separate flow in the correct folder:
  1. `.antatlas/map.json` is the map of `/api/map` with `branch` and `commit`.
  2. `antatlas-viz build` builds the map from the working tree and writes `map.json`. When HEAD is
     not on the last commit of the branch, or the code has uncommitted changes, it writes nothing.
     It tells that the map needs an update, and why.
  3. A build from commit X to commit Y runs `git diff --name-only X..Y`. Each feature with a
     changed file in `modules` gets `isStale: true` in `map.json`, until the namer removes it.
  4. `name` gives a new description to each feature with `isStale` (the name stays), removes the
     mark and writes `map.json` again.
  5. The server gives `map.json`. It does not build the map for each request.
  6. When the page asks for the map, the server compares `commit` with the local branch and with
     the uncommitted changes. The page then shows "the map needs an update" and the reasons.
  7. An OK button sends `POST /api/map/build`. The server does what `build` does, and the page
     shows the new map. The request must come from the local page (the `Origin` check).
  8. The page shows the commit of the map. It loads the map one time.
  9. A first `build` without an earlier `map.json` marks all descriptions as old.
  10. `--branch` sets the target branch; the default is `main`.
  11. Later: a stable id for a node; the periodic check.
  12. S19a: items 1, 2, 5, 6, 7, 8, 10. S19b: items 3, 4, 9.
- The new flow is the feature folder `src/update-code-map/` (S16: one folder for each feature of
  the product, with a verb name).
- S19a — Done when:
  - `antatlas-viz build` on a clean `main` writes `.antatlas/map.json` with `branch` and `commit`.
    With uncommitted changes in the code, it writes nothing, tells the reasons and exits with 1.
  - The page shows the commit of the stored map. After a new commit on `main`, a reload of the
    page shows "The map needs an update" with the reason and an OK button. A click on OK writes
    the new map, and the page shows it.
  - On the map of this repo, «Collapse all» shows the new flow as a box with only the files of
    `src/update-code-map/`. `scripts/gate.sh` passes.
- S19a — Result: the new feature `src/update-code-map/` (`readGitState`, `checkMapUpdate`,
  `updateMap`, `runMapUpdate`), the stored map `src/analysed-repo/map-file.ts`, the status contract
  `src/code-map-contract/map-update-status-schema.ts`, the routes `GET /api/map/status` and
  `POST /api/map/build` (with `origin-guard.ts`), and `MapUpdateBar.tsx` on the page. A real run on
  a git copy of `sample-app`: `build` wrote the map at `main 2ac3965`; with the new file
  `src/audit.ts` not in a commit, `build` wrote nothing, told the reason and gave 1. After a
  commit, the page showed «The map needs an update. The map is at 2ac3965, and "main" is at
  e4d1e14 (1 new commit).» A click on OK wrote `map.json` at `e4d1e14`; the bar was gone, and the
  header showed `main e4d1e14`. With a change that is not in a commit, OK showed «Commit the
  changes in the code files first.» A POST with `Origin: https://evil.example` got 403. On this
  repo, «Collapse all» shows 4 features below the entry: «Code map engine» (+25), «Feature naming
  with AI» (+99), «Code map web viewer» (+17) and `update-code-map` (+34). The box of
  `update-code-map` has only its own files and the shared `analysed-repo`. 37 new tests.
  - A Codex review of the first proposal gave 10 findings. The snapshot of the commit and the hash
    of the code are not in the design now: the stored map replaces them.
- S19b — Details: the owner said «go» for the card of Claude. A mark goes from the old map to the
  new map by the anchor of the feature (the file and the name of the feature node): the ids of the
  nodes change. A new description in the feature file removes the mark.
- S19b — Done when:
  - After a commit that changes a file of a feature, OK gives this feature a mark on the page and
    `isStale: true` in `.antatlas/map.json`.
  - `antatlas-viz name` gives a new description to the marked feature, and the mark is gone.
- S19b — Result: `src/code-map-contract/mark-stale-features.ts` (`markStaleFeatures`), the field
  `isStale` of a feature, `readChangedFilesBetween` in `read-git-state.ts`, the namer gives a new
  description to a marked feature, and `name` stores the map again. The page shows `⚠` and a dashed
  border on the box, a line in the panel of the feature and the number of the old descriptions in
  the header. A real run on a git copy of `sample-app` with the entries «Count down»
  (`src/math.ts`) and «Report» (`src/log.ts`): a commit changed `countdown`; after OK, the box showed
  «◆ Count down ⚠», the header showed «⚠ 1 old description», and `map.json` had `isStale: true` on
  «Count down» only. `antatlas-viz name` sent 1 request (5 s) and gave a new description («counts
  down from a start number to one»); the name stayed, «Report» did not change, and the mark was
  gone. A test found a bug: an old description replaced the new one in the entry (`...rest`).
  13 new tests.

### S20 — The namer runs automatically after an update of the map

- Details:
  - After an update of the stored map, the namer runs without a separate command.
  - The namer works only on the new features and on the features with an old description.
  - The owner said «go» for the card of Claude: `updateMap` gets the namer as a function from the
    entry point. After the write of `map.json`, the namer runs when a feature has no current
    description, and the map is stored again. A failure of the namer keeps the stored map and
    gives `namingProblem`. `build` and the OK button of the page run the namer; `name` does not
    run it two times.
- Done when:
  - After a commit with a new feature on `main` of a copy of `sample-app`, a click on OK shows the
    new map, and the new feature has a name and a description from Claude without
    `antatlas-viz name`.
  - `antatlas-viz build` does the same in the terminal.
  - Without `claude`, the map is stored, and the page tells that the new features have no names.
    `scripts/gate.sh` passes.
- Result: `updateMap` gets the optional `FeatureNamer` (`src/update-code-map/update-map.ts`). After
  the write of `map.json`, it runs the namer when a feature has no current description
  (`hasCurrentDescription` in `src/code-map-contract/mark-stale-features.ts`; the namer uses the
  same rule), and it stores the map again. A failure of the namer gives `namingProblem`: `build`
  shows a warning and gives 0, and `POST /api/map/build` gives `{ map, namingProblem }`, which the
  bar of the page shows. A real run on a git copy of `sample-app` with 3 modules `*Report`:
  `build` gave names and descriptions to the 3 guessed features in 4.7 s («Sales report»,
  «Stock report», «Audit report»). A commit added `userReport`; a click on OK showed
  `main 65a9f3c` and «◆ User report» with a description. The namer sent 1 request, and the 3 other
  texts did not change. A commit added `orderReport`; with no `claude` in `PATH`, OK stored the map
  at `a40e9fd` with the guessed feature `order`, and the bar showed «Some features got no name or
  description. Run `antatlas-viz name`.» 6 new tests.

### S21 — Mark the new and changed features until the user reviews them

- Details:
  - A new feature and a changed feature get a mark.
  - The mark stays until the user tells that the feature is reviewed.
  - The owner said «go» for the card of Claude: the field `change` (`new` or `changed`) of a
    feature in `.antatlas/map.json`, the marks from the anchors and `git diff`, the new feature
    folder `src/review-feature-changes/`, the route `POST /api/features/review` and the button
    «Viewed» on the page.
- Done when:
  - After a commit on a git copy of `sample-app` that adds a feature and changes another feature,
    a click on OK shows «new» and «changed» on the boxes and the number of the marks in the header.
    `map.json` has `change` on the two features.
  - After one more commit without a review, the marks stay.
  - A click on «Viewed» in the panel removes the mark. After a reload of the page, the mark does
    not return. `scripts/gate.sh` passes.
- Result: the field `change` of a feature (`FeatureChangeSchema`), `markChangedFeatures` in
  `src/update-code-map/mark-changed-features.ts` (called by `storeMap`), the new feature folder
  `src/review-feature-changes/` (`markFeatureReviewed`), the route `POST /api/features/review` and,
  on the page, `● new` or `● changed` with a colored outline on the box, the number of the marks in
  the header and in the output of `build`, the mark in the list of the search, and the line with the
  button «Viewed» in the panel. A real run on a git copy of `sample-app` with the entries «Count
  down» and «Report»: the first map had no marks. A commit added `src/audit.ts` with the entry
  «Audit» and changed `countdown`; after OK, the header showed «● 1 new · 1 changed», the boxes
  showed «◆ Audit ● new» and «◆ Count down ● changed», and «Report» had no mark. `map.json` had the
  same marks. A commit of `README.md` kept the two marks. «Viewed» on «Audit» removed its mark on
  the page and in `map.json`; after a reload, only «Count down» had a mark. A POST with
  `Origin: https://evil.example` got 403, and a POST with an old commit got 409. 21 new tests.

### S22 — The page updates the map automatically and shows the progress

- Details:
  - The page does not show a message that the map needs an update.
  - The page starts the update itself, at once, and shows that the update runs.
  - The owner said «go» for the card of Claude: the page checks the status when it opens and when
    the user returns to it. It starts `POST /api/map/build` when nothing stops the update. A
    blocker shows as a quiet grey line. The server runs one update at a time.
- Done when:
  - After a commit on `main` of a git copy of `sample-app`, the page shows «Updating the map…» at
    once when it opens or when the user returns to it. No click is necessary. Then the page shows
    the new map, and the header shows `main <the new commit>`.
  - With an uncommitted change, the page shows no red text and no button: only a grey line that
    tells that the map updates after a commit.
  - Two pages at the same time start one update. `scripts/gate.sh` passes.
- Result: `decideMapUpdate` in `src/show-code-map/web-page/map-view/decide-map-update.ts`
  (`start`, `wait` or `none`). The page checks the status when it opens and on `focus` or
  `visibilitychange`. `MapUpdateBar.tsx` shows the progress, the result or the blocker, and it has
  no button. `createRoutes` runs one update at a time (`shareRunningCall`). During an update,
  `GET /api/map/status` gives `isUpdating: true`, and the page waits for the same update. A real
  run on a git copy of `sample-app`:
  - On the current map, the page showed no bar.
  - With a change that is not in a commit, a return to the page showed a grey line without a
    button: «⏸ The map updates later. Commit the changes in the project files first.»
  - After a commit that added «Audit», a return to the page showed «Updating the map to main
    aedb086…» after 0.2 s and «✓ The map is updated to main aedb086.» after 5.4 s. The namer gave
    «Audit» a description, and the line went away after 4 s.
  - The first build of S22 had a bug. A page that opened during the namer got the map before the
    namer («⚠ 2 old descriptions»), and its status was current, so it kept that map. The fix is
    `isUpdating` in the status.
  - After the fix, two pages opened during one update. The second page showed «Updating…», and
    both pages showed `main 8ea5e4a` without old descriptions. The log showed one run of the namer.
  - 8 new tests.

### S23a — An observer that tracks all of the changes in the code, live: the observer and a live signal to the page

- Details:
  - The observer tracks all of the changes in the code, live. It is a correct entity of its own.
  - The correct entity is a feature folder of S16: a verb name, its own import rule and its own box
    on the map.
  - The card of Claude has a split. S23a: the observer and a live signal to the page. S23b: a live
    mark «✎ edited now» on each feature whose `modules` have uncommitted files, without a build.
    The owner said «go» for S23a. S23b stays in the plan as `todo` until the owner accepts or
    removes it.
  - A Codex review of the card (`/solo review`) gave 9 findings. One was false: the card already
    watches the ref of the target branch. The owner took the other 8.
- The card of S23a, with the 8 findings (the owner said «go»):
  1. The new feature `src/watch-code-changes/`: `index.ts` gives
     `watchCodeChanges(repoPath, { isProjectFile, onCodeChange }) → { close }`.
     `watch-code-changes.ts` uses `fs.watch(repo, { recursive: true })` of Node. No new dependency.
  2. It watches the project files (`language.canChangeMap`), `.antatlas/features.json` and
     `.antatlas/map.json`. It also watches `HEAD`, `refs/heads/<branch>` and `packed-refs` in the
     git folder and in the common git folder (`git rev-parse --absolute-git-dir` and
     `--git-common-dir`). Thus a repo in a subfolder and a linked worktree work.
  3. It ignores `node_modules/`, `.git/objects/` and all other files.
  4. Without the entry file at the start (the server shows the stored map), no `canChangeMap`
     exists. Then each file outside `node_modules/` and `.git/` is a change.
  5. 300 ms without a change give one signal: a save and a commit give one event, not ten.
  6. The server: `GET /api/map/events` (SSE, `streamSSE` of Hono). One observer serves all of the
     pages. The event `map-change` tells a change of `.antatlas/map.json`. The event `code-change`
     tells all other changes. `bin/antatlas-viz.ts` gives the observer to the server: the server
     does not import the feature (S19a).
  7. The page: `map-view/listen-to-code-changes.ts` (EventSource). On each event, and when the
     connection opens, it calls `updateOldMap` directly, with no check of the visibility of the tab.
     On `map-change`, it reads the map again, also at the same commit. It draws the map again only
     when the map is different. `focus` and `visibilitychange` stay as a second path.
  8. The server does not start the update itself: the page decides (S22).
  9. Clean up: a page that disconnects removes its subscription. The `close` of `startServer`
     closes the SSE streams and the observer.
  10. Tests: `tests/watch-code-changes.test.ts` on a temporary git repo:
      - a save of a project file gives 1 signal;
      - `README.md` and `node_modules/` give no signal;
      - a commit gives a signal, also in a linked worktree;
      - the mode without the entry file;
      - after `close`, no signal.
  11. More tests:
      - the SSE route and the removal of a subscription in `tests/http-server.test.ts`;
      - a full update with a fake namer does not start a second build;
      - the rule `watch-code-changes` in `tests/architecture.test.ts`: only `node:` modules,
        nothing from `src/`.
  12. Docs: `CLAUDE.md` → `Structure`, `## Decisions` of this file.
- Done when:
  - On a git copy of `sample-app`, the page is open, and nobody touches it. A save of
    `src/math.ts` shows the grey line «⏸ The map updates later…» in about 1 s. After `git commit`
    in the terminal, the page shows «Updating the map to main <commit>…», then the new map. No
    click, no reload and no return to the tab is necessary.
  - `git checkout HEAD~1` shows the line about HEAD at once. `git checkout main` removes it.
  - Two pages are open. They get the event, and one update runs. «Viewed» on one page removes the
    mark on the second page too, without a reload.
  - After the commit of the stage, the page updates the map itself (S22). Then «Collapse all» on
    the map of this repo shows `watch-code-changes` as a box. `scripts/gate.sh` passes.
- Result: the new feature `src/watch-code-changes/` (`watchCodeChanges`, `findGitFolders`) on
  `fs.watch` of Node, with no new dependency. The server gives the changes to the pages on
  `GET /api/map/events` (`share-code-changes.ts`, `streamSSE` of Hono). The page listens with
  `listen-to-code-changes.ts`. `findMapDifference` keeps the view when only the texts and the
  marks of the features change. A real run on a git copy of `sample-app`, with two open pages.
  Nobody clicked or returned to a page: the pages counted 0 events `focus` and `visibilitychange`.
  - A save of `src/math.ts` showed «⏸ The map updates later. Commit the changes in the project
    files first.» after 0.73 s.
  - `git commit` showed «Updating the map to main 5927c58…» after 0.58 s. The map before the
    namer came 0.7 s later (the event `map-change`). «✓ The map is updated to main 5927c58.» came
    after 4.8 s. The log showed one run of the namer for the two pages.
  - `git checkout HEAD~1` and `git checkout main` on a current map gave two checks of the status
    and no line: S22 shows a blocker only when the map needs an update. Thus the check of the line
    about HEAD used a branch: `main` moved while HEAD was on `feat`. The page showed «⏸ … HEAD is
    not at the last commit of "main". Switch to "main" first.» after 0.56 s. After
    `git checkout main`, the update started after 0.62 s.
  - «Viewed» on the second page changed «● 2 new» to «● 1 new» on the first page after 0.36 s,
    without a reload. The second page kept its selected feature.
  - The engine does not find `watch-code-changes` as a feature: the module imports only `node:`
    modules, thus its load has no branches (`## Later`). An entry of the feature file of this repo
    (`watchCodeChanges`, «Live code changes») gives it a box.
  - After the commit of the stage, a page of the dev server of the owner updated the map of this
    repo itself, and the namer described «Live code changes». «Collapse all» showed the box
    «◆ Live code changes ● new».
  - Two changes to the card: the observer watches all of `refs/heads/`, not only the target
    branch. It ignores the lock files of git: each commit writes `packed-refs.lock`.
  - 17 new tests and 7 new cases of the import rules.

### S23b — A live mark «✎ edited now» on each feature with uncommitted files, without a build

- Details: the second part of the card of S23 (see S23a). A Codex review of the card gave 8
  findings. The owner took all of them and said «go».
- The card, with the 8 findings:
  1. The status of the map (`src/code-map-contract/map-update-status-schema.ts`,
     `check-map-update.ts`) gets `changedFiles`: the project files with uncommitted changes. The
     field is absent when no file changed.
  2. `read-git-state.ts` combines the staged changes, the unstaged changes and the new files. A
     staged change counts also when the working copy is the same as HEAD.
  3. The observer watches `index` in the git folder of the working tree: a change of the index
     alone gives a signal.
  4. Without the entry file, the status of the stored map still comes: the changed files of the
     modules of the map, and a blocker that stops the update until the entry file is there.
  5. The page reads `changedFiles` on each event in a request of its own, also during an update.
     The page runs one update at a time, as before.
  6. `map-view/find-edited-features.ts`: the features whose `modules` have a changed file. A shared
     file marks each feature that uses it.
  7. The mark «✎ edited now» on the box, in the search list, and in `FeaturePanel` with the list of
     the edited files. The header shows the number: «✎ 2 edited».
  8. The live mark goes away with the commit. After the update of the map of the target branch,
     the features with changed code get the mark of S21: `changed`, or `new` for a feature that the
     user did not review.
- Done when:
  - A git copy of `sample-app` with the entries «Count down», «Store» and «Report», and a stored map
    on `main`. «Store» and «Report» both use `src/log.ts`. A save of `src/log.ts` marks both boxes
    and both lines of the search, and the header shows «✎ 2 edited». The panel of the selected
    feature lists the edited file. The stored map does not change.
  - `git checkout -- src/log.ts` removes the marks. A new save of `src/math.ts` and a commit on
    `main`: the live mark goes away, and «Count down» gets «● changed».
  - A save during an update of the map shows the mark before the end of the update.
  - `scripts/gate.sh` passes.
- Result: the status gives `changedFiles` (`check-map-update.ts`), also without the entry file
  (`checkStoredMapWithoutEntry`). `read-git-state.ts` counts the staged and the unstaged changes.
  The observer watches the index. `findEditedFeatures` gives the marks «✎ edited» on the box, in
  the search, in `FeaturePanel` and in the header. A real run on a git copy of `sample-app` with
  «Count down», «Store» and «Report», without a click or a return to the page:
  - A save of `src/log.ts` showed «✎ 2 edited» and `src/log.ts` in the panel of «Store» after
    0.47 s. The boxes «◆ Store ✎ edited» and «◆ Report ● new ✎ edited» came at the same time. The
    search showed «Store ✎ edited» and «Report ● new ✎ edited». The stored map did not change.
  - `git checkout -- src/log.ts` removed the marks after 0.46 s. A save of `src/math.ts` marked
    «Count down» after 0.42 s. After the commit, the update started after 0.49 s, the live mark
    went away, and «Count down» got «● changed».
  - A save of `src/log.ts` during the update showed «✎ 2 edited» after 0.57 s, 2.4 s before the
    end of the update.
  - 8 new tests.

### S24 — The branch of a new or changed feature is open and green: each new module, not only the first

- Details: a Codex review of the card gave 8 findings. The owner took all of them and said «go».
- The card, with the 8 findings:
  1. The map contract (`code-map-schema.ts`): a feature gets the optional field `changedModules`:
     the modules of a `changed` feature that changed after the last review. An empty list is `[]`.
     Without the field, each module of a `changed` feature counts (a map before S24, or git does
     not know the earlier commit). A `new` feature has no field: its full branch is new.
  2. `mark-changed-features.ts`: `changedModules` is the files of the modules of the new map and of
     the earlier map that are in the `git diff` between the two commits. An earlier mark that the
     user did not review adds its files. An earlier `changed` mark without the field keeps no field.
  3. «Viewed» removes `change` and `changedModules`: in the stored map and in the state of the page.
  4. `map-view/find-changed-branches.ts` (`findChangedBranches`), on the tree of the page
     (`findNestedFeatureBranch`, `findPathsTo`): for each marked feature, the nodes to open (the
     path from the root, the branch, and the paths to the green shared nodes) and the green nodes.
     `new`, or `changed` without the field: each node of the branch. `changed` with the field: each
     node of the branch and of the shared code (`sharedNodes`) whose file is in the field.
  5. The page opens these branches when it shows a map, also a large tree that it collapses. A map
     with the same tree and new marks opens the branches of the new marks only.
  6. The green background on each node of new or changed code. The marks «● new» and «● changed»
     are both green: the text tells the difference. «✎ edited» stays over the green.
- Done when:
  - A git copy of `sample-app` with the entries «Count down», «Store» and «Report», and a stored map
    on `main`. A commit changes `src/log.ts`: the branches of «Store» and «Report» are open. In the
    branch of «Store», the nodes of `src/log.ts` are green, and the nodes of `src/store.ts` are not.
  - A commit adds «Audit»: `src/index.ts` calls `audit` in `src/audit.ts`, and `audit` calls a
    function of `src/audit-format.ts`. Its branch is open, and the nodes of both modules are green.
    In a small window, where the page collapses the features, these branches are open too.
  - «Viewed» on «Audit» removes its green without a reload, and the collapsed nodes stay.
    `scripts/gate.sh` passes.
- Result: the stored map gives `changedModules` to each `changed` feature (`markChangedFeatures`).
  `findChangedBranches` gives the green nodes and the open branches on the tree of the page. The
  marks «● new» and «● changed» are green. A Codex review of the card gave 8 findings; the owner
  took all of them. A real run on a git copy of `sample-app` with «Count down», «Store» and
  «Report». The server ran without `claude` in `PATH`: the namer stopped at once, and the map was
  stored. Without a click or a return to the page:
  - A commit of `src/log.ts`: «Store» and «Report» got «● changed». In the branch of «Store», the
    `log` node (`repeat`) and its shared code below `createSink` were green; `Store.save` and
    `Sink.write` (`src/store.ts`) were not.
  - A commit of «Audit»: `audit` (`src/audit.ts`) and `formatAudit` (`src/audit-format.ts`) were
    both green. The marks of «Store» and «Report» stayed with `src/log.ts`.
  - In a window of 520 × 420, the page collapsed «Count down» only: the branches of «Store»,
    «Report» and «Audit» stayed open.
  - «Viewed» on «Audit» removed its green at once. «Count down» stayed collapsed. The stored map
    had no `change` and no `changedModules` on «Audit».
  - 14 new tests and 1 changed test.

### S25 — Changed code of a module that existed is blue, new code is green

- Details: after a Codex review of the card, the owner said that the changes stay blue. Only the new
  modules and the new features are green. Then the owner said «go».
- The card, with the findings 1–6 and 8 of the Codex review (the finding 7 is not necessary: an old
  mark without a list stays blue):
  1. The color of a node of a `new` or `changed` feature comes from the file of the node:
     - a new file (it did not exist at the last review) is green;
     - a file that existed and changed is blue, also in the branch of a `new` feature;
     - a file that existed and did not change has no color, also in the branch of a `new` feature.
       This changes S24, where each node of the branch of a `new` feature was green;
     - a node with the two colors is blue: the changes stay blue.
     The outline and the mark «● new» of a new feature are green. The outline and the mark
     «● changed» of a changed feature are blue, as in S21.
  2. `read-git-state.ts`: the diff between two commits gives the added files too
     (`git diff --name-status --no-renames -z --relative <from> <to> -- .`, the status `A`). A
     renamed file is new. A test uses a repo in a folder of a git repo.
  3. `update-map.ts` gives the added files to `markChangedFeatures`. Each changed file goes to the
     marks and to `markStaleFeatures`, as before.
  4. The map contract: a `new` feature can have `changedModules` too. The new optional field
     `newModules` is a part of `changedModules`; the schema checks it. A `new` feature without the
     list (an old map, or git does not know the earlier commit): its full branch is green, as in
     S24. A `changed` feature without the list: its full branch is blue.
  5. `mark-changed-features.ts`: on a `new` or `changed` feature, `changedModules` is the files of
     the feature in the diff, and the files of the earlier mark that the user did not review.
     `newModules` is the files of them that the diff added, and the earlier `newModules`.
  6. `find-changed-branches.ts` gives `newNodes` and `changedNodes`. `App.tsx` gives the two sets
     to `MapView.tsx`. `MapView.tsx` gives a node one class: `tree-node--new-code` or
     `tree-node--changed-code`.
  7. «Viewed» removes `newModules` too. `findNewlyMarkedFeatures` sees a change of `newModules`.
  8. In `## Decisions`, the color rule of S25 replaces the line of S24 about green.
- Done when:
  - A commit: `log` in `src/log.ts` calls `formatLine` of the new file `src/log-format.ts`. In the
    branch of «Store», the nodes of `src/log.ts` are blue, the nodes of `src/log-format.ts` are
    green, and the nodes of `src/store.ts` have no color. The mark «● changed» is blue.
  - A commit adds «Audit»: `src/index.ts` calls `audit` of the new file `src/audit.ts`. `audit`
    calls `formatAudit` of the new file `src/audit-format.ts` and `double` of `src/math.ts`. The
    nodes of `audit.ts` and `audit-format.ts` are green. The node `double` below «Audit» has no
    color. The outline and the mark «● new» are green.
  - «Viewed» on «Audit» removes its green without a reload. After «Viewed» on «Store», the nodes
    of `src/log.ts` that «Report» runs stay blue. `scripts/gate.sh` passes.
- Result: the stored map gives `newModules` to each `new` or `changed` feature with new files
  (`markChangedFeatures`, from `git diff --name-status`). `findChangedBranches` gives the green
  nodes of new code and the blue nodes of changed code. A Codex review of the card gave 8
  findings; the owner took the color rule, and the card took 7 findings. A real run on a git copy
  of `sample-app` with «Count down», «Store» and «Report», on port 4760, without `claude` in `PATH`.
  The page updated the map itself after each commit:
  - A commit of `src/log.ts` and the new `src/log-format.ts`: «Store» and «Report» got a blue
    outline and a blue «● changed». The `log` nodes (`src/log.ts`) were blue, `formatLine`
    (`src/log-format.ts`) was green, and `Store.save` and `Sink.write` had no color.
  - A commit of «Audit»: `audit` and `formatAudit` were green, the outline and «● new» were green,
    and the `double` node below «Audit» had no color.
  - «Viewed» on «Audit» removed its green without a reload. «Viewed» on «Store» removed the blue
    of its own `log` node. The `log` node that «Report» runs stayed blue, and `formatLine` stayed
    green. The stored map had no `change`, `changedModules` or `newModules` on «Audit» and «Store».
  - 12 new tests and 8 changed tests.

### S26 — Move the requests of the map and of the status into a hook of their own

- Details: the idea came from `## Later`. A Codex review of the card gave 7 findings. Claude dropped
  one (the trailer is a rule of each stage). The owner took the others.
- The card, with the findings 1–6 of the Codex review:
  1. The new file `src/show-code-map/web-page/map-view/use-stored-map.ts` holds the hook
     `useStoredMap({ showMap, onLoadError })`. It gives `{ updateProgress, changedFiles }`.
  2. The hook gets these parts of `App.tsx`: the requests `fetchMap`, `fetchMapStatus` and
     `requestMapUpdate`, the counters of the requests, `isCheckingUpdate`, `hasSkippedCheck`,
     `reloadMap`, `readMapStatus`, `checkAndUpdateMap`, `updateOldMap`, the first load,
     `listenToCodeChanges`, the listeners of `visibilitychange` and `focus`, the timer of the
     message of a good update, `formatWaiting` and `formatError`.
  3. `App.tsx` keeps the view: `showMap`, `showChangedMap`, `showMapCount`, `shownMap` («Viewed»
     uses it), the collapse, the layout, the selected feature and the review. It gives
     `showChangedMap` to the hook as `showMap`.
  4. The first load keeps its rule: the page ignores its answer only when the hook gave a newer map
     to the page. A newer request that fails does not stop the first map.
  5. The hook compares the commit of the status with the last map that the page showed. It keeps a
     map only after `showMap` ends without an error: a map that ELK cannot lay out is read again.
  6. The hook keeps the last functions of the page in a `ref`. Thus the `EventSource` does not
     connect again after each render.
  7. No test for the hook: it needs `jsdom` and `@testing-library/react`, new dependencies. The
     tests of the order of the requests go to `## Later`. The line of `## Later` for S26 goes away.
  8. `CLAUDE.md` → `Structure` tells the new file. The commit holds the texts of the namer in
     `.antatlas/features.json` too.
- Done when:
  - `App.tsx` has no `fetchMap`, `fetchMapStatus`, `requestMapUpdate` and `listenToCodeChanges`,
    and no counters of these requests. `scripts/gate.sh` passes.
  - A real run on a git copy of `sample-app`, on port 4860. A fake `claude` in `PATH` waits 20 s.
    The first commit changes the code of a feature that needs a text, so the namer runs:
    - the page opens with the map;
    - a save of a file shows «✎ edited», also during an update;
    - a commit while the first `POST /api/map/build` waits gives a second `POST /api/map/build`.
      The header of the two tabs shows the second commit without a reload;
    - after «Viewed», the selected feature and the collapsed branches stay, and the mark goes away
      in the second tab without a reload.
- Result: `useStoredMap` (`src/show-code-map/web-page/map-view/use-stored-map.ts`) holds the
  requests of the map and of its status. `App.tsx` has 331 lines (510 before) and keeps only the
  view. A Codex review of the card gave 7 findings; the owner took the 6 that Claude verified. A
  real run on a git copy of `sample-app` with «Count down», «Store» and «Report», on port 4860.
  The fake `claude` waited 30 s, not 20 s, to give more time for the steps in the browser:
  - the page opened with the map at `b6d3493`. A save of `src/log.ts` gave «✎ 2 edited»;
  - a commit of it started the update. A save of `src/math.ts` during the update gave «✎ 1 edited»;
  - a commit during the first `POST /api/map/build` gave a second `POST /api/map/build` in each
    tab. The two tabs showed `3a181f8` without a reload;
  - «Viewed» on «Count down» removed its mark. The feature stayed selected, and `loadConfig` stayed
    collapsed. The second tab showed «● 2 new» without a reload.

### S27 — Group the features under their parent features in the search list

- Details: the users of the tool are developers.
  Before S27, the list of `cc_api` has 41 features, and only 7 fit on the screen. Each line
  repeats the path of the parent, and the description takes two more lines. A Codex review of the
  card gave 9 findings. Claude dropped one (the stages add their own test files). The owner took
  the others.
- The card, with the findings 1–8 of the Codex review:
  1. The list is a tree by `parent`. A feature at the top is the header of a group: a chevron, the
     name, and the number of the features below it. A feature below shows only its own name, with
     an indent. The depth has no limit. A feature without children has no chevron.
  2. Each feature has one line: the name and the marks (`● new`, `● changed`, `✎ edited`) at the
     left, `nodeName` in a monospace font at the right. A panel at the bottom of the list shows the
     `location` and the description of the active feature. Thus the lines keep their height.
  3. Without a query, the groups are collapsed: the list is a table of contents of the product.
     Each feature above the selected feature is open. A collapsed group shows the sum of the marks
     below it (`● 2 ✎ 1`).
  4. With a query, all of the groups are open, without chevrons. A feature matches by its path,
     its `nodeName` or its file (`location`). A match shows all of the features below it. A group
     that is in the list only for a match below it is pale. The page shows the matched text in
     bold.
  5. The keys: `↑`/`↓` move the active line, `Enter` selects, `Escape` closes. `→` and `←` act on
     the tree only when the field has no query: `→` opens a group or moves to its first feature,
     `←` closes a group or moves to the parent. With a query, `←`/`→` move the cursor in the text.
  6. A click on a line selects the feature, also a group. A click on the chevron only opens or
     closes the group: its `onMouseDown` stops the event, the list stays open, and the selection
     does not change. ARIA: `role="tree"` and `treeitem` with `aria-level` and `aria-expanded`.
  7. The text of the field and the filter are two values. After a selection, the field shows the
     path, and the filter is empty until the user types. On a focus, the page selects all of the
     text, and the list shows the full tree with the selected feature active.
  8. The new file `src/show-code-map/web-page/map-view/group-features.ts` holds the pure function
     `groupFeatures(items, query, expandedIds)`: the visible lines of the tree. The tests are in
     `tests/group-features.test.ts`. `filterFeatures` finds the `location` too. The map, the
     schema and the server do not change.
- Done when:
  - On `cc_api`, the empty field shows 8 lines at the top: 6 groups and 2 features without
    children. The query `chat` shows the matches in their groups. The query `userRouter` shows
    «Account and sign-in» with its 12 features.
  - `→`/`←` open and close a group, and move to a child and to the parent. `Enter` and a click
    select a feature, also a group: the map highlights its branch, and the panel opens. A click on
    the chevron does not select. `scripts/gate.sh` passes.
  - In a window of 1400×900, the list shows 18 or more lines of one row. The panel at the bottom
    stays in its place when the list scrolls.
- Result: `groupFeatures` (`src/show-code-map/web-page/map-view/group-features.ts`) gives the
  visible lines of the tree, and `FeatureSearch.tsx` shows them with the keys and the panel of the
  active feature. A Codex review of the card gave 9 findings; the owner took the 8 that Claude
  verified. A real run on `cc_api` (port 4748, a window of 1400×900):
  - the empty field showed 8 lines: 6 groups with a chevron, and «AI historical figure replies» and
    «User reports» without one;
  - `→` opened «Account and sign-in», the next `→` moved to its first feature, `←` returned to the
    group, and the next `←` closed it. A click on the chevron of «Character conversations» opened
    it and did not select it;
  - a click on «List my chats, pinned first» selected it: the panel opened, and the map highlighted
    5 nodes. A new focus selected all of the text and showed the full tree with the feature active;
  - `chat` showed «Character conversations» as pale context with 6 matches, and «Chat messages» with
    its 3 features. With the query, `←` moved the cursor in the text. `userRouter` showed «Account
    and sign-in» with its 12 features, and `Enter` selected the group: the map highlighted 88 nodes;
  - with two open groups, the list showed 21 of 28 lines, each 26 px high. The panel at the bottom
    stayed at 610 px when the list scrolled by 170 px.
  - The maps of the run had no marks. Only `tests/group-features.test.ts` checks the sum of the marks
    of a collapsed group.

### S28a — The engine reads JSX: a component in JSX is a branch

- Details: the owner did not see a highlight for the commits of S26, S27 and their qa. Claude found
  two causes:
  1. The map has one entry: `bin/antatlas-viz.ts`. The server gives the page as static files, thus
     no call goes from the CLI into `src/show-code-map/web-page/`. The 37 modules of the features
     have no file of the page. The map was current: the update wrote it 40 seconds after the
     commit `bebbae7`.
  2. The engine does not read JSX. A map from `--entry src/show-code-map/web-page/main.tsx` stops
     at `App.tsx`: `<App />` is not a branch. A test with the checker found `App`, `MapView`,
     `FeatureSearch` and `FeaturePanel` from their JSX tags. This is also true in the inferred
     project of `main.tsx`: no `tsconfig.json` includes it.
- The owner accepted the split into S28a and S28b. The card of S28a:
  1. `open-call-graph.ts` (`collectReferences`): a JSX tag of a component (`<App />`,
     `<App>…</App>`) is a call of the function of the component. An HTML tag (`div`) and a
     component of `node_modules` (`StrictMode`) are not in the tree.
  2. A function in a JSX attribute (`onSelect={selectFeature}`) is an argument of a call: it is a
     branch when the function has a body.
  3. The new fixture `tests/fixtures/react-app/`: `main.tsx` → `App` → two components, a callback
     in an attribute, a tag of `react`. The tests are in `tests/typescript-calls.test.ts`.
  4. The schema, the walk and the page do not change.
- Done when:
  - `--entry src/show-code-map/web-page/main.tsx` builds the tree `main.tsx → App →
    FeatureSearch, MapUpdateBar, MapView, FeaturePanel` and the branches below them.
  - `scripts/gate.sh` passes.
- Result: `collectReferences` in `open-call-graph.ts` reads a JSX tag of a component as a call,
  and a name in a JSX attribute as an argument (`findComponentName` skips the HTML tags). The
  test of `tests/fixtures/react-app/` and a test of the page entry of this repo are in
  `tests/typescript-calls.test.ts`. A real run from `src/show-code-map/web-page/main.tsx`:
  - before S28a, the tree had 7 nodes: the loads of `App.tsx`, `use-stored-map.ts` and the schema;
  - after S28a, the tree has 138 nodes in 22 files. `App` has the components `FeatureSearch`,
    `MapUpdateBar`, `MapView` and `FeaturePanel`, and the hooks and the functions that it calls;
  - `scripts/gate.sh` passed.

### S28b — The map has more than one entry: the code of the page is in the map, and the page highlights its changes

- Details: the causes are in S28a. The card that the owner accepted with the split:
  1. The TypeScript adapter finds the entries: first as now (`bin`, `main`, the usual names), then
     the `<script type="module" src>` of each `index.html` of the repo. The search does not go
     into `node_modules`, `dist`, `build` and the folders that start with a dot. `--entry` gives
     one entry, as now.
  2. The contract of a language: `findEntryFile` becomes `findEntryFiles`, and
     `openCallGraph(repoPath, entryFiles)`. `CallGraph` has `roots` in place of `root`. The
     adapter keeps one project of the checker for each entry.
  3. The walk has one state for all of the roots. The code that the server and the page share
     (`code-map-contract/`) expands one time. The page gets `repeat` nodes for it.
  4. The schema: a map with one entry does not change (`cc_api` stays the same). With more than
     one entry, `root` is a node of the new kind `repo` with the name of the repo. Its children are
     the trees of the entries. The new field `entries` has all of the entry files. `entry` stays
     the first entry, thus an old `map.json` can be read.
  5. The rule of the features: in a map with more than one entry, the tree of an entry without a
     feature is one feature on the entry file. Thus the page gets a feature with all of its
     modules, and the marks «✎ edited», «● changed» and the blue and green nodes.
  6. `index.html` is a project file (`canChangeMap`, the observer). `check-map-update` and
     «Viewed» compare the list `entries`. The header of the page and the prompt of the namer show
     all of the entries.
  7. Tests: `typescript-entry`, `walk-call-tree`, `find-features`, `code-map-schema` (an old map
     without `entries`), `update-code-map` (a change of the list of the entries).
- The talk of S28b: a map from `main.tsx` already has 6 guessed features (the calls `find*` in
  `App`). Thus the rule of item 5 does not apply to the page, and `FeaturePanel.tsx` is in no
  feature. The owner said «go» for this change of item 5:
  - each entry after the first is a feature on its entry file. In the search, it counts as a node
    of the feature file: below it, the search finds only its actions;
  - the first entry keeps the rules of a map with one entry;
  - the guessed name of the feature is the path of the entry file. The namer gives the name.
  Other details of the card: `listRepoFiles` in `repo-files.ts` finds the `index.html` files. A
  `src` that starts with `/` is from the folder of `index.html` (the root of Vite). The node
  `repo` has `file: '.'` and `line: 1`. A map with one entry has no field `entries`. The body of
  `POST /api/features/review` has `entries` in place of `entry`. The new fixture is
  `tests/fixtures/server-and-page/`.
- Done when:
  - The map of this repo has two entries. The branch of the page `main.tsx → App → …` is below
    the node of the repo. The map of `cc_api` does not change.
  - On a copy of the repo in a temporary folder: an edit of `FeaturePanel.tsx` without a commit
    gives «✎ edited» to the feature of the page. After a commit, the feature is «● changed», and
    the node `FeaturePanel` is blue.
  - `scripts/gate.sh` passes.
- Result: the TypeScript adapter finds the entry files: the main entry file, then the module
  scripts of each `index.html` (`find-page-entry-files.ts`, `listRepoFiles`). The contract has
  `findEntryFiles`, `openCallGraph(repoPath, entryFiles)` and `CallGraph.roots`. The adapter keeps
  one project of the checker for each entry file. The walk makes the root `repo` for more than one
  entry file, and the shared code expands one time. The map has `entries`, and `listMapEntries`
  reads the entry files of a new or an old map. The status, «Viewed», the header, the CLI and the
  prompt of the namer use all of the entry files. A real run:
  - `cc_api`: the map of the old engine and the map of the new engine are the same, byte for byte;
  - a copy of this repo at the code of S28b (port 4848): the CLI and the header show two entry
    files. The root is `repo`, with `bin/antatlas-viz.ts` and the feature
    `src/show-code-map/web-page/main.tsx` (22 modules, `FeaturePanel.tsx` too) below it;
  - an edit of `FeaturePanel.tsx` gave «✎ edited» to the feature of the page in 1–2 seconds. After
    the commit, the page updated the map itself: the feature is «● changed» with
    `changedModules: [FeaturePanel.tsx]`, and the node `FeaturePanel` is blue
    (`tree-node--changed-code`). «Viewed» removed the mark;
  - the run had no `claude` in `PATH`: the namer gave only a problem, and the map was stored;
  - `scripts/gate.sh` passed.

### S29a — The page is clear to a non-technical person: the legend, the words of the marks, the keyboard, the header, the panel

- Details:

  - A vibe coder and a non-technical person understand the map and the page.
  - Claude analyses the page first, then proposes the options.
  - The new view is a tree of relations: humble, and a little fancy.
  - The new view is a theme. The current view stays the default theme. Add one more theme.

  - The `solo-designer` audit of the whole page gave 10 findings (`cc_api` and this repo, 1280 px
    and 375 px, the light and the dark scheme). A Codex review of the proposal gave 10 remarks.
    The owner took all of the remarks, and the recommendations of Claude for the open questions
    (`## Decisions` → S29).
  - The audit fixes, except the zoom of the first view (S06 stays): a legend; a word next to each
    color of a mark; the keyboard and the mouse on the map (no focus on the links, no drag, no
    delete, a visible focus); the counts of the header open the search with a filter; the panel
    closes with «Close» and Escape; the error tells the next step; the contrast of the marks; the
    button «Mark as viewed».
  - The new theme «Feature tree»: the app, its features and their actions from `features[].parent`,
    from the left to the right, without the code. A card shows the name and the first sentence of
    the description.
  - The work is more than 3 hours. The owner said «go» for the split: S29a has the audit fixes
    of the current page, and S29b has the new theme. S29a is first: the new theme uses its legend,
    the filter of the search and the panel.
- Done when:
  - On this repo and on `cc_api`, at 1280 px and 375 px, in the light and the dark scheme: the
    button «Legend» opens the legend, and Escape closes it. Each colored node has a word. Tab
    goes from the search to the boxes, and the focus is visible. A drag does not move a box, and
    Backspace does not remove it.
  - A click on «● 1 changed» in the header opens the search with only this feature and its
    parents. Escape closes the list, and a second Escape closes the panel.
  - `scripts/gate.sh` passes.
- Result: the legend (`MapLegend.tsx`, a dialog of the browser with 13 signs), the words «new code»
  and «changed code» on the boxes (`layoutTree` gives the color and the word from one state), the
  words in the sums of the search, no drag, no delete and no focus on the links of the map, a
  visible focus and a text for a screen reader on each box, the counts of the header as buttons
  (`FeatureMarkButtons.tsx`, a mark filter in `groupFeatures`), «Close» and Escape on the panel
  (the focus returns to the search field), the panel at the bottom below 640 px, «5 files», the
  error with «Reload», darker marks on the active line, dimmed boxes at 0.45, and «Mark as
  viewed». The zoom of the first view did not change (S06). A Codex review of the card gave 10
  remarks; the owner took all of them. A real run (port 4849 with `cc_api`, the marks given in the
  browser only; port 4848 with this repo and its uncommitted files), at 1280 px and 375 px, in the
  light and the dark scheme:
  - «Legend» opens the dialog, Escape closes it, and the focus returns to the button;
  - Tab from the search: «Legend», then `index.js`, `routes/index.js`, «Account and sign-in»; the
    focus ring is 2 px; Backspace and Delete keep 56 of 56 boxes; a drag does not move a box;
  - «● 1 changed» opens the list with «Account and sign-in» (context) and «Log in with email and
    password» only. Enter shows the panel with «5 files». A count opens the list again: Escape
    closes the list, a second Escape closes the panel, and the focus is in the search field;
  - the header is 47.5 px at 1280 px and 122 px at 375 px, with and without the counts; no
    horizontal scroll at 375 px; the panel is at the bottom at 375 px;
  - this repo: «✎ 1 edited» opens the feature «Interactive map page» with its edited files;
  - a `500` of `/api/map` shows the new error text, and «Reload» loads the map;
  - `scripts/gate.sh` passed.

### S29b — The second theme «Feature tree»: a tree of the features that a vibe coder and a non-technical person understand

- Details: the request, the audit and the review are in S29a. The decisions are in
  `## Decisions` → S29. The card that the owner accepted:
  - A radio group «Theme» («Classic», «Feature tree») in the header, before «Expand all». The
    page keeps the choice in `localStorage` (the key `antatlas-viz.theme`).
  - `data-theme="feature-tree"` on `<html>`, with its own colors for the light and the dark scheme.
    The colors of «Classic» do not change.
  - `map-view/layout-feature-tree.ts` (ELK `mrtree`, the direction `RIGHT`, the tree from
    `features[].parent`) and `map-view/FeatureTreeView.tsx` (a card: the name, the first sentence
    of the description, «4 actions ▸», the marks as words).
  - The theme uses the map data at once. `App.tsx` computes the layout of the code only for
    «Classic».
  - The zoom is 1, the features are in a column, and the user scrolls to the others. Below 640 px,
    the tree is an indented list (`groupFeatures`).
  - «Expand all» and «Collapse all» open and close the groups of the features. A selection in the
    search opens a collapsed parent.
  - The panel has «Show the code»: it opens «Classic» with the same feature.
- Done when:
  - `cc_api` in «Feature tree» at 1280 px shows the app card and 8 feature cards at the zoom 1,
    with readable names and descriptions and no code. A reload keeps the theme. A new port opens
    «Classic».
  - At 375 px, the list has no horizontal scroll. With the keyboard only: select the theme, open
    «Account and sign-in», read «Log in with email and password» in the panel, and open «Classic»
    with the same feature through «Show the code».
  - A search for a feature in a collapsed group opens the group, in the two color schemes.
- Result: the radio group «Theme» (`ThemeSwitch.tsx`, `store-theme-choice.ts`), the warm colors of
  «Feature tree» for the light and the dark scheme, `layout-feature-tree.ts` (one column for each
  level, a card in the middle of its cards; no ELK), `FeatureTreeView.tsx` (the cards with the name
  in a serif font, the first sentence, «N actions ▸» and the marks as tags; curved lines; the
  orange path to the selected card; a fade of 150 ms; the indented list below 640 px), «Show the
  code» in the panel, and a legend for each theme. «Classic» measures the full tree of a new map
  only when it shows it: «Feature tree» does not wait for the layout of the code. A click on a
  card selects it, and opens or closes its group; the card stays at its place. 11 new tests. A real
  run (port 4849 with `cc_api`, the marks given in the browser only; port 4848 with this repo):
  - the first visit shows «Classic» (15 boxes at the zoom 0.5, as S06). «Feature tree» shows the
    app card and 8 feature cards at the zoom 1, without the names of the code: the app card and
    5 cards fit into 800 px, and the user scrolls to the other 3. A reload keeps «Feature tree»;
    the port 4848 opens «Classic»;
  - «Collapse all» leaves 9 cards; a search for «Sign in with Apple» opens «Account and sign-in»
    (21 cards) and shows the card in the view, in the dark scheme too; «Expand all» shows 42 cards
    and the tags «● Changed», «● New», «⚠ Old description»;
  - «Show the code» checks «Classic», keeps the feature in the search field and the panel, and
    shows its highlighted branch (8 boxes) in the view;
  - at 375 px with the keyboard only: Tab to «Classic», `→` selects «Feature tree», 5 × Tab and
    Enter open «Account and sign-in», 7 × Tab and Enter show «Log in with email and password» in
    the panel, 15 × Tab and Enter on «Show the code» open «Classic» with it; no horizontal scroll;
  - `scripts/gate.sh` passed.

### S30 — A live tracker of the changes: the features with uncommitted changes pulse in yellow-orange, and a switch turns it on and off

- Details:
  - The page shows the uncommitted changes in progress.
  - The page highlights each feature with a change in progress in yellow-orange.
  - The highlight pulses a little: a change occurs there now.
  - A switch turns this function on and off.
- The card that the owner accepted («go»):
  - Amber, between yellow and orange, replaces the pale yellow of «✎ edited» in the two themes and
    the two color schemes. The text has a contrast of 4.5:1 or more. The orange ring of the
    selected feature (`--lit`) does not change.
  - A soft amber glow pulses around the box of «Classic», the card of «Feature tree» and the line
    of the narrow list, in a cycle of about 2 s. With `prefers-reduced-motion`, the outline is
    amber and does not pulse.
  - A switch «Live changes» in the header, next to «Theme» (`map-view/LiveChangesSwitch.tsx`,
    `role="switch"`). It is on by default. The page keeps the choice in `localStorage` (the key
    `antatlas-viz.live-changes`, `map-view/store-live-changes-choice.ts`). When the storage fails,
    the switch is on.
  - Off removes the full layer of the uncommitted changes: the amber, the pulse, and «✎ edited» on
    the boxes, the cards, the search, the panel and the count of the header. The marks «● new» and
    «● changed» and the automatic update of the map do not change.
  - The legend tells the amber pulse in the two themes.
- Done when:
  - A save of a file of a feature makes its box («Classic») and its card («Feature tree») pulse in
    amber after about 1 s, without a click. The selected feature keeps its orange ring.
  - «Live changes» off removes the pulse and each «✎ edited» at once; on shows them again; a reload
    keeps the choice. A commit stops the pulse.
  - With `prefers-reduced-motion`, the feature is amber without the pulse. `scripts/gate.sh`
    passes.
- Result: the switch «Live changes» (`LiveChangesSwitch.tsx`, `store-live-changes-choice.ts`),
  `markEditedFeatures` (no mark while the switch is off), and an amber glow that pulses around the
  box, the card and the line of the narrow list (`live-change-pulse`, 2 s). The background is
  amber. The text of «✎ edited» stays dark yellow (`#854d0e` since the qa of S30: `#a16207` had
  only 4.42:1 on the amber background): an amber text was too near to the orange of «⚠ Old
  description». The legend tells the pulse. 6 new tests. A real run on a git copy of
  `sample-app` with «Count down», «Store» and «Report» (port 4850; a fake `claude` in `PATH`, thus
  the namer wrote no text):
  - a save of `src/log.ts` showed «✎ 2 edited» and the amber cards «Store» and «Report» after
    0.56 s, without a click. The opacity of the glow went 0.15 → 0.75 → 0.15 in 2 s. The selected
    «Store» had the orange ring inside the amber glow. «Classic» showed the two amber boxes;
  - «Live changes» off: no amber box, no «✎ edited» in the header and the panel, and the key
    `antatlas-viz.live-changes` was `off`. A reload kept the switch off. Space on the switch turned
    it on again;
  - the dark scheme with `prefers-reduced-motion`: the glow had no animation and an opacity of 0.6;
  - at 375 px, the two lines of the list pulsed, and the page had no horizontal scroll;
  - a commit in the copy removed the pulse after 0.48 s, and «Store» and «Report» got «● Changed»;
  - `scripts/gate.sh` passed.

### S31a — A live view of the searches of an agent — the server: the observer of the agent logs and the stream of the searches

- Details:
  - The page shows, live, when an agent (Claude Code or Codex) searches the code (`grep` or
    another search).
  - The page shows the module where the agent searches.
  - The search has a highlight of its own, different from the highlight of the changes (S30).
  - The page highlights the files of the search while the agent searches in them.
  - The owner asked if the light can have the same time, more or less, as the search of a file. The
    logs tell the start and the end of each search command, not the time of each file. Thus the light follows the real time of the command.
- The card that the owner accepted («go», with the 10 findings of the Codex review of the card):
  - A new feature `src/watch-agent-searches/` with a rule in `tests/architecture.test.ts`:
    `watchAgentSearches(repoPath, { logFolders, onAgentSearch }) → { close }`.
  - `follow-log-lines.ts`: `fs.watch` with `recursive` on each log folder, only the `.jsonl` files.
    The sizes at the start skip the old lines. A new file is read from byte 0. A partial line
    waits for the next write. A missing folder is skipped.
  - `find-agent-log-folders.ts`: `$CLAUDE_CONFIG_DIR/projects` (default `~/.claude/projects`) and
    `$CODEX_HOME/sessions` (default `~/.codex/sessions`).
  - `read-claude-code-searches.ts`: a `tool_use` of `Grep`, `Glob`, or `Bash` with a search command
    is the start; its `tool_result` is the end. The times are the times of the two records.
  - `read-codex-searches.ts`: an `item_completed` of a `CommandExecution` gives the start and the end
    from `started_at_ms` and `completed_at_ms`.
  - `find-search-commands.ts`: the search commands of a shell command (`grep`, `egrep`, `fgrep`,
    `rg`, `git grep`, `ag`, `ack`, `find`, `fd`, also after `xargs`). The separators count only
    outside the quotes and the escapes. A `cd` changes the folder of the next parts.
  - `find-searched-files.ts`: a path starts from the folder of the record (`cwd`) and each `cd`.
    Only a file or a folder that is really inside the repo counts. The start gives the named files
    and folders (not the repo root). The end gives the files with a match and the named files.
  - The contract `src/code-map-contract/agent-search-event-schema.ts`:
    `{ id, agent, phase, startedAt, endedAt?, summary, files, folders }`. `summary` is the tool and
    the pattern, 80 characters or fewer. The output of the command does not go to the page.
  - The server: `GET /api/agent-searches/events` (server-sent events `agent-search`) and
    `share-agent-searches.ts`. `close` of `startServer` stops the observer and ends the streams.
    `bin/antatlas-viz.ts` gives the observer to the server.
  - The tests use log lines that the test writes, with the real structure and without the ids and
    the paths of the owner.
- Done when:
  - Claude Code runs `rg X src/watch-code-changes/` in the repo: `curl -N` on
    `/api/agent-searches/events` shows a `start` event with the folder, then an `end` event with
    the files with a match and the times of the log.
  - A search of Codex gives a `start` event and an `end` event with the times of its log.
  - A search in another repo gives no event. `scripts/gate.sh` passes.
- Result: the feature `src/watch-agent-searches/`, the contract `agent-search-event-schema.ts`,
  the route `GET /api/agent-searches/events` and `share-agent-searches.ts`. A Codex review of the
  card gave 10 findings; the owner took all of them. 43 new tests. A probe showed that Claude Code
  writes the record of a tool call before the tool runs: the start is live. A real run on this repo
  (port 4851, `curl -N` on the stream):
  - Claude Code ran `rg -n watchFolder src/watch-code-changes/` at …225.94 s. The `start` event with
    the folder came at …226.05 s. The `end` event with `watch-code-changes.ts` came at …226.76 s:
    0.42 s after the end of the command;
  - `codex exec` ran `rg -n 'shareAgentSearches' src/show-code-map`. The `start` and the `end`
    came together, with the folder, the two files with a match and `started_at_ms` and
    `completed_at_ms` of its log. Codex wrote its record 3 s after the command;
  - the run found two false searches, and the stage fixed them. `cat out.txt | grep -v x` filters
    a text: it is not a search now. `cd "$other" && rg x src` searched another folder, but
    `repo/$other/src` was inside the repo: a folder with a variable is not known now;
  - after the fixes, a search of the same paths in another folder gave no event, and
    `grep -rln AGENT_SEARCH_EVENT src` gave the folder `src`, then the two files;
  - `scripts/gate.sh` passed.
- The qa of S31a and S31b (a Codex review) fixed four errors of the server:
  - a log folder or a subfolder that the server cannot read stopped the start of the server. Now
    only the searches of that agent give no light, and the server writes the error to its log;
  - a `cd` in a subshell changed the folder after the subshell: `(cd /tmp && ls); rg foo src`;
  - a `<<` inside the quotes (`rg '<<EOF' src`) started a here-document, and the reader skipped
    the next lines of the command;
  - a command of Codex without a shell lost a word with a space: the reader now quotes each word.

### S31b — A live view of the searches of an agent — the page: the files where Claude Code or Codex searches light up in violet

- Details: the details of S31a.
- The card that the owner accepted («go», with the findings of the Codex review of the card):
  - Violet: it is not amber (edited), orange (selected), green (new) or blue (changed).
  - Two states. «Searching now»: a bright violet pulse from the real start to the real end of the
    command (Codex: for its real time, after the end). «Searched»: a trace that fades in 10 s.
  - The start lights the named files and folders. The end lights the files with a match.
  - «Classic»: the class `tree-node--searched` on the box of each searched file, and on the box of
    its feature. A collapsed node lights the box of its feature. A file without a node is only in
    the count of the header. «Feature tree»: the card of the feature. The narrow list: its line.
  - The header: «🔍 Claude Code: `rg findFeature` → 3 files · 0.84 s», and «searching…» during the
    search.
  - The switch «Live changes» turns this layer on and off too. The legend tells the violet sign.
  - With `prefers-reduced-motion`, a violet outline without the pulse. The text has a contrast of
    4.5:1 or more in the two themes and the two color schemes.
  - `listen-to-agent-searches.ts`, `use-agent-searches.ts` (the clock behind an interface for the
    tests) and `markSearchedFeatures`, as `markEditedFeatures`.
- Done when:
  - Claude Code runs `rg X src/watch-code-changes/`: the boxes of the folder pulse in violet for
    the real time of the command, then the files with a match keep a trace that fades in 10 s.
  - A search of Codex gives the same light, after the end of the command.
  - The header names the agent, the search and its real time. «Live changes» off hides the violet
    layer. `scripts/gate.sh` passes.
  - A search with a named folder (`grep -rn foo src/`) does not light each file of the folder.
    Only the named files and the files with a match get the light (added by fix).
- Result: `find-search-lights.ts` (the pulse for the real time, the trace in 5 steps of 2 s),
  `find-searched-features.ts` (the light of the boxes and the cards), `use-agent-searches.ts`,
  `listen-to-agent-searches.ts` and `AgentSearchStatus.tsx`. The light is a class on the boxes
  after the layout: ELK does not compute the layout again for each search. The line of the last
  search is at the top of the map, not in the header: in the header, the line changed the height
  of the header at each search (S29a). 10 new tests. During the build the owner said that the
  page no longer showed the module where Claude works. The cause: the 5 new files of S31b were in no
  feature of the map, thus «✎ edited» had no feature. The edit of `App.tsx` showed the page in amber again.
  A real run on this repo (port 4851, Playwright):
  - a separate agent (`claude -p`) ran `rg -n findTarget src/build-code-map && sleep 10`: the line
    showed «Claude Code: rg findTarget searching…», and each box of `src/build-code-map` and its
    features pulsed in violet. After the end: «→ 2 files · 10.90 s», and only the features of the
    two files with a match kept the trace. After 10 s, no box had a light;
  - «Feature tree»: the cards «Live code changes», «Watch a folder for file changes» and «Watch
    commits and branch switches» got the light of a search; the amber card «Interactive map page»
    stayed amber next to them;
  - «Live changes» off: a search gave no light and no line;
  - 375 px, the dark scheme and `prefers-reduced-motion`: the lines of the list had the violet
    outline without the pulse and without the transition; the text of the line had 8.68:1; no
    horizontal scroll;
  - `codex exec` ran `rg -n -l 'queueAgentSearches' src/show-code-map`: «Codex: rg
    queueAgentSearches → 2 files · 0.00 s», and the cards «Code map web viewer» and «Send agent
    searches to open pages» got the trace;
  - `scripts/gate.sh` passed.
- The qa of S31a and S31b: on a narrow screen, a long search made the result «→ 2 files · 3.31 s»
  invisible. Now only the search gets shorter, and the result stays.

### S32 — The sub-features of a large feature: find them, name them and describe them; describe the features that have no description

- Details: Claude found two causes:
  1. The page is the second entry point. The rule of S28b finds its actions only in the direct
     children of `main.tsx`: the load of `App.tsx` and `App`. The work is in the 49 calls of
     `App`, and their names make no groups. The namer only names the features that the engine
     finds. Thus «Interactive map page» holds all of its 35 modules.
  2. The observer of the searches of the agents (`watchAgentSearches`, S31a) is in no feature:
     `src/watch-agent-searches/index.ts` only exports, thus its load is not in the tree. It is the
     same problem as `watchCodeChanges` of S23a.
- The card that the owner accepted («go», with the 8 findings of the Codex review of the card):
  - Commit the earlier text of the namer in `.antatlas/features.json` first (`chore:`).
  - `src/code-map-contract/find-features-to-split.ts` (`findFeaturesToSplit`): a feature with no
    feature below it and 15 modules or more. A large sub-feature gets a split in a later run of
    the namer.
  - The namer sends a request of a new kind for such a feature (`name-features.ts`). The model
    gets the tree of the calls of the feature with the id of each node, and the code of its files.
    It chooses 2 to 8 sub-features: the node where a part of the product starts, with a name and
    a description in ASD-STE100.
  - A sub-feature node has no `mark`, is not `isAbstract`, is not a file, is in the branch of the
    feature and is not the feature node. One chosen node is not in the branch of another. The
    entry of each sub-feature must find its node (`findNamedFeatureNode`). `zod` checks the answer.
  - The sub-features are new entries of `.antatlas/features.json` (`addTextsToNamedFeatures`).
    The engine makes a feature from each entry. The engine, the schema and the page do not change.
  - `findGroupsToName` counts the features to split. Thus `runNamer` and `updateMap` run the namer
    also when each feature has a current description. The anchors of the new sub-features go into
    `describedFeatures`: their descriptions are current also without an earlier map.
  - An entry of the feature file for `watchAgentSearches` («Live agent searches»), as for
    `watchCodeChanges`. The namer gives its description.
  - Tests: the rule of the split; the request of the split with a fake model; `runNamer` on a map
    where each feature has a description; a first run without a stored map; `updateMap` runs the
    namer for a split.
  - The real run is in a copy of the repo with the code of the stage in a commit: `name`, then
    `build`. The new entries of `.antatlas/features.json` go into the commit of the stage.
- Done when:
  - In `.antatlas/map.json`, «Interactive map page» has 2 to 8 sub-features with a name and a
    description. The parent of each is the page. The page shows them in «Classic» and in «Feature
    tree».
  - The files of `src/watch-agent-searches/` that are in the tree are in a feature with a
    description. Each feature of the map has a description. The old texts do not change.
  - `scripts/gate.sh` passes.
- Result: `findFeaturesToSplit` (`src/code-map-contract/find-features-to-split.ts`) finds a large
  feature without smaller features. The namer sends a request of a split for it
  (`findGroupsToSplit`, `splitFeature` in `name-features.ts`). The model chooses 2 to 8 nodes of
  `findSubFeatureNodes`, and the schema refuses a node below another chosen node. The sub-features
  are new entries of the feature file. `runNamer` counts the splits and gives the anchors of the
  new sub-features (`findNodeAnchors`). `updateMap` runs the namer also for a split. The feature
  file has the entry «Live agent searches» (`watchAgentSearches`). A Codex review of the card gave
  8 findings; the owner took all of them. A real run in a copy of the repo with the code in a
  commit:
  - `name` with `claude-opus-5-5` gave 8 sub-features of «Interactive map page»: «Load and update
    the stored map», «Show agent searches as lights», «Change the map theme», «Find a feature in
    the list», «Show the code tree», «Show the feature tree», «Show the selected feature panel»,
    «Mark a feature as viewed». It gave a description to «Live agent searches»;
  - a second copy with the final feature file: `name` had nothing to do, and `build` stored the map
    with 37 features. The parent of each sub-feature is the page, and no feature needs a split.
    «Live agent searches» holds the 5 files of `src/watch-agent-searches/` that are in the tree.
    Each feature has a description, and the commit of the stage changes no old text;
  - the page at port 4850: «Feature tree» shows the page with its 8 sub-features, also in the list
    at 600 px. «Classic» shows a box ◆ for each sub-feature and for «Live agent searches»;
  - the code of the stage changed the modules of 8 features: `build` marked their descriptions as
    old and the namer gave them new texts in the copy, as after each stage;
  - `scripts/gate.sh` passed.

### S33 — A button «viewed all»: one click marks all of the new and changed features as viewed

- Details: the owner said «go» for the card:
  - Commit the earlier text of the namer in `.antatlas/features.json` first (`chore:`).
  - `markAllFeaturesReviewed` in `src/review-feature-changes/mark-feature-reviewed.ts`: one write
    removes `change`, `changedModules` and `newModules` of each feature. The same check of the
    commit and of the entry files as `markFeatureReviewed`. No write when no feature has a mark.
  - The route `POST /api/features/review-all` (`{ commit, entries }`), behind `originGuard`.
  - The page: the button «✓ Mark all as viewed» next to the counts of the header, only when a
    feature is `new` or `changed`. «✎ edited» stays: it is a live mark, not a mark of the map.
  - No confirmation: the owner asks for one click.
- Done when:
  - With «● 1 new · ● 1 changed» in the header, one click on «Mark all as viewed» removes the
    counts, the marks of the boxes and the button. «✎ edited» stays.
  - `map.json` has no `change`. After a reload of the page, the marks do not return.
  - `scripts/gate.sh` passes.
- Result: `markAllFeaturesReviewed` in `src/review-feature-changes/mark-feature-reviewed.ts` uses
  the same check of the map and the same write as `markFeatureReviewed` (`storeReview`). The route
  `POST /api/features/review-all`, `requestAllFeaturesReview` and the button «✓ Mark all as
  viewed» of `FeatureMarkButtons.tsx`. `App.tsx` has one function for the two reviews
  (`startReview`). A problem shows in a line below the header. 7 new tests. A real run on a git copy
  of `sample-app` at port 4851:
  - the header showed «● 1 new», «● 1 changed», «✎ 2 edited» and the button. One click removed
    the two counts, the marks of the cards and the button. «✎ 2 edited» stayed;
  - `map.json` had no `change`, at the same commit, and the file kept the time of the build. After
    a reload, the marks did not return;
  - one more commit gave «● 1 changed» in «Classic». One click removed the mark and the blue code,
    and the view stayed at the same place;
  - the real server refused an old commit (409), a page of another site (403) and a body without
    `entries` (400);
  - `scripts/gate.sh` passed.

### S34 — Sub-features at each depth: a check of all of the features, and a split as deep as the code allows

- Details: the causes of the 2 levels are in
  `## Review`. The owner said «go» for the card with the 7 findings of the Codex review:
  - `findFeaturesToSplit(map)` (`src/code-map-contract/find-features-to-split.ts`): a feature with
    10 functions of its own or more (`MIN_FUNCTIONS_TO_SPLIT`). A function of its own is a node of
    its branch without the branches of the features below it: not the load of a file, no mark
    (`repeat`, `recursion`), not `isAbstract`. The rule has no limit of depth.
  - A feature that has sub-features is in the rule too, when the rest of its code is large. The
    model then chooses new sub-features only in the rest: not in the branch of a smaller feature,
    and not on a node above a smaller feature. The guard of the write lets them in when the entries
    below the feature are the same as at the read.
  - `runNamer` works in rounds: it builds the map again after each write and splits the new large
    features. A round continues only when the new map has new features. When the work stays and a
    round gives no new feature, the namer stops with `isComplete: false`. The anchors of the
    described features of all of the rounds go to the update of the map.
  - The prompt of a split tells the number of the functions, and the smaller features of a feature
    that has them.
  - `updateMap` gives the map to `findFeaturesToSplit`. The namer and `check` also need 2 separate
    start nodes (`hasSeparateNodes`).
  - `antatlas-viz check --repo <path>`: reads `.antatlas/map.json` without the model. It shows the
    branch and the commit of the map, a warning when the map is not current, and the tree of the
    features with the level, the functions and «needs a split». The exit code is 1 when a feature
    needs a split, and 2 without a stored map.
  - The update of the map at each new commit of the target branch is the periodic check. A split
    that stays incomplete waits for the next commit: `check` shows it, and `antatlas-viz name`
    runs it again.
  - The features on the load of a file without functions of their own (cause 4) go to `## Later`.
- Done when:
  - `antatlas-viz check --repo .` on the new stored map finds no feature that needs a split, and
    the tree has level 3 or deeper.
  - «Feature tree» and the list show the features of level 3 and deeper, with a name and a
    description, below their parent feature.
  - `scripts/gate.sh` passes.
- Result: `findFeaturesToSplit(map)` counts the functions of its own of each feature
  (`countOwnFunctions`, `MIN_FUNCTIONS_TO_SPLIT = 10`), at each depth and also in the rest of a
  feature with sub-features. `findSubFeatureNodes` skips the branches of the smaller features and
  the nodes above them. `runNamer` works in rounds. The command `antatlas-viz check`
  (`checkSubFeatures`, `runSubFeatureCheck`) shows the tree without the model. A Codex review of the
  card gave 8 findings: 7 were true, and the owner took all of them. 16 new tests; they replace the
  3 tests of the rule of the modules. A real run in a copy of the repo with the code in a commit:
  - before: `check` found 37 features, 2 levels and 11 features that need a split;
  - `build` with `claude-opus-5-5` ran 4 rounds: 56, 30, 8 and 8 new sub-features, and new texts for
    the 10 features whose code changed. No old entry lost its name or its text;
  - after: 141 features, 4 levels, and `check` found no feature that needs a split (exit code 0).
    Level 4: «Feature naming with AI › Ask the model for texts › Request names and descriptions for
    a group › Collect the code of the group files»;
  - the page at port 4848: «Feature tree» showed the cards of the 4 levels in 4 columns (13, 80, 42
    and 4 cards). The list at 600 px showed the 4 levels with their indents;
  - the rest of «Interactive map page» gave 32 more sub-features in rounds 1 to 4. The page now has
    40 sub-features, and about one half of them has 1 function (`## Later`);
  - `scripts/gate.sh` passed.

### S35 — A feature on the load of a module holds the code of the module

- Details: the owner asked Claude for a detailed plan of the items 4 and 5 of the qa after S34, and
  for the work on it. Both items were in
  `## Later` from S34. This stage is item 5:
  - The cause. An entry of the feature file with only `file` finds the load of the module. The
    load holds only the top-level code of the module. At the top of the tree, the parts give the
    work to the feature: the entry file calls the module. Deeper, a function of the parent module
    calls the module (`runMapUpdate` → `updateMap`). Thus the load gets no parts and no function.
  - The stored map has 6 such features of 141: «Build and keep a new map», «Check if the map is
    current», «Build the map of calls», «Naming rules and text limits», «Prepare the sub-feature
    check» and «Code map engine». The rule of the size cannot split them, and their code is in
    other features.
  - The engine does not guess a feature or an action on a load without code: a load with no parts
    and no function with code in its branch.
  - `findEmptyLoadFeatures(map)` in `src/code-map-contract/`: each feature on a load with no parts
    and no function of its own, with the main call into its module. The main call is a call of a
    function of the file from another file, in the branch of the feature above. It is not a
    feature. The call with the largest branch is the main call.
  - The namer moves the entry of each such feature to its main call, before the rounds and without
    the model. It adds `function` to the entry, and `line` when another node has the same file and
    name. The name and the description stay.
  - `updateMap` runs the namer when a feature can move (`hasNamerWork`).
  - A feature without a main call stays on the load. `antatlas-viz check` marks it «(no code of its
    own)».
  - On this repo: «Build and keep a new map» moves to `updateMap`, and «Check if the map is
    current» moves to `checkMapUpdate`, below it. The other 4 features stay: each function of
    their modules is a feature already.
  - A moved feature gets a new anchor. Thus it is «● new» until the user marks it as viewed.
- Done when:
  - `antatlas-viz check --repo .` on the new stored map shows «Build and keep a new map» with its
    functions (`updateMap`, `storeMap`, …) and «Check if the map is current» below it.
  - `check` marks the features without code «(no code of its own)».
  - `scripts/gate.sh` passes.
- Result: the engine does not guess a feature or an action on a load without code
  (`findChildrenWithCode` in `find-features.ts`). `findEmptyLoadFeatures` in
  `src/code-map-contract/find-empty-load-features.ts` finds each feature on a load without code and
  the main call into its module. `moveEmptyLoadEntries`
  (`src/name-and-describe-features/move-empty-load-entries.ts`) moves the entries before the rounds
  of the namer, and `hasNamerWork` runs the namer for a move. `check` marks «(no code of its own)».
  12 new tests; 3 tests of the guess got files with code. A real run in a copy of the repo with the
  code in a commit:
  - `build` moved «Check if the map is current» to `checkMapUpdate` and «Build and keep a new map»
    to `updateMap`, before the rounds and without the model. The entries got only `function`. Then
    the namer gave 7 new sub-features and 36 descriptions with `claude-opus-5-5`;
  - `check`: 148 features, 4 levels, and no feature needs a split. «Stored map updates › Build and
    keep a new map» (2 functions) › «Check if the map is current» (4 functions) › 3 features of
    level 4. The other 4 features have «(no code of its own)»;
  - `scripts/gate.sh` passed.

### S36 — A request of the namer that fails gets more attempts, and the page tells the features that wait for a split

- Details: the item 4 of the same request of the owner (S35):
  - The cause. The adapter of `claude -p` sends a request one time. `runNamer` stops when a round
    gives no new feature, also after a short failure of `claude -p` (an error or the time limit).
    The status of the map has no reason for a split. Thus the page does not start the namer, and
    the split waits for the next commit.
  - `runNamer`: a group whose request failed gets the request again in the next round. Each group
    gets at most 3 attempts in one run. A round starts when the last round gave a new feature, or
    when a failed group has an attempt left.
  - The status of the map gets `waitingSplitCount`: the number of the features of the stored map
    that the namer splits (`findGroupsToSplit`). The entry point gives the count to the server, as
    it gives the namer: `update-code-map` cannot import the rule of the namer.
  - The page shows «⚠ N features wait for a split» in the details of the title, next to «⚠ N old
    descriptions». The tooltip tells the command `antatlas-viz name`.
  - The page does not start the namer for a split that waits. When a split always fails, each
    open of the page starts minutes of the work of the model. The next commit runs the namer
    again, as now.
- Done when:
  - A test: a fake model fails the first request of a split, and one run of the namer splits the
    feature.
  - A real run: a stored map with a feature that waits for a split shows «⚠ 1 feature waits for a
    split» in the title of the page.
  - `scripts/gate.sh` passes.
- Result: `runNamer` keeps the number of the requests of each group (`findGroupKey`: the kind of
  the request and the top feature). A round starts when the last round gave a new feature, or when
  a failed group has an attempt left; each group gets at most 3 requests in one run
  (`MAX_GROUP_ATTEMPTS`, the dependency `canAskGroup` of `nameFeatures`). The status gets
  `waitingSplitCount` from `countWaitingSplits` of the namer, through the entry point
  (`WaitingSplitCounter` of `check-map-update.ts`). The title of the page shows «⚠ N features wait
  for a split» with a tooltip that tells `antatlas-viz name`. 2 new tests; the test of the stop of
  S34 now expects 3 requests. A real run on a git copy of the large feature of the tests, with the
  map stored without the namer:
  - `check` showed «Run the app — 11 functions ← needs a split» (exit code 1);
  - `GET /api/map/status` at port 4861 gave `"reasons":[]` and `"waitingSplitCount":1`;
  - the page showed «antatlas-visualizer · src/index.ts · main e7be80a · ⚠ 1 old description · ⚠ 1
    feature waits for a split», with the tooltip. The page did not start an update;
  - `scripts/gate.sh` passed.

### S37 — The third theme «Experimental»: the features as a metro map

- Details:
  - Add a third theme, «Experimental». The theme switch has «Classic», «Feature tree» and
    «Experimental».
  - The map looks like a real metro map. Each node is a metro station.
  - The links are the pipes of a metro map, and they go parallel to each other.
  - Each branch point is an interchange station: new features start there.
  - The map shows the features of the system (the feature tree) as a metro map.
  - The owner asks for the parts that the owner did not say but that the theme needs.

  - The `solo-designer` agent gave the design. A Codex review of the card gave 9 findings; 5 were
    true, and the owner took the 5. The owner took the recommendations of Claude for the two
    decisions (`## Decisions` → S37).
  - The work is more than 3 hours. The owner said «go» for the split: S37a has the map on a wide
    screen, with the live signals. S37b has the list of a narrow screen.

### S37a — The third theme «Experimental»: the features as a metro map, on a wide screen

- Details: the card that the owner accepted:
  - A hub (the app) at the top left. One pipe goes from it to each top feature that has actions: a
    line with a number, a color and a head station. The top features without actions are the
    stations of one line without a number, in the last column.
  - A feature below a head is a station. A feature below a head that has actions is an
    interchange: a click opens and closes its branch. A branch is thinner and keeps the color of
    its line. The map has no lines for shared code (S29).
  - `map-view/layout-metro-map.ts` (`layoutMetroMap`, pure, no ELK): the pipes are horizontal,
    vertical or at 45°; the branches go into the first free column, from the bottom to the top.
  - `map-view/MetroMapView.tsx` on React Flow, at the zoom 1. Six colors of the lines and one color
    of the line without a number, for the light and the dark scheme.
  - The first view: each line is open. A branch is closed, except above a new, changed or edited
    feature (S24). A new mark that comes with an update opens the branch above it too. The open
    branches of «Experimental» and of «Feature tree» are separate.
  - `App.tsx` gives the search, «Expand all», «Collapse all», «Show the code» and the review to the
    theme. The clicked item stays at its place. When the panel covers it, the view moves.
  - The marks «● New», «● Changed», «⚠ Old description» are tags and a ring. «✎ Edited» pulses in
    amber and a search of an agent lights in violet, around the symbol. The path from the hub to the
    selected feature has an orange casing.
  - The header has two rows at 1520 px or less (1720 px after the build), in each theme. The legend has 4 new signs.
  - At 640 px or less, the theme shows the list of «Feature tree» until S37b.
- Done when:
  - `cc_api` in «Experimental» at 1280 px shows 7 parallel pipes from the hub, the head of line 1 and
    its 12 stations with readable names at the zoom 1. The user scrolls to the last stations and
    lines. A reload keeps the theme. A new port opens «Classic».
  - This repo after «Expand all» shows 148 features. The boxes of the labels that the browser draws
    touch no pipe, and no pipe crosses a pipe, in the light and the dark scheme.
  - At 1280 px with the counts, each control of the header is visible and clickable. With the
    keyboard only: open an interchange, read its feature in the panel, and «Show the code».
  - From 1721 px to 2560 px with the three counts, no tool of the header covers «Mark all as viewed»
    (added by fix).
  - An edit of a file and a search of an agent light their stations. «Live changes» off hides both,
    and `prefers-reduced-motion` stops the pulse.
  - `scripts/gate.sh` passes.

### S37b — The third theme «Experimental»: the metro map on a narrow screen

- Details: the card that the owner accepted («go»):
  - At 640 px or less, the theme is a list without the frames of the cards
    (`map-view/MetroMapList.tsx`). A pipe of 6 px in the color of the line is at the left, with an
    indent of 20 px for each branch.
  - The same symbols: the head with its number, the station, the interchange, the line without a
    number. A name of 15 px, one line of the description, and the marks as tags.
  - A line of the list is a button of 44 px or more. A click selects the feature, and opens or
    closes its actions.
  - The amber pulse and the violet light are around the symbol. Reduced motion stops the pulse.
  - The search scrolls to the line. «Feature tree» on a narrow screen does not change.
- Done when:
  - At 375 px, `cc_api` and this repo show the list with the pipes and the symbols, without a
    horizontal scroll, in the light and the dark scheme. At 641 px, the theme shows the map.
  - A search for a feature in a closed branch opens the branch and scrolls to its line.
  - `scripts/gate.sh` passes.
- Result: `list-metro-rows.ts` (`listMetroRows`: the rows of each line, and the pipes at the left of
  each row), `MetroMapList.tsx`, `StationSymbol.tsx` (the symbol of the map and of the list) and
  `use-list-scroll.ts` (the scroll of the two lists). A branch leaves its interchange at 45° and is
  thinner (4 px). 4 new tests. A real run on copies of this repo and of `cc_api` (ports 4888 to
  4899):
  - at 375 px: `cc_api` has 41 rows in 7 lines, this repo has 139 rows in 8 lines; no horizontal
    scroll; the lowest row is 58 px; at 640 px the theme is the list, at 641 px it is the map;
  - «Collapse all» leaves 13 rows. A search for «Recognize JavaScript source files» opens its branch
    and scrolls to its row, above the panel;
  - the run found 1 defect, now fixed: the pipe from the last interchange of a line to its branch was
    absent;
  - an edit of `follow-log-lines.ts` pulses in amber on 2 rows; `grep` of Claude Code lights 3 rows in
    violet; «Live changes» off removes the amber; reduced motion stops the pulse; Enter opens an
    interchange;
  - «Feature tree» at 375 px shows its list as before; `scripts/gate.sh` passed.

### S38 — A tooltip with the description of a feature when the pointer is on it

- Details: the card that the owner accepted («go»):
  - `map-view/FeatureTooltip.tsx`: the full name and the full description of the feature. An old
    description has the line «⚠ Old description». Without a description: «No description yet.».
  - Each theme has it: the boxes `◆` of «Classic», the cards of «Feature tree», the stations and the
    interchanges of «Experimental». A box of code without a feature has no description, thus no tooltip.
  - The tooltip shows after 300 ms. It hides when the pointer leaves, on a click, when the map moves or
    zooms, and on Escape. It does not catch the pointer.
  - Tab to a feature shows the same tooltip.
  - `map-view/place-feature-tooltip.ts` (`placeFeatureTooltip`): below the node, or above it without
    space below, always inside the map. The size of its text does not change with the zoom.
  - `map-view/use-hovered-feature.ts`: one hook for the three themes.
  - The name of a station loses its `title` of the browser.
  - At 640 px or less, and in the lines of the search, nothing changes.
- Done when:
  - At 1280 px on this repo, the pointer on a feature shows its full description in each theme, in the
    light and the dark scheme. At the edge of the map, all of the tooltip is visible.
  - A click, a move of the map and Escape hide the tooltip. The nodes next to it stay clickable.
  - `scripts/gate.sh` passes.
- Result: `FeatureTooltip.tsx`, `use-hovered-feature.ts` and `place-feature-tooltip.ts`, for the three
  canvases; 4 new tests. A real run on a copy of this repo (port 4891, 1280 px):
  - each visible feature shows its name and its full description, all inside the map: «Classic» 9 of 9,
    «Feature tree» 6 of 6 and «Experimental» 25 of 25 in each scheme; also after «Expand all». The
    boxes of the code and the app have no tooltip;
  - a click, the wheel, a drag, Escape and a pointer that leaves hide it. With the panel open, the first
    Escape hides the tooltip, the next one closes the panel. The pointer goes through the tooltip;
  - Tab shows the same tooltip. «⚠ Old description» and «No description yet.» are there. At 375 px
    there is no tooltip;
  - the run found 1 defect, now fixed: after a click in «Feature tree», the new layout moved the cards
    below the pointer, and the tooltip came back;
  - the first run of «Classic» saw an open map that the test did not open. Four later runs did not see
    it again. The browser had a window, and the cursor of the system sent events into it (seen at a
    screenshot), but the cause of the first run is not proved.
- qa: the Codex review gave 4 findings, all true and now fixed: a key in the first 300 ms stops the
  tooltip; a text that is too high for the map gets a wider tooltip (2500 characters fit at 1280 × 450
  px); a new size of the map hides the tooltip; the point of the last click counts only until the
  pointer moves. 3 new tests of the width.
- ux: the audit of the designer gave 10 findings, all true and all fixed (the owner took all 10
  and permitted item 1): the pointer can go to the tooltip and select its text (150 ms, WCAG 1.4.13); the tooltip is
  next to its node in «Feature tree» and «Experimental», at the first side that covers no other node when
  one exists («Experimental» still covers stations of the other lines); it hides while the map scrolls; not for the feature of the open panel, and not over the panel; `aria-describedby`; the marks
  as tags; the command `antatlas-viz name`; the path of the feature; the border and the shadow; it comes
  back after a click in «Classic» when the pointer moves. 8 new tests of the place. A real run on a copy
  (port 4891): no error in the console, no tooltip at 375 px in «Feature tree». A screen reader was not
  tried.
- ux: the owner selected the place above. In «Classic» the tree goes down: with the tooltip below, the pointer on
  the way to a child went into the tooltip in 5 of 6 cases. Now the tooltip is above, and below without
  space: 2 of 6 (the space above was too small there). One click on the tooltip frees the child in each
  of these cases.

### S40a — The map shows all of the functions of the repo: the functions that the code names without a call

- Details: the card that the owner accepted («go»):
  - `read-call-graph/language.ts`: the contract of a language gets `findNamedFunctions(caller)`: the
    functions that the code names and does not call.
  - `open-call-graph.ts`: the adapter sees a function in an object, a table, a condition, an assignment
    and a `return`; the methods and the accessors of a class that the code creates or names; the fields
    of a class, decorators and tagged templates. A function in an object literal has a box of its own.
  - `walk-call-tree.ts`: a second walk after the first one. A missing function goes below the first code
    that names it, with its calls and the marks `repeat` and `recursion`.
  - The schema of the map, the page, the rules of the features and the code of the namer do not change.
  - Tests: new cases in `ts-cases`, the second walk in `walk-call-tree.test.ts`, and a check that the tree
    of the first walk does not change.
  - `CLAUDE.md`: the steps of the engine.
- Done when:
  - The map of this repo has all of the functions of `src/` and `bin/`. The map of `cc_api` has 126 of the
    129 functions of the app.
  - No feature of now is lost, and no feature has another parent.
  - `scripts/gate.sh` passes.
- Result: `findNamedFunctions` in the contract and the adapter, and the second walk in
  `walk-call-tree.ts`; 10 new tests. A run of the old and the new engine on the same code, and a real run
  on copies of the two repos (ports 4892 and 4893):
  - the map of this repo has 543 of the 543 functions with a name in `src/` and `bin/` (10 of them are
    new in this stage). The map of `cc_api` has 126 of 129: the other 3 are `imgService.js`, dead code;
  - the two engines give the same tree of the calls: 771 nodes with the same ids, order and marks. The new
    map has 974 nodes, in 0.75–0.86 s. `cc_api`: 198 and 216 nodes;
  - no feature is lost or has another parent or other parts. 5 new guessed features wait for the namer,
    and 4 features need a split. `cc_api`: no new feature, 1 split;
  - «Classic» shows all of the 974 boxes after «Expand all», and the two other themes open; no error in
    the console;
  - the test of `sample-app` changed: `write`, a function in an object, has a node now.
- qa: the Codex review of S38 (ux), S40a and S40b gave 5 findings, all true. One of S40a is fixed: the
  functions of a class expression (`const Worker = class { … }`) are below the code that names it, with the
  name `Worker.run`. One of S40a is dropped (low): a function in the computed name of a field of a class is
  in `unreached`. One of S38 is dropped (low): a tooltip in a very low window cuts its text, and the panel
  has all of it.

### S40b — The map shows all of the functions of the repo: the engine gives the functions that no code reaches, and `check` compares the code with the map

- Details: the card that the owner accepted («go», with the split):
  - The language and its adapter list all of the functions with a name in the code of the repo:
    TypeScript and JavaScript files, without `node_modules`, `dist`, `build` and the folders that start
    with a dot.
  - `build-code-map`: the functions of this list that are not in the tree. The schema of the map has the
    optional field `unreached`.
  - `check` compares the code with the map. The exit code is 1 when a function is not on the map.
  - Tests and `CLAUDE.md`.
- Done when:
  - The map of this repo and the map of `cc_api` have each function with a name, with the tests and the
    migrations.
  - `check` fails when a function is not on the map.
  - `scripts/gate.sh` passes.
- Result: `listFunctions` in the contract and the adapter, the field `unreached` of the map,
  `find-missing-functions.ts` and `check-map-functions.ts`; 14 new tests. A real run on clones of the two
  repos, with a map that the tool stored without the namer:
  - `check` tells «all of the 1004 functions of the code are on the map» here, and 155 in `cc_api` (13
    migrations and `imgService.js` are in `unreached`). A map without 64 files of `unreached`: `check`
    names 20 of the missing functions, and the exit code is 1;
  - `check` of `cc_api` gives 1 for a different reason: S40a made one feature large, and it needs a split;
  - the engines of S40a and S40b give the same tree of the calls and the same features in the two repos.
    The map of this repo has 998 nodes in the tree and 678 next to it, in 1.06 s (S40a: 0.75 s). The map
    file has 710 KB (408 KB before S40a);
  - `GET /api/map` gives `unreached`, and the page of now opens with it and does not show it (S40c).
- qa: two findings of S40b are fixed: `check` compares the functions also when only the feature file is newer
  than the map (before: exit code 0 without the comparison); a function in parentheses or with `as`,
  `satisfies` or a type before it is a function with a name. 2 new tests for S40a and S40b, and one more case in the
  test of `check`. The old and the new engine give the same maps of this repo and of `cc_api`.
- qa: the second Codex review, only of S40a, S40b and the first qa, gave 5 findings. Two are fixed: the functions
  of a class that no name leads to (`new (class { … })()`, `return class { … }`) are below the code that makes
  it (the first qa did not see this form); `check` compares the commit of the map that it reads for the
  functions. One is a decision (see `## Decisions`). One is dropped (low): a file that the system cannot read
  is not in the list of the functions. One was in `## Later` before: a callback with a name. 1 new test and 6
  new cases. The maps of this repo and of `cc_api` do not change.

### S40c — The map shows all of the functions of the repo: the page shows the functions that no code reaches

- Details: the proposal that the owner accepted («go»):
  - «Classic» has a closed branch «Not reached · N functions»: the folders, the files, the functions.
  - The two other themes have one card with the number. A click on it opens «Classic». Their lists on a
    narrow screen have it too.
  - The legend has a line for it.
- Details: the card that the owner accepted («Fix all of them»):
  - `map-view/add-unreached-branch.ts` adds the branch to the tree of the page: the folders, the files, the
    functions. A chain of folders with one folder in each is one box. The map, the engine, the server and
    the namer do not change.
  - «Classic»: the branch is the last one below the root. Its lines are dashed: they are not calls. It opens
    closed, also on a small map, with each folder and each file in it. It does not change the choice
    «the map is too large». «Expand all» and «Collapse all» act on it too.
  - «Feature tree»: the card is below the card of the app, without a line. «Experimental»: the card is below
    the hub, without a pipe, and the lines move to the right.
  - A click, Enter or Space on the card opens «Classic»: the branch is open by one level, the view and the
    focus are on it, and no feature is selected.
  - At 640 px or less: the same card is the last line of the two lists.
  - `findMapDifference` does not compare `unreached`: a commit of the tests only keeps the view and the
    selected feature, and the branch gets the new functions.
- Done when:
  - At 1280 px on this repo, «Classic» shows the closed branch «Not reached · N functions», and clicks lead
    to a function of a test.
  - «Feature tree» and «Experimental» show the card, and a click opens the branch in «Classic». At 375 px,
    the two lists have the card.
  - A commit of the tests only keeps the view. A map without `unreached` looks as before.
  - `scripts/gate.sh` passes.
- Result: `add-unreached-branch.ts`, the card in the two themes and their lists, and the legend; 10 new tests
  and 1 more case. A real run on a clone of this repo and on a small repo (ports 4895 and 4897):
  - «Classic» shows «Not reached · 448 functions», closed, with a dashed line. Enter opens `tests/`, then
    the files, then the functions of `tests/layout-tree.test.ts`. The 448 functions and the 565 functions of
    the tree are the 1013 functions that `check` tells;
  - Enter and a click on the card opened «Classic» from the two themes at 1280 px, and a click did it from the
    two lists at 375 px. The focus is on the branch, the branch is open by one level, and the panel of a
    selected feature is closed;
  - a commit of two test files moved the number from 450 to 452 and kept the open boxes and the zoom. The
    new folder came closed. With a selected feature, the panel, the view and the 124 boxes stayed;
  - «Expand all» shows 1794 boxes in 0.6 s. «Collapse all» closes the branch. A map without `unreached` has
    no card, and the small repo opens with the branch closed. No error in the console during the checks;
  - the run found 1 defect, now fixed: the card of the list of «Feature tree» had no dashed border;
  - the first view of this repo has all of the boxes open (1020, and 1019 before this stage): the 90 marks
    that the user did not view open their branches (S24).
- qa: the Codex review of S40c, S39a and S39b gave 5 findings, all true and all fixed. Three are of S40c: the
  card opens the branch also below a closed root; it closes the folders and the files that were open before;
  after a commit of the tests only, no function of other code closes (the functions of the branch are open
  then: their ids change). 2 new tests and a run in the browser.

### S39a — Live shows the edit of a file that is in no feature

- Details: the card that the owner accepted («Go», with the split):
  - `find-edited-features.ts`: a changed file that is in no feature gives «✎ edited» to the features that
    have files in the same folder.
  - Without such a feature (for example, `tests/`), «Not reached» gets the mark: the branch and the cards.
  - The panel and the tooltip name the file.
  - After the commit, a file that no code calls stays in no feature: only the live marks change.
  - The map, the engine and the server do not change. Tests, the legend and `CLAUDE.md`.
- Done when:
  - A new file without imports in the folder of a feature gives it «✎ edited» at once. A new test marks
    «Not reached». The marks go when the file goes.
  - `scripts/gate.sh` passes.
- Result: `findOutsideEdits`, the mark of «Not reached» (its box, its cards and its tooltip), and the names of
  the files in the panel and the tooltip; 9 new tests. A real run on a clone of this repo and on a small repo
  (ports 4895 and 4897):
  - a new file in `src/watch-code-changes/` marked «Live code changes» and «Project change filter» at once. A
    new test marked «Not reached», and a new file in `map-view/` marked «Interactive map page». The marks went
    when the files went. `tsconfig.extra.json` and `notes.md` gave no mark;
  - the three themes and the two lists at 375 px show the marks. «Live changes» off hides them, on shows them;
  - the tooltip and the panel tell «src/watch-code-changes/new-helper.ts — in no feature»;
  - in the small repo, a file in a new folder showed «Not reached · 0 functions ✎ edited» until it went. No
    error in the console during the checks.
- Two points differ from the card. Only the top features of the folder get the mark: all of them are 110 for
  `map-view/` and 41 of 41 for `services/` of `cc_api`; the top ones are 1 and 8. The text is «in no
  feature», not «new file, not on the map yet»: the status does not tell if a file is new.

### S39b — Live shows the read of a file by an agent

- Details: the card that the owner accepted («go»):
  - Claude Code: the tool `Read`, and `cat`, `head`, `tail` and `sed -n` with a file in `Bash`. Codex: the
    same commands. A filter of a pipe and a write (`sed -i`, `cat > f`) are not reads.
  - The event has a new field `kind`: `search` or `read`. Without it: `search`. The output of a command does
    not go to the page.
  - A call with a search and a read is a search, and the files of the read light with it.
  - A read lights its file and its features in turquoise, with the pulse and the fade of a search. A search
    wins over a read of the same file.
  - The line at the top: «📖 Claude Code: reads src/log.ts», without the number of the files.
  - The legend, the switch «Live changes» (off hides the reads too), tests on the lines of the logs.
- Done when:
  - `Read` and `cat` of a file of the repo in Claude Code, and `cat` in Codex, light the file and its
    features. A read outside the repo gives no light. A search is violet as before.
  - `scripts/gate.sh` passes.
- Result: the reads in `find-search-commands.ts`, the readers, `track-agent-searches.ts` and the page; 15 new
  tests. A real run on a clone of this repo (port 4895):
  - `Read` and `cat` of a real session of Claude Code lit 4 features in turquoise, and the light faded in
    10 s. A read of the same file outside the clone gave no light. A `rg` was violet, with its 2 files;
  - Codex: the reader found 247 reads and 110 searches in 238 real commands of its logs, with no error. The
    live light came from a record in that format, not from a live session of Codex;
  - the three themes, 375 px and the dark scheme show the light and the line. «Live changes» off hides them.
    No error in the console during the checks;
  - the run found 1 defect of S40c, now fixed: the sample of «Not reached» in the legend of «Classic» was
    wider than its column.
- One point differs from the card: a search wins over a read only with the same brightness. Else a read after
  a search of the same file had no light until the end of the trace of the search.
- qa: two findings are of S39b. A command that writes its output into a file (`cat a.ts > b.ts`) is not a read.
  In a call with a search and a read, a line of the read file is not a result of the search (so since S31a).
  2 new tests.
- The server of the owner on 4747 runs with `--watch`: it restarted itself and gives the reads (seen in its
  events).

### S41 — A list of exclusions: the code of the tests is not on the map

- Details: the card that the owner accepted («go»):
  - `excluded-code.ts` of the TypeScript adapter has the list: `node_modules`, `dist`, `build`, the folders that
    start with a dot, the folders `tests`, `test` and `__tests__`, and the files `*.test.*` and `*.spec.*`.
  - The list is in the code, not in a file of the repo. The paths are from the repo root.
  - The search for the functions and for the pages does not go into the tests. A call into the tests is not a
    branch, as a call into `node_modules`. An entry file stays on the map.
  - A change of a test does not mark «Not reached» and does not stop the update of the map. `check` does not
    count the functions of the tests.
  - The page, the schema, the tree of the calls and the features do not change.
- Done when:
  - «Not reached» is not on the map of this repo in the three themes. The tree and the features are the same.
  - `check` tells that all of the functions are on the map, without `tests/`. The map of `cc_api` does not change.
  - An uncommitted change of a test gives no mark and does not stop the update.
  - `scripts/gate.sh` passes.
- Result: `excluded-code.ts`, `isTestFile` in `isProjectFile` and in `findRepoPath`, and the entry files in the
  check of the changed files and in the observer; 4 new tests. A real run on a clone of this repo (port 4895):
  - the old and the new engine give the same tree (1097 nodes) and the same 239 features of this repo. The
    functions went from 1054 to 599: the 455 functions of the tests. `cc_api` has the same map with the 14 files
    of `unreached`;
  - `check` gave exit code 0 and «all of the 602 functions of the code are on the map» (the clone has the code
    of S41);
  - with two uncommitted files of `tests/`, the status had no reason, no blocker and no changed file. A change
    of `src/analysed-repo/repo-files.ts` gave its reason and its blocker;
  - «Classic», «Feature tree» and «Experimental» have no branch and no card «Not reached» at 1280 px and at
    375 px, and no «✎ edited». No error in the console.
- One point differs from the card: the two lines of the legend do not name the tests now. The page has no other
  change of what the user sees.
- The list also skips the pages of the test fixtures: an item of `## Later` from S28b is gone.

### S42a — A separate list on the map: the engine gives what the tests call, and the type of each test file

- Details: the card that the owner accepted («Go», with the split):
  - For each test file, the engine finds the functions of the product that the test calls, also through the
    test code that it loads (`tests/support`).
  - The type: `e2e` (Playwright, Puppeteer, Cypress or a folder `e2e`), `integration` (a process, a server, the
    network or files on disk), `unit` (each other test). The name of a folder or of a file wins over the code.
  - The map has the optional field `tests`: the file, the type and the functions. The tree and the features do
    not change.
  - An uncommitted change of a test stops the update of the map again, and it does not mark «Not reached».
- Done when:
  - `/api/map` gives the 53 test files of this repo with their type. The tree and the features are the same.
  - An uncommitted change of a test is a reason and a blocker, and not a changed file of the status.
  - `scripts/gate.sh` passes.
- Result: `listTests` of the call graph, `find-test-type.ts`, `find-tests.ts` and the field `tests` of the map;
  30 new tests and cases. A real run on a clone of this repo (port 4895):
  - `/api/map` gave 55 test files: the 53 of before and the 2 new ones. 37 are `unit` and 18 `integration`. Only
    `tests/architecture.test.ts` calls no function of the product;
  - the old and the new engine give the same tree and the same 239 features of this repo, and the same map of
    `cc_api`, without `tests`. The build of this repo takes 1.46 s (1.02 s before);
  - `check` tells that all of the 620 functions are on the map. Its exit code is 1: the new code made one feature
    large, and the namer splits it;
  - an uncommitted test stopped the update with its reason. The page showed the reason and no «✎ edited» in
    «Classic». No error in the console.
- Two points differ from the card of S41 and S42: the list of the exclusions also has the folder `e2e` and the
  files `*.e2e.*` and `*.cy.*` (else the engine cannot find the tests of Cypress); an entry file that is a test
  has its calls on the map too.
- qa: the Codex review of S41, S42a and S42b gave 5 findings, all true. Four are of S42a. Three are fixed: the load
  of a module of the product that is not on the map gave its startup functions to the test; with an entry file
  that is a test, the list had the helper and not the function of the product; a test of Cypress with the global
  `cy` was `unit`, and a file of `cypress/integration` was `integration`. The fourth is in `## Later`. 5 new tests
  and cases. The list of the tests of this repo does not change.

### S42b — A separate list on the map: the page shows what already has tests, and the type of these tests

- Details: the card that the owner accepted («Go»):
  - The button «Tests · N» in the header, next to the search. Without tests on the map, the page has no button.
  - A dialog as the one of the legend, the same for the three themes and for a narrow screen. It tells the number
    of the test files of each type.
  - A line for each feature with tests, in the order of the tree: the path of the feature, the types as words and
    the test files. A function belongs to its nearest feature. A click selects the feature, as the search does.
  - «No feature»: the tests that call no function of a feature.
  - The engine, the schema, the server and the layouts do not change. A feature without tests gets no mark.
- Done when:
  - At 1280 px and at 375 px, in the three themes, the button opens the list of the features with their tests, the
    types and the files.
  - A click on a line leads to the feature on the map. A commit of the tests only changes the list and keeps the
    view.
  - `scripts/gate.sh` passes.
- Result: `TestList.tsx`, `find-tested-features.ts` and the field `tests` of the state of the page; 6 new tests. A
  real run on a clone of this repo (port 4895):
  - the button «Tests · 56» and the dialog were the same in the three themes at 1280 px and at 375 px: 38 unit, 18
    integration, 106 features with tests. Only `tests/architecture.test.ts` is below «No feature». Escape and
    «Close» close the dialog. After Escape, the focus is on the button. No scroll of the page to the side;
  - a click on «Automatic feature texts › Move entries to the main call» closed the dialog and opened the panel of
    the feature in the three themes. Its box was in the view and above the panel, also at 375 px;
  - a commit of one new test only moved the number from 56 to 57, added the type `e2e` and kept the view, the 95
    boxes and the selected feature;
  - the run found 1 defect, now fixed: the names of the types showed through the header of the dialog. No error in
    the console in the check of the three themes and the two widths.
- One point differs from the card: the header of the dialog also tells the number of the features with tests.
- qa: the fifth finding is of S42b, and it is fixed: only the path of a line was a button. A click on a type or on
  a file name selects the feature too (seen at 1280 px and at 375 px). The text of a file cannot be selected now.

### S43a — The tests are on the map: from a feature and a function to the tests that call it

- Details: the card that the owner accepted («go», with the split and the recommendations), from the design of
  the designer:
  - A tag «🧪 2 tests» on each feature with tests: the test files that call its own functions. A closed group adds
    the tests of the features below it («🧪 1 test · 22 below», «🧪 22 tests below»). In the three themes, the lists
    of a narrow screen and the tooltip. The tooltip also has «2 unit · 1 integration».
  - «Classic»: a box of a function has the names of the test files that call it, at most 3, then «and 10 more».
  - The panel has a section «Tests»: the file, its type and the functions of this feature that it calls. Without
    tests: «No test calls the functions of this feature.».
  - The legend tells the new signs. A map without tests has no tag and no section.
  - The engine, the schema and the server do not change. Single test cases, a percent and pass or fail are out.
- Done when:
  - At 1280 px, in the three themes, «Repository target detection» shows «🧪 10 tests», and its panel names the 10
    files and their functions.
  - In «Classic» the boxes `readFeatureFile` and `updateFeatureFile` show `feature-file.test.ts`.
  - `scripts/gate.sh` passes.
- Result: `addFeatureTests`, `findTestNames` and `formatTestCount` in `find-tested-features.ts`, the tag in
  `listFeatureTags`, the lines in `layout-tree.ts` and the section «Tests» of the panel; 12 new tests and cases. A
  real run on a clone of this repo (port 4895, the map of `9f48112`):
  - at 1280 px, «Repository target detection» had «🧪 10 tests» in the three themes. Its panel named the 10 files,
    their types and `findTarget`. «Build the map of calls» had «No test calls the functions of this feature.»;
  - in «Classic», `readFeatureFile` and `updateFeatureFile` named `feature-file.test.ts`, and `collectFeatures` had
    3 files and «and 10 more». 136 of the 1148 boxes named a test file, and no box covered another box;
  - «Feature tree» and «Experimental» had 109 tags with all of the groups open, also in the two lists at 375 px. No
    tag was cut and the page had no scroll to the side. A tooltip had «1 unit · 1 integration». No error in the
    console.
- Three points differ from the card: the panel also tells the number of the tests of the features below. The
  actions of a card go to a line of their own when a tag does not fit next to them (a large number of tests). The
  tests of the engine on this repo have a time limit of 15 s: one of them took 4.7 s of its 5 s at `9f48112`, and
  it stopped the gate two times under load.

### S43b — The tests are on the map: from a test to the features and the functions that it calls

- Details: the card that the owner accepted («go»): a list of the tests replaces the dialog of S42b: a column of
  320 px at the right, a sheet at the bottom at 640 px or less. A selected test marks its features and functions on
  the map. A click on a feature of the list moves the map to it, and the test stays selected. Escape clears the
  test.
- Done when:
  - `feature-file.test.ts` marks «Read the feature file» and «Save texts to the feature file» in the three themes
    and in the two lists at 375 px, without a horizontal scroll. «Classic» also marks the two functions.
  - The list, the selection of a test and the close work with the keyboard only. `scripts/gate.sh` passes.
- Result: the new `TestList.tsx`, `find-test-coverage.ts`, `findReadableNodes` and the selected test in `App.tsx`;
  `find-tested-features.ts` is now `add-feature-tests.ts`, without `findTestedFeatures` of the dialog. 8 new tests
  (5 tests of the removed function are gone). A real run on a clone of this repo (port 4895, the map of `5a37b19`):
  - `feature-file.test.ts` marked «Read the feature file» and «Save texts to the feature file» in the three themes
    at 1280 px and in the two lists at 375 px, without a scroll to the side. «Classic» had the orange paths, and
    `readFeatureFile` and `updateFeatureFile` were filled;
  - `name-and-describe-features.test.ts` (17 functions in 16 features) opened all of its paths in «Classic» and
    moved to the first one; a click on `findFeatures` in the list moved to its box;
  - with the keyboard only: Enter on «Tests · 56», Tab to a test, Enter, Tab to its second feature, Enter, Escape.
    The focus stayed in the list, and «Close» gave it back to the button. At 800 px, an open panel of a feature
    hid the list. No error in the console;
  - the run found 2 defects, now fixed: the open row went below the end of the list, and Escape in the open row lost
    the focus. The update of the map with a selected test ran only in the qa.
- Points that differ from the card: the sheet of a narrow screen makes the map smaller and does not cover it.
  «Classic» fills the boxes of the covered functions: the orange border alone does not tell them from the path.
  «Close» keeps the selected test: Escape or its row clears it.
- qa: the Codex review of S43a and S43b gave 3 findings, all true and fixed. An update of the map kept a selected test
  without functions: «Classic» dimmed all of its boxes. A commit of the tests only did not open the branches of the
  new functions of the selected test. Two entries of the feature file pointed to the file that S43b renamed. 2 new
  tests. A real run on a clone (port 4895, the tests committed during the run): a commit opened the closed branch of
  `storeThemeChoice` in «Classic», and a test without calls cleared the selection and dimmed no box.

### S44 — The header shows the test coverage in % instead of the button «Tests»

- Details: the card that the owner accepted («go»):
  - The button «Test coverage · 64%» replaces «Tests · 57». A click still opens the list of the tests (S43b).
  - The percent is the part of the functions of the map that run in a test: the functions that a test calls and all
    of the code below them. No test runs for it, thus each repo has it without a new dependency.
  - The list starts with «426 of 662 functions run in a test». The title of the button tells that the calls give the
    number. The percent is rounded down. «Not reached» counts. A map without tests has no button.
  - The engine, the schema, the server, the tags «🧪 2 tests» and the selected test do not change.
- Done when:
  - At 1280 px and at 375 px, in the three themes, the header shows the percent. A click opens the list, and its
    numbers give the same percent.
  - A commit that adds a test of a function without a test changes the percent on the open page.
  - `scripts/gate.sh` passes.
- Result: `count-covered-functions.ts`, its numbers in `TestList.tsx` and the button in `App.tsx`; 8 new tests. A
  real run on a clone of this repo (port 4895, the namer off):
  - «Test coverage · 64%» and «430 of 666 functions run in a test» at 1280 px and at 375 px, in the three themes,
    without a scroll to the side. No error in the console;
  - with the page open at 375 px, a commit of one test of `findPageEntryFiles` gave 65% and 434 of 666;
  - with the keyboard only, the button closed and opened the list, and Escape cleared the selected test;
  - the run found 1 defect, now fixed: at 375 px the wider button went to a line of its own, and the header was
    196 px high (160 px before). The search starts now at its smallest width of 180 px there. A wider text, for
    example «100%», goes to the next line again.
- qa: the Codex review of S44 gave 2 findings, both true. A test that only names a function in an assertion
  (`expect(save).toBeDefined()`) covered it and the code below it: now it does not, also in the list of the tests.
  The list of this repo does not change. The percent also counts the functions that the code only names: the count
  stays, and the words tell it (see the decision). The third finding is of Claude: the engine has the type
  `FunctionCoverage` too, and the one of the page is now `CoveredFunctionCount`. 1 new test, and a real run on a clone
  (port 4895): 64% (430 of 668) at 1280 px and at 375 px, and a mini repo with the assertion went from 2 of 4 to 0.

### S45 — The test coverage shows only the types of the tests, their quantity and the percentage

- Details: the card that the owner accepted («go», with the recommendations), from the design of the designer:
  - A small dialog with one table replaces the list of the tests (S43b). It has the pattern of the dialog «Legend».
    The button «Test coverage · 64%» opens it.
  - The total is the first line («64% covered · 430 of 668 functions»), not the last row: the owner read a last row as
    a sum. The table has a row for each type with tests: the type, the number of the test files, the functions
    («298 of 668») and the percent. Each type has its own scale of 0 to 100 %: a sum of the types is not the total.
  - A note: «One function can run in more than one type. Estimated from the code.»
  - The dialog names no file, no feature and no function of a test.
  - The selected test goes away with the list: the tags «🧪 Covered», the two lines of the legend, and the code of
    the list. The names of the tests in the panel are text.
  - The tags «🧪 2 tests», the section «Tests» of the panel and the names of the tests on the boxes of «Classic» stay.
    The engine, the schema and the server do not change.
- Done when:
  - At 1280 px and 375 px, in the three themes, the button opens the table with the correct numbers, without a file
    name and without a horizontal scroll.
  - With the keyboard only: Enter opens the dialog, Escape closes it, the focus is on the button again, and a selected
    feature stays selected.
  - A commit with a new test changes the numbers in the open dialog. `scripts/gate.sh` passes.
- Result: `TestCoverageDialog.tsx` and `countTestCoverage`; `TestList.tsx`, `find-test-coverage.ts` and the code of the
  selected test are gone (661 lines less in `src/`). 2 new tests; 8 tests of the removed code are gone. A real
  run on a clone of this repo (port 4895, the namer off):
  - at 1280 px and at 375 px, in the three themes: «64% covered · 418 of 644 functions», «Unit 39 · 286 of 644 · 44%»
    and «Integration 18 · 246 of 644 · 38%», no file name, no scroll to the side. At 375 px, the header keeps its 160 px;
  - with the keyboard only: Enter opened the dialog with the focus on «Close». Escape closed it, the focus was on the
    button, and the panel of «Repository target detection» stayed open;
  - a commit of one e2e test changed the open dialog: «65% covered · 422 of 644» and a new row «E2e 1 · 10 of 644 · 1%»;
  - «Show the code», the path of a selected feature and the 10 names of the test files in «Classic» work as before. The
    legend has no «Covered». No error and no warning in the console.
- The numbers differ from the card: the removed code and its test file are not on the map.

### S46 — The list of the tests of each type is closed, and the user opens it on demand

- Details: the card that the owner accepted («go»):
  - In the dialog «Test coverage» of S45, the line of a type is a button with «▸» or «▾»: a click or Enter opens or
    closes the list of its test files. More than one list can be open. Each list is closed when the dialog opens.
  - The list has only the names of the files, as text: the number of the functions that a test calls itself does not
    give the number of the line. The title of a name is its path. A name that two files have is the full path.
  - The header with «Close» stays at the top of a long list. The engine, the schema and the server do not change.
- Done when:
  - At 1280 px and 375 px, in the three themes, the two lists are closed, open and close, and have 39 and 18 names,
    without a horizontal scroll.
  - With the keyboard only: Tab, Enter and Escape work, and a screen reader gets the state «expanded» or «collapsed».
  - `scripts/gate.sh` passes.
- Result: the open lists of `TestCoverageDialog.tsx`, and the names of the test files in `countTestCoverage`; its 2
  tests check them. A real run on a clone of this repo (port 4895, the namer off):
  - at 1280 px and at 375 px, in the three themes, the two lists were closed. A click on the number «246 of 645» opened
    the 18 names of «Integration», and «Unit» opened 39 names. «Unit» closed again. A new opening of the dialog had
    the two lists closed. No scroll to the side;
  - at the end of the two open lists, «Close» was in the view;
  - with the keyboard only: Enter, Tab, Tab, Enter opened «Integration», Enter closed it, and Escape gave the focus
    back to the button. `aria-expanded` had the correct state each time. No error and no warning in the console.

### S47 — Each feature shows the modules that only this feature includes

- Details: the card that the owner accepted («go», with the 7 findings of the review):
  - A file is only in a feature when the feature has code in it, and no code outside the feature and its sub-features is
    in the file or calls a function of it. Only a direct call counts: the page does not follow a `repeat` node further.
    A call of the feature itself (its node or a part of it) does not count. A call of its inner function or of its
    sub-feature counts. The code of `unreached` is code outside the feature; an old map without `unreached` has none.
  - The panel has two closed lists in place of «6 files»: «3 files only in this feature» and «3 other files that it
    uses». A feature without a file of its own has the text «No file is only in this feature.». The lists keep their
    open state when the user selects another feature, as before.
  - `splitFeatureModules` (`map-view/split-feature-modules.ts`) makes the lists from the tree of the map, and `App.tsx`
    gives them to the panel. The engine, the schema, the server and `modules` do not change.
- Done when:
  - At `2c55cda`, «Live agent searches» has 3 files of its own: `find-searched-files.ts`, `follow-log-lines.ts` and
    `track-agent-searches.ts` of `src/watch-agent-searches/`; and 3 other files: `src/analysed-repo/repo-files.ts`,
    `find-search-commands.ts` and `watch-agent-searches.ts` of `src/watch-agent-searches/`.
  - At `2c55cda`, «Agent search feed» has no file of its own, and 8 other files: the 6 files above,
    `bin/antatlas-viz.ts` and `src/watch-agent-searches/find-agent-log-folders.ts`.
  - `cc_api` at `a1bd28c`: «Account and sign-in» has 6 files of its own: `controllers/userController.js`,
    `dto/userDto.js`, `routes/userRouter.js`, `services/mailService.js`, `services/tokenService.js`,
    `services/userService.js`; and 3 other files: `error/ApiError.js`, `middleware/authMiddleware.js`,
    `services/profileService.js`.
  - In the three themes, at 1280 px and 375 px, the panel has the two lists, and no horizontal scroll with the lists open.
  - `scripts/gate.sh` passes.
- Result: `splitFeatureModules` and the two lists of `FeaturePanel.tsx`. 8 new tests. A Codex review of the card gave 7
  findings: the owner took 6, one of them without its reset of the lists, and the remark of Claude on the words of the
  second list. A real run on clones of this repo (port 4895) and of `cc_api` (port 4896), without the namer:
  - in the three themes, at 1280 px and at 375 px, the three features had the files of «Done when», in closed lists. With
    the lists open, the panel and the page had no horizontal scroll;
  - the lists open with the keyboard (Enter). A list that the user opened stayed open after another feature and back;
  - no error and no warning in the console, until the stop of the server.
- qa: the Codex review of S45, S46 and S47 gave 4 findings, all true. The owner took all 4:
  - a feature without a list closed it: React removed the list, and 220 of 269 features have no file of their own. The
    run of S47 went only through features with the two lists. Now the panel keeps the open state of each list;
  - a function without code (`isAbstract`) was code of the feature. `language-model.ts` has only the interface
    `LanguageModel`, and `claude-code-language-model.ts` implements it, but the file was only in «Ask the model for
    texts» and in «Automatic feature texts». Now it is in their other files;
  - `splitFeatureModules` followed the `repeat` nodes of each feature and did not use them. `findFeatureNodes` gives the
    nodes of a feature without the shared code: 2.1 ms for the 269 features, 4.5 ms before;
  - the namer wrote «unsaved edits» in 5 texts of the feature file. The edits are on the disk, but not in a commit: the
    texts now tell «uncommitted changes».

  2 new tests. A real run on a clone of this repo (port 4895, without the namer), in the three themes, at 1280 px and at
  375 px: the two lists of «Live agent searches» stayed open after «Agent search feed» (no file of its own) and «Live code
  changes» (no other file), and a closed list stayed closed. `language-model.ts` is in «9 other files that it uses» of
  «Ask the model for texts». No horizontal scroll, and no error and no warning in the console.

### S48 — Show the test coverage in a better form, without the test tube icons

- Details: the proposal that the owner accepted («go», with the 7 findings of the Codex review):
  - The measure: the part of the functions with code in the branch of a feature, with the features below it, that the
    tests run. The page finds the functions that the tests run on the full map (the rule of S44), then counts only the
    functions of the branch. Thus a test of a function above the feature counts. The shared code that another branch
    expands (a `repeat` node) does not count. Each function counts one time.
  - A feature without a function with code in its branch has no meter. A map without tests has no meter.
  - «Feature tree», «Experimental», the tooltip and the lists of a narrow screen: a meter of 28 px and «64%» in place of
    the tag «🧪 2 tests». The meter has the muted color of the text of the theme. At 0 %, the meter is empty. The
    measure of a card and of a label counts the width of the meter.
  - «Classic»: the box of a feature has the line «64% tested». The box of a function has «tested by log-in.test.ts» in
    place of «🧪 log-in.test.ts».
  - The panel: the title «Tests · 64% of this branch runs in tests», and the list «Tests that call its own functions».
    Without these tests: «No test calls its own functions.».
  - The header: the same meter in the button «Test coverage · 64%». The dialog does not change.
  - The legend: a sample for each theme that tells the measure, and «tested by …» in «Classic».
- Done when:
  - In the three themes, at 1280 px and at 375 px, the page has no «🧪»: also the legend, the panel and the tooltip.
  - At `c23c576`, «Code map web viewer» shows 100 %, «Stored map file» 16 % and «Command project target» 0 % with an
    empty meter. «Build the map of calls» has no meter.
  - The percent of a group does not change when the user opens or closes the group. A card with marks and the meter
    keeps all of its tags inside the card.
  - The panel of a feature whose code runs only through a test of a function above it shows a percent above 0 % and
    «No test calls its own functions.».
  - `scripts/gate.sh` passes.
- Result: `addFeatureCoverage` (`map-view/add-feature-coverage.ts`), `findCoveredFunctions`, `CoverageMeter.tsx` and the
  tag of the coverage in `listFeatureTags`; the labels of «Classic», the panel, the header and the legend. The tag
  «🧪 N tests» and `formatTestCount` went away. 5 new tests. A Codex review of the proposal gave 7 findings: the owner
  took all 7. A real run on a clone of this repo at `c23c576` (port 4895, without the namer):
  - at 1280 px and at 375 px, in the three themes, the page had no «🧪»: also the legend, the panel and the tooltip;
  - «Code map web viewer» showed 100 %, «Stored map file» 16 % and «Command project target» 0 % with an empty meter.
    «Build the map of calls» and «Prepare the sub-feature check» had no meter. 87 features have 0 %;
  - «Code map engine» showed 21 % with its group closed and open. With all of the groups open, the 270 cards kept each
    tag inside the card;
  - «Read entry files from package settings»: «Tests · 80% of this branch runs in tests» and «No test calls its own
    functions.»;
  - at 375 px the meter of the header pushed «Test coverage» below the search. Now the button has no meter at 480 px or
    less, and it is in the line of the search again;
  - no error and no warning in the console.

### S49 — Show the number of the tests next to each feature and each module, with a new sign

- Details: the card that the owner accepted («go»):
  - The sign of the tests is «☑» in place of the test tube: «☑ 4 tests». It has the neutral color.
  - A feature: the number of the test files that call functions of the feature and of the features below it. Each
    file counts one time. An open group and a closed group show the same number, without «· 22 below». A feature
    without tests has no tag.
  - The tag is in «Feature tree», «Experimental», the tooltip, the lists of a narrow screen and the line of the feature
    in «Classic».
  - A module is a file, as in S47. In the two lists of the files of the panel, each file with tests has «☑ 5 tests»: the
    test files that call its functions themselves.
  - «Classic»: the box of a function has the names of its test files with the sign: «☑ log-in.test.ts».
  - The panel: the title «Tests» without a percent, and the list of the tests of S43a.
  - The header: «Test coverage · 64%» of S44, without the meter. The dialog does not change.
  - The code of S48 goes away: the meter, the percent of each feature, `CoverageMeter.tsx` and
    `add-feature-coverage.ts`. The legend tells «☑ 4 tests» and «☑ log-in.test.ts».
- Done when:
  - At `c23c576`, «Code map web viewer» shows «☑ 4 tests» and «Stored map file» «☑ 1 test». «Command project target»
    has no tag.
  - In the panel, `src/analysed-repo/map-file.ts` has «☑ 5 tests».
  - In the three themes, at 1280 px and at 375 px, the page has no «🧪», and no percent on a feature or a file. The legend
    tells «☑».
  - `scripts/gate.sh` passes.
- Result: `testCount` of `addFeatureTests`, `TEST_SIGN` and `countFileTests` (`map-view/count-file-tests.ts`); the tag
  «☑ 4 tests», the labels of «Classic» and the numbers of the files in the panel. The code of S48 went away:
  `CoverageMeter.tsx`, `add-feature-coverage.ts` and the percent of each feature. 3 new tests. A real run on a clone of
  this repo at `c23c576` (port 4895, without the namer):
  - «Code map web viewer» showed «☑ 4 tests» with its group open and closed, «Stored map file» «☑ 1 test», and
    «Command project target» no tag;
  - the panel of «Stored map file»: `src/analysed-repo/map-file.ts · ☑ 5 tests` and
    `src/code-map-contract/code-map-schema.ts · ☑ 2 tests`;
  - «Classic»: «◆ Stored map file / ☑ 1 test», and `isSameFileList` with «☑ code-map-schema.test.ts». The legend tells
    «☑ 4 tests» in each theme and «☑ log-in.test.ts» in «Classic»;
  - at 1280 px and at 375 px, in the three themes, no «🧪», no percent on a feature or a file, and no horizontal scroll.
    At 375 px, «Test coverage · 64%» is in the line of the search. With all of the groups open, the 270 cards kept each
    tag inside the card;
  - no error and no warning in the console.

### S50a — A click on a changed feature shows the changes: the map and the server

- Details: the card that the owner accepted («go»), from the design of the designer (DESIGN mode). The owner took the
  simple reading of each open point:
  - «Which changes» are the changed lines (a diff), with the line of git that names the function above each part. The
    map has the first line of a function, but not its last line: the page cannot tell the function of a line.
  - A marked feature gets `changedSince`: the commit of the earlier map when the mark starts. A mark that stays keeps
    it. It is the commit of the last view of the user. A mark without `changedModules` has no `changedSince`. A mark
    from before S50 has none: its files show without lines until the user marks the feature as viewed.
  - A review removes `changedSince` with the mark.
  - `GET /api/features/changes` with the id of the feature, and the commit and the entry files of the map that the page
    shows (as the review of S21). 409: another map. 404: no such feature. 400: a commit that is not a commit id.
  - The server runs `git diff -U3 --no-renames <changedSince> <commit> -- <changedModules>` with a list of arguments,
    without a shell. It gives each file: its state (`added`, `modified`, `removed`), the number of the added and the
    removed lines, and its parts with their lines. Without `changedSince`, or when git does not know the commit, the
    files come without lines, with a `problem` text.
  - A shared file shows all of its changes, also the changes for other features.
  - A `new` feature gets the same changes.
  - The uncommitted edits («✎ edited») get no lines in S50.
- Done when:
  - In a clone with a new commit after the earlier map, the marked feature has `changedSince`, and
    `GET /api/features/changes` gives the added and the removed lines of each changed file since the last view.
  - A commit `--output=x` gives 400, another commit 409, and an unknown feature 404.
  - `scripts/gate.sh` passes.
- Result: `changedSince` on a marked feature (`mark-changed-features.ts`), removed by a review;
  `readFileChangesBetween` and `parseFileDiff` (`update-code-map`); `readFeatureChanges` (`review-feature-changes`);
  `feature-changes-schema.ts`; `GET /api/features/changes`. 15 new tests. A real run on a clone of this repo at
  `9433355` (port 4890, the map without the namer), with two commits that change `src/analysed-repo/map-file.ts`:
  - after the two updates, «Stored map file» (`n3`) and the 17 other marked features had `changedSince` `9433355`;
  - `GET /api/features/changes` of `n3` gave `map-file.ts` `modified` +3 −1 in two parts: «line 5 · import { isFileInRepo,
    …» with the changed comment of the first commit, and «line 44 · export function writeMapFile(» with the line of
    the second commit;
  - the commit `--output=x` gave 400 and wrote no file, the commit `ffff…` 409, the feature `n9999` 404, and a request
    without `entries` 400. A `changedSince` that git does not know gave the file without lines and
    `problem: commit-unknown`.

### S50b — A click on a changed feature shows the changes: the page

- Details: the card that the owner accepted («go»):
  - The panel: the text of the mark on its own line: «● The code of this feature changed in 6 files since your last
    view.», «● New feature: it is not in the earlier map. 2 new files, 1 changed file.». Below it the buttons «Show the
    changes» and «Mark as viewed». Without `changedModules`: no button, and «● The code of this feature changed. The
    map does not tell which files.».
  - The dialog `FeatureChangesDialog.tsx` has the form of «Test coverage», with the width `min(720px, 100vw - 32px)`:
    - the title «Changes in <feature name>» and «Close»; below it «Since your last view at commit 27018b5. The map is
      at 41c62be.»;
    - a line for each file: «▸ <path>», the tag «new file», «changed» or «removed», and «+12 −3» with the label «12
      lines added, 3 lines removed». One file is open. With more files, each file is closed first;
    - an open file shows each part: «line 186 · function FeatureCard(…)», the lines `ins` with «+» and `del` with «−»,
      and 3 lines of context. A long line wraps: the dialog has no horizontal scroll. A file with more than 200 lines
      shows the first 200 and the button «Show all 412 lines»;
    - at the bottom: «Mark as viewed». It closes the dialog and removes the mark.
  - The states: «Loading the changes…» (`aria-busy`); «The changes cannot be loaded: <message>.» with «Try again»;
    «The map does not know the commit of your last view. Mark the feature as viewed: the next change shows its
    lines.»; «Git does not have commit 27018b5 of your last view.» with the same last sentence; «No difference now: the
    file is the same as at your last view.». A new map while the dialog is open: the dialog loads the changes again.
  - The accessibility: «Show the changes» has `aria-haspopup="dialog"`. Escape closes only the dialog, and the focus
    returns to «Show the changes». New colors `--removed-bg` and `--removed`, for the light and the dark theme.
- Done when:
  - At 1280 px, in a clone with a new commit, «Show the changes» of a changed feature shows the + and − lines of each
    changed file since the last view, without a horizontal scroll.
  - At 375 px, the dialog fits the screen. Escape closes it, and the focus returns to «Show the changes».
  - «Mark as viewed» in the dialog closes it and removes the mark. `scripts/gate.sh` passes.
  - A mark from before S50 shows the last commit of each file with its lines. (added by fix)
- Result: `FeatureChangesDialog.tsx`, `describe-feature-changes.ts`, `request-feature-changes.ts`; the line of the mark
  and the buttons of `FeaturePanel.tsx`; the colors `--removed` and `--removed-bg`. 6 new tests. A real run on a clone
  of this repo (port 4890, the map without the namer), after 4 commits since `9433355`, in Chrome (Playwright):
  - 1280 px: the panel of «Stored map file» told «● The code of this feature changed in 2 files since your last
    view.», with «Show the changes» and «Mark as viewed» below it. The dialog «Changes in Stored map file» told «Since
    your last view at commit 9433355. The map is at b7c2f5f.», `map-file.ts` «changed» «+243 −1» and `code-map-schema.ts`
    «+1 −1». The open file showed «line 5 · import { isFileInRepo, …» and «line 44 · export function writeMapFile(»,
    1 `del` line and 200 lines in all, then «Show all 253 lines». The dialog was 720 px wide, without a horizontal
    scroll;
  - two faults of the run, fixed: after «Show all 253 lines» and after «Try again», the button went away and the focus
    went to the page. Now the focus goes to the path of the file and to the body of the dialog;
  - Escape closed only the dialog, and the focus returned to «Show the changes»;
  - «Feature naming with AI» without `changedSince` showed the two files without lines and «The map does not know the
    commit of your last view. …»;
  - 375 px: the dialog was 343 px wide, without a horizontal scroll, and the lines wrap;
  - «Mark as viewed» in the dialog closed it, removed the mark (32 → 31 «changed») and the mark of the stored map;
  - the server stopped: «The changes cannot be loaded: Failed to fetch.»; the server started again, and «Try again»
    showed the files. A new commit while the dialog was open: the dialog showed «The map is at 3fc7983.» and «+244 −1».

### S51 — The page shows why each module is in a feature, and where

- Details: the card that the owner accepted («go»):
  - One module can be in many features: each feature runs some functions of the file. The map tells three reasons:
    the own code of the feature in the file, the functions of the file that it calls as shared code, and the
    features below it that have the file.
  - `map-view/explain-feature-modules.ts` (`explainFeatureModules`, `describeModuleReason`) finds the reasons from the
    calls of the map.
  - The panel: in the two lists of the files of S47, each file has a second line: «its code: …», «calls: …» or
    «through: …».
  - The dialog «Changes in …»: each file has the same line, «In this feature — …».
- Done when:
  - At 1280 px, the panel of «Show a feature card» tells the functions of `layout-feature-tree.ts` that the feature
    runs.
  - The panel of «Show the metro map» tells «through: …» with the features below it.
  - `scripts/gate.sh` passes.
- Result: `explainFeatureModules` and `describeModuleReason`; the line of the reason in the panel and in the dialog. 3
  new tests. A real run in Chrome (Playwright), on the map of the owner (port 4747, at `7636ec3`, without a review) and
  on a clone (port 4890):
  - «Show a feature card»: `layout-feature-tree.ts` «calls: formatActionCount, listFeatureTags» (another branch of the
    tree expands their code), `FeatureTreeView.tsx` «its code: FeatureCard, CardFooter»;
  - «Show the metro map»: `MetroMapList.tsx` «through: List stations on narrow screens», `MetroMapView.tsx` «its code:
    MetroMapView · through: Draw stations and pipes on wide screens»;
  - the dialog of «Feature change review» on the clone: `map-file.ts` «In this feature — calls: readMapFile,
    writeMapFile, the code at the top of the file»;
  - at 375 px, the lines of the panel and of the dialog stay inside the screen, without a horizontal scroll.

### S52 — A true mark: only the feature whose own function changed is «changed»

- Details: the card that the owner accepted («go»):
  - The engine gives the last line of each function (`endLine`). A map without it keeps the rule by file.
  - The update reads the changed lines with `git diff -U0`. A changed line belongs to the innermost function that
    holds it. A changed line outside each function is a change of the top-level code of its file. A removal belongs
    to the function that holds the line before it and the line after it.
  - `changed` only for a feature whose own function changed (without the features below it). A feature that only
    calls a changed function, a feature with another function in the changed file and a parent of a changed feature
    get no mark.
  - The map keeps the changed functions of each marked feature (`changedFunctions`): the data of S53.
- Done when:
  - On a clone, the update from `7636ec3` to `a6bbc4f` marks only the features of `App()`, the panel, the dialog of the
    changes and `explain-feature-modules.ts`: about 5 to 8 in place of 29. «Open the branches of changed code» has no
    mark.
  - `scripts/gate.sh` passes.
- Result: `endLine` of the TypeScript adapter and of the schema; `readChangedLinesBetween` and `parseChangedLines`;
  `findChangedFunctions` (`update-code-map/find-changed-functions.ts`); the rule by function of `markChangedFeatures`;
  `changedFunctions` of a feature. 11 new tests. A real run on a clone of this repo, the map without the namer:
  - the update from `7636ec3` to `a6bbc4f` (the commit of S51) gave 6 `changed` in place of 29: «Interactive map
    page» (`App`, the top-level code of `App.tsx`, `explainFeatureModules`, `addName`), «Show the selected feature
    panel» (`FeaturePanel`), «Show the changed lines of a feature» (`FeatureChangesDialog`), «List the changed files
    and lines» (`ChangedFiles`), «Show one changed file» (`ChangedFile`, `describeModuleReason`, `listNames`) and
    «Open the file lists of a feature» (`PanelModules`);
  - «Open the branches of changed code» (`findOpenedNodes` of `App.tsx`) had no mark.

### S53 — A click on a changed feature shows the changed code at once, as a diff of an editor, and the affected modules

- Details: the card that the owner accepted («go»), with the addition of the owner:
  - The panel «Changes» opens at once for each selected feature, at the right of the map. No button and no dialog.
  - «Changed modules»: each changed file of the feature and of the features below it, with its changed functions.
  - The code of each changed function, as in Cursor: the old and the new line numbers, «+» lines in green, «−» lines
    in red, the colors of the code (`prism-react-renderer`), only the lines of this function.
  - A feature without its own change, with changed features below it: the modules and the code of each of them.
    Without a change: «No change since your last view.»
  - «Affected»: the features that call the changed functions. A click selects the feature.
  - The dialog «Changes in …» and the button «Show the changes» of S50b go away.
- Done when:
  - At 1280 px or more, a click on «Interactive map page» after the commit of S51 shows at once «Changed modules» and
    the diff of `App()` with its line numbers and colors.
  - A feature without a change shows «No change since your last view.». At 375 px the panel has no horizontal scroll.
  - `scripts/gate.sh` passes.
  - After an update of the tool, a reload of the page gets the new page: `index.html` has `Cache-Control: no-cache`.
    (added by fix)
- Result: `FeatureChangesView.tsx`, `find-affected-features.ts`, the groups by function of `readFeatureChanges`,
  `find-function-at-line.ts` (moved from S52), the new dependency `prism-react-renderer` 2.4.1. `FeatureChangesDialog.tsx`
  went away. 3 new tests and 12 tests rewritten for the groups. A real run on the clone of S52 (the update from `7636ec3` to `a6bbc4f`, port 4890), in Chrome
  (Playwright):
  - 1440 px: the header told «● 6 changed». «Interactive map page» opened the panel at once: «Changed modules» with
    `App.tsx` (the code at the top of the file, `App()`), `explain-feature-modules.ts`, `FeaturePanel.tsx` and
    `FeatureChangesDialog.tsx`, then a group for each changed feature, and the diff of `App()` «+7 −0» with the line
    numbers and the colors of TSX;
  - «Show the selected feature panel»: only `FeaturePanel()` with its 4 added lines, and «Affected»: «Interactive map
    page — calls FeaturePanel() in src/show-code-map/web-page/App.tsx». A click on it selected «Interactive map page»;
  - «Change the map theme»: «No change since your last view.» (a panel 81 px high);
  - «Mark as viewed» of «Open the file lists of a feature»: «6 changed» became «5 changed», and the panel showed «No
    change since your last view.»;
  - 375 px: the panel was above the panel of the feature, without a horizontal scroll; «Close» hid it. No message in
    the console.
- qa: the Codex review of S48 to S53 gave 7 findings, all true. The owner took all 7:
  - a commit that removed a function (dead code, or a move to another file) marked each other function of its file: the
    removal was outside each function, and the file counted as a change of its top-level code only. Now such a removal
    changes only the top-level code of the file;
  - the old first line of a replaced function went to the function above it, or to the top-level code: the diff of the
    function showed only the new line. Now removed lines with added lines just after them have the places of the added
    lines, as `git diff -U0` of the update;
  - a part of a diff with the lines of a function inside it kept the lines after the gap with false numbers. Now each gap
    starts a new part;
  - two functions with the same first line had one key, and both got the change of one of them. The key now has the name
    of the function; two functions with the same first and last lines both change;
  - a map without `endLine` used the rule by function. Now it keeps the rule by file, as S52 tells, and git does not run;
  - «Close» of the panel «Changes» hid it for a feature until a reload. Now each new selection of a feature opens it again;
  - a function without diff lines told «the code is the same as at your last view», also when git did not know the commit
    of the last view. Now only a file without a difference tells it; else «Git shows no changed line of this function.».

  6 new tests. A real run on this repo (port 4747): the changes of «Interactive map page» gave `findCodeLanguage()` with
  «+6 −2»: the 2 old lines of `countFiles` that it replaced, at their old lines 129 and 130. «Close», then «Stored map
  file», then «Interactive map page» showed the panel «Changes» again.

### S54 — The panel «Changes» is only for a changed feature, and a click in the panel of the feature opens it

- Details: the card that the owner accepted («go»):
  - The panel «Changes» does not open at once when the user selects a feature.
  - The line of the mark in the panel of the feature has the button «Show the changes», next to «Mark as viewed». Only
    a feature with its own mark `changed` has it.
  - The button opens the panel «Changes» of S53 at the right: the changed modules, the diff of each changed function,
    «Affected». When the panel is open, the button is «Hide the changes» and closes it.
  - «Close», the selection of another feature (also from «Affected») and «Mark as viewed» close the panel.
  - A feature without its own mark (for example «Interactive map page» with a changed feature below it) and a feature
    with the mark `new` have no button and no panel.
- Done when:
  - On port 4747, «Open the branches of changed code» has «Show the changes»; a click shows the diff of
    `findChangedBranches()`.
  - «Interactive map page» has no button and no panel «Changes». «Close» hides the panel. At 375 px the page has no
    horizontal scroll.
  - `scripts/gate.sh` passes.
- Result: `canShowChanges` in `describe-feature-changes.ts` (1 new test), the button «Show the changes» / «Hide the
  changes» in `FeaturePanel.tsx`, and `openChangesId` in `App.tsx` in place of `closedChangesId` of the qa of S53. A
  real run on this repo (port 4747, Chrome with Playwright), after the test commit `c071ef8` with a comment in
  `findChangedBranches`:
  - 1440 px: the header told «● 1 changed». «Open the branches of changed code» had no panel «Changes» at the
    selection, and «Show the changes» next to «Mark as viewed». A click showed the panel with the diff of
    `findChangedBranches()` «+1 −0» and «Affected: Interactive map page»; the button became «Hide the changes»;
  - «Hide the changes» and «Close» of the panel closed it. A click on «Interactive map page» in «Affected» selected
    it: no mark, no button, no panel;
  - 375 px: the panel was above the panel of the feature, without a horizontal scroll. No message in the console.

### S55 — The metro map of «Experimental» becomes «Feature tree», and the old «Feature tree» goes away

- Details: the card that the owner accepted («go»), with the 6 findings of the Codex review of the card:
  - The header has two themes: «Feature tree» (the metro map of S37a) and «Classic». «Feature tree» is the default: in
    a browser without a stored choice, with the stored value `experimental` or `feature-tree`, or with a storage that
    fails. A stored «Classic» still wins.
  - The old «Feature tree» of S29b (the cards) goes away: `FeatureTreeView.tsx`, `FeatureTreeList.tsx`,
    `layoutFeatureTree`, `findFirstExpandedGroups`, the styles of the cards and the colors of the old theme. The colors of
    the metro map move from `data-theme="experimental"` to `data-theme="feature-tree"`, in the light and the dark mode.
  - `layout-feature-tree.ts` goes away. `listFeatureTags`, `FeatureTag`, `measureTagWidth`, `formatActionCount` and
    `findFirstSentence` go into `list-feature-tags.ts`; `listFeatureGroups` and `findGroupsAbove` go into
    `group-features.ts`; `APP_CARD_ID` goes into `layout-metro-map.ts`. Each import changes, also in the tests. The
    names `Metro*` stay.
  - `App.tsx` keeps one full view state of the metro map (`expandedIds`, `anchor`, `fit`) in place of two.
  - «Legend»: the signs of the cards go away, and the signs of the metro map are for `feature-tree`.
  - The tests of the removed functions go away; the tests of the moved functions move with them.
    `store-theme-choice.test.ts` expects «Feature tree» without a choice, for an unknown value and for a storage that
    fails; the value `experimental` goes into the storage directly; a stored «Classic» wins.
  - `.antatlas/features.json`: the entries of the removed code go away, and the entries of the moved functions get the
    new file. The descriptions that the namer wrote before go into the same commit.
  - `CLAUDE.md`, the decision of S55 (it names the decisions of S29 and S29b that it replaces), and `## Later` without
    the item of S40c about the card of the app in the old «Feature tree».
- Done when:
  - The header has two themes. «Feature tree» shows the metro map at 1440 px and its list at 375 px, with its colors.
  - A fresh browser without a stored choice opens «Feature tree». A browser with the stored value `experimental`
    opens «Feature tree», and a stored «Classic» opens «Classic».
  - The search moves the view to the found station, and an opened branch keeps its station in place.
  - `scripts/gate.sh` passes.
- Result: a Codex review of the card gave 6 findings; the owner took all 6. `list-feature-tags.ts` (new), and
  `listFeatureGroups` and `findGroupsAbove` in `group-features.ts`; `FeatureTreeView.tsx`, `FeatureTreeList.tsx`,
  `layout-feature-tree.ts` and their test went away; `metroView` in `App.tsx`; `DEFAULT_THEME` in
  `store-theme-choice.ts`; 264 lines of the styles of the cards went away. 14 entries of the removed code went
  away from `.antatlas/features.json`. `tests/typescript-calls.test.ts` finds `Hub` in place of `FeatureCard`. A real
  run on this repo (port 4747, Chrome with Playwright):
  - 1440 px: the header showed «Feature tree ✓» and «Classic». The stored value `feature-tree`, no stored value and the
    value `experimental` opened the metro map with `data-theme="feature-tree"` and its colors (`--metro-1` #c4136a);
    the stored value `classic` opened «Classic»;
  - the search «Read the stored map» opened its branch (194 → 201 stations) and moved the view to the station, next to
    the panel. A click on «Load and update the stored map» closed its branch and a second click opened it: the station
    stayed at the same place. The first click moved the station 33 px to the right: the panel covered it (S37a);
  - «Legend» showed the signs of the metro map and the tags, without the signs of the cards;
  - 375 px: the list of the metro map, without a horizontal scroll. No message in the console.

### The engine of the agent context: S56a–S67

The design is in the vault: `~/Obsidian/AntAtlas Product/AntAtlas Agent Context Plan.md`. The core comes first: after
an edit, the agent gets the callers and the tests of the edited function (S56a–S60b). Then the meter tells if the
report saves steps and money (S61a–S61d). Then the card of a feature before a task: a person selects the feature on
the map, and the agent gets its card with the task (S62a–S62e). Then the scaling (S63–S67). Each stage below is the
plan of Claude of 2026-12-04; the talk of the stage can change it. Each stage ends with `scripts/gate.sh`,
`CLAUDE.md` and `.antatlas/features.json` up to date.

New folders: `src/report-function-impact/` ◆ (S57a), `src/agent-tool-calls/` (shared, S61a),
`src/measure-agent-work/` ◆ (S61b), `src/make-feature-card/` ◆ (S62a). Each one gets its rule in
`tests/architecture.test.ts`.

### S56a — Shared queries of the map: the feature of each node moves from the page into `code-map-contract`

- Plan:
  - The engine needs the feature of each node on the server side. Now `findNodeFeatures` is in the page:
    `src/show-code-map/web-page/map-view/find-affected-features.ts`. Code that two features use goes into a shared
    folder.
  - Move `findNodeFeatures(index, features)` into a new file `src/code-map-contract/find-node-features.ts`. Do not
    change its logic. The type of a feature there has only the fields that the function reads:
    `Pick<Feature, 'id' | 'parent' | 'nodes'>`.
  - `find-affected-features.ts` of the page keeps only `findAffectedFeatures` and `AffectedFeature`. Remove its
    imports of `findFeatureNodes` and `findFeaturesBelow`: after the move, the file does not use them. `App.tsx`
    imports `findNodeFeatures` from `code-map-contract`.
  - Move the test «gives the feature of each node…» into `tests/find-node-features.test.ts`. Its tree writes the
    feature of a node next to the node, and `collectTestFeatures` of `tests/support/feature-tree.ts` makes the list
    `features` (the rule of `CLAUDE.md`). The assertion does not change. In `tests/find-affected-features.test.ts`,
    only the import of `findNodeFeatures` changes.
  - `.antatlas/features.json`: the entry «Find the owner feature of each code step» gets
    `file: src/code-map-contract/find-node-features.ts`. Without this change, the entry does not find its node, and
    the feature loses its name and its description. The description does not change.
  - `CLAUDE.md`: the new file `find-node-features.ts` of `code-map-contract`; the line of `find-affected-features.ts`
    has only `findAffectedFeatures`.
  - `tests/architecture.test.ts` does not change: its rules already permit these imports.
  - The uncommitted plan S56a–S67 of `docs/PLAN.md` goes into the stage commit `stage(S56a): …`, with the trailer
    `Solo-Stage: S56a`.
- Done when:
  - `npx vitest run tests/find-node-features.test.ts tests/find-affected-features.test.ts` passes, without a change
    of the assertions.
  - `scripts/gate.sh` passes.
  - After the update of the map at the commit of the stage, `node bin/antatlas-viz.ts check --repo .` shows
    «[2] Find the owner feature of each code step — 1 function», the exit code 0 and «all of the N functions of the
    code are on the map». Before the stage: 689 functions, the exit code 0.
- Review: Codex: 3 findings — 3 in the card, 0 in Later, 0 dropped.
- Result: `findNodeFeatures` is in `src/code-map-contract/find-node-features.ts`, with the same logic and the type
  `Pick<Feature, 'id' | 'parent' | 'nodes'>`. `find-affected-features.ts` keeps only `findAffectedFeatures`, and
  `App.tsx` imports `findNodeFeatures` from `code-map-contract`. The test of the feature of each node is in
  `tests/find-node-features.test.ts`: a feature tree and `collectTestFeatures`, with the same assertion. The entry
  «Find the owner feature of each code step» of `.antatlas/features.json` has the new file. A real run:
  - `npx vitest run tests/find-node-features.test.ts tests/find-affected-features.test.ts`: 3 tests passed;
    `scripts/gate.sh` passed;
  - a local clone with the commit of the stage, and its map at that commit without the namer: `check` showed
    «[2] Find the owner feature of each code step — 1 function» at the same place as before, «all of the 689 functions
    of the code are on the map» and the exit code 0. The feature is `new` on the map: its file is new.
- qa: Codex: 5 findings — 1 fixed, 2 in Later, 2 dropped. The tests of `findNodeFeatures` and `findAffectedFeatures`
  use one tree: `tests/support/shared-call-tree.ts`, and `collectTestFeatures` makes the list `features` in both. Two
  findings are on the plans of S58a and S60a: they are in `## Later` for the talk of these stages. Dropped: the plan
  of S58b gives an edit in a new nested function to the function of the map that holds it. That is correct: the new
  function runs only through it, and the map has no caller of the new function. Dropped: the description of «Collapse
  all branches»: the uncommitted text of the namer tells that the view moves in the two themes.

### S56b — Shared queries of the map: the callers of a function, and the test files that call it

- Plan:
  - `src/code-map-contract/find-function-callers.ts`: `findFunctionCallers(index, functionKeys)` → each call of the
    functions with these keys, in the order of the tree: `{ functionKey, call, caller }`. The key comes from
    `toFunctionKey`: the file, the first line and the name.
    - `call` is the node of the function: the expanded node, a `repeat` node or a `recursion` node.
    - `caller` is the parent of `call`. It can be a node of a file: the top-level code of the file.
    - A node of a file is never a `call`: it is not a function.
    - The query takes a set of keys, not one key: one pass over the tree. S57a gives more than one function, and the
      order of the calls of the page does not change.
    - The query reads only the index that it gets. `indexNodes(root)` does not hold the trees of `unreached`.
  - A comment of the file tells the references without a call (S40a): the map keeps them as calls. The map has such an
    edge only from the first code that names the function, and only when no call reaches the function.
  - `src/code-map-contract/find-function-tests.ts`: `findFunctionTests(tests, nodeIds)` → the files of `tests` of the
    map whose `nodes` hold one of the ids, in the order of the map, each file one time. A map without `tests` → an
    empty list. A test points to the node without a mark: the ids are the nodes of the function without a mark. No
    code of the product calls it before S57a: the map shows it in «Not reached».
  - `findAffectedFeatures` of the page gets the calls from `findFunctionCallers`, and its own loop over the nodes goes
    away. The rule of the feature of a call does not change: a `repeat` or `recursion` node has its own feature, and
    an expanded node has the feature of its caller.
  - Tests: `tests/find-function-callers.test.ts` and `tests/find-function-tests.test.ts`, with a tree of
    `tests/support/feature-tree.ts`. The cases:
    - a function with two callers in two features;
    - a `repeat` node;
    - a recursion;
    - top-level code as the caller, and a node of a file that is never a `call`;
    - test files that hold the function and test files that do not: the order of the map, each file one time;
    - a function that no test calls;
    - a map without `tests`.
  - `CLAUDE.md`: the two new files of `code-map-contract`. `tests/architecture.test.ts` does not change.
  - The stage commit `stage(S56b): …` has the trailer `Solo-Stage: S56b`.
- Done when:
  - The new tests pass, and `tests/find-affected-features.test.ts` passes without a change of its assertions.
  - `scripts/gate.sh` passes.
  - After the update of the map at the commit of the stage, `node bin/antatlas-viz.ts check --repo .` gives the exit
    code 0 and «all of the N functions of the code are on the map». Before the stage: 689 functions.
  - `.antatlas/map.json` has `findFunctionCallers` and `findFunctionTests`, each with its file.
- Review: Codex: 5 findings — 5 in the card, 1 of them also in Later (S57a), 0 dropped.
- Result: `findFunctionCallers(index, functionKeys)` is in `src/code-map-contract/find-function-callers.ts`: one pass
  over the index, in the order of the tree, `{ functionKey, call, caller }` for each call; only a function or a method
  is a call. `findFunctionTests(tests, nodeIds)` is in `src/code-map-contract/find-function-tests.ts` and gives the
  `TestFile` items of the map. `findAffectedFeatures` gets its calls from `findFunctionCallers`. The tests use one
  tree: `tests/support/function-call-tree.ts`. A real run:
  - `npx vitest run` of `tests/find-function-callers.test.ts`, `tests/find-function-tests.test.ts`,
    `tests/find-affected-features.test.ts` and `tests/find-node-features.test.ts`: 12 tests passed; the file
    `tests/find-affected-features.test.ts` did not change;
  - `npm run lint` passed;
  - the map of the working tree in memory (`buildMap` and `findMissingFunctions`): 691 functions, 0 not on the map;
    `findFunctionCallers` is in the tree below `findAffectedFeatures`, and `findFunctionTests` is in `unreached`.
- qa: Codex: 3 findings — 3 fixed, 0 in Later, 0 dropped. The three findings are on the texts of the namer in
  `.antatlas/features.json`. «Mark a feature as viewed»: the page removes the marks only when it still shows the
  reviewed map. «Interactive map page» and «Open the branches of changed code»: each sentence has 25 words or fewer.
  The other texts of the namer stay as the namer wrote them.

### S57a — The impact of a function: its callers, their features and its tests (the new feature `report-function-impact`)

- Plan:
  - A new feature folder `src/report-function-impact/` ◆. It tells a coding agent what a change of a function
    affects. The name is a verb: what the feature does. `index.ts` is the only entrance of the feature.
  - `find-function-impact.ts`: `findFunctionImpact(map, functionKeys)` → `FunctionImpact[]`, one for each function:
    - `functionKey`, `name`, `file`, `line` and `feature` (`{ id, name }`) of the function. The node of the function
      is a node without a mark of the kind `function` or `method`. A node of `repo` or of a file is never the
      function. A function in no feature has no `feature`.
    - `callers`: the `name`, the `file`, the `line` and the `feature` of each caller, each caller one time, in the
      order of the map. The top-level code of a file can be a caller. The function itself is not a caller in a
      direct recursion.
    - `callingFeatures`: the features of the callers without the feature of the function, each feature one time.
    - `tests`: the file and the type of each test file (`findFunctionTests`).
    - The items are in the order of the map: the tree first, then `unreached`. A key that is not on the map gives no
      item.
  - The decision of the Later line of the review of S56b: the index holds the tree and the trees of `unreached`. The
    node of a function can be only in `unreached`, and the tests point to it. A caller in `unreached` (for example a
    migration) is real code too: it has no feature. Remove that Later line.
  - No field `hasNoCaller` (the owner accepted it at «go»): it is `callers.length === 0`, and a second field can
    disagree with the data. The text of S57b tells «no caller on the map» from an empty `callers`.
  - One rule for the feature of a call: it moves from `findAffectedFeatures` into
    `src/code-map-contract/find-node-features.ts` as `findCallFeature(featureByNode, { call, caller })`. A `repeat` or
    `recursion` node has its own feature, and an expanded node has the feature of its caller. `callers[].feature`,
    `callingFeatures` and the page use it. Thus the two lists cannot disagree.
  - `tests/architecture.test.ts`: the rule of `report-function-impact`. It imports only `code-map-contract`, and no
    package.
  - `tests/find-function-impact.test.ts`, with a tree of `tests/support/feature-tree.ts`. The cases:
    - callers in two features, and one of them is the feature of the function;
    - two callers in one other feature: `callingFeatures` has the feature one time;
    - a query of two functions in the reverse order of the map: the result has the order of the map;
    - a `repeat` call in another feature than the feature of its caller node;
    - a function without a caller, and a function that no test calls;
    - a caller in `unreached`, and a function only in `unreached` that a test calls;
    - a direct recursion;
    - a key that is not on the map, and the key of a node of a file.
  - `CLAUDE.md`: the new folder in «Structure». No code of the product calls it before S59: the map shows it in «Not
    reached».
  - The stage commit `stage(S57a): …` has the trailer `Solo-Stage: S57a`.
- Done when:
  - The new tests pass, and `tests/find-affected-features.test.ts` passes without a change of its assertions.
    `scripts/gate.sh` passes.
  - A script in the scratchpad reads `.antatlas/map.json` of this repo. `findFunctionImpact` for
    `findChangedFunctions` gives the feature «Find the changed functions», the caller `readChangedCodeSince`
    (`src/update-code-map/update-map.ts`) with its feature, and the test `tests/find-changed-functions.test.ts`
    (unit).
  - After the update of the map at the commit of the stage, `node bin/antatlas-viz.ts check --repo .` gives the exit
    code 0 and «all of the N functions of the code are on the map». `.antatlas/map.json` has `findFunctionImpact` in
    `unreached`.
- Review: Codex: 5 findings — 4 in the card, 1 dropped (the removal of `hasNoCaller` is the decision of the owner,
  and the owner accepted it).
- Result: `findFunctionImpact(map, functionKeys)` is in `src/report-function-impact/find-function-impact.ts`, and
  `index.ts` is the only entrance of the feature. The index holds the tree and the trees of `unreached`.
  `findCallFeature` of `src/code-map-contract/find-node-features.ts` gives the feature of each call to the report and
  to `findAffectedFeatures` of the page. `tests/architecture.test.ts` has the rule of `report-function-impact`: only
  `code-map-contract`, no package. A real run:
  - `tests/find-function-impact.test.ts`: 8 tests passed; `tests/find-affected-features.test.ts` passed without a
    change; `npm run lint` passed;
  - a script in the scratchpad on `.antatlas/map.json` (commit `36c78f4`): `findChangedFunctions` has the feature
    «Find the changed functions», the caller `readChangedCodeSince` (`src/update-code-map/update-map.ts`, «Build and
    keep a new map») and the test `tests/find-changed-functions.test.ts` (unit).
- qa: Codex: 1 finding — 1 fixed, 0 in Later, 0 dropped. Two functions can have one key: a getter and a setter on
  one line. The report gave one item for them: the callers of the two functions, and only the tests of the first one.
  Now each node of a function with the key gives one item. A `repeat` or a `recursion` call goes to the node of its
  `ref`, and the tests come from the id of the node. A new test has the getter and the setter. On `.antatlas/map.json`
  (commit `dd40cda`) the report of all of the 745 functions did not change.

### S57b — The impact of a function: the short text of the report

- Plan:
  - `src/report-function-impact/format-function-impact.ts`: `formatFunctionImpact(impacts)` → plain text, not JSON.
    `index.ts` exports it. One block for each function, in the order of `impacts` (the order of the map):

    ```text
    findChangedFunctions — src/update-code-map/find-changed-functions.ts:35 · «Find the changed functions»
      called by 1:
        readChangedCodeSince — src/update-code-map/update-map.ts:179 · «Build and keep a new map»
      other features 1: «Build and keep a new map»
      tests 1:
        tests/find-changed-functions.test.ts (unit)
    ```

    - A function or a caller in no feature → `· in no feature`.
    - The top-level code of a file as a caller → `top-level code — <file> · «<feature>»`, with its feature too.
    - `FunctionCaller` gets `isTopLevelCode` from `findFunctionImpact`: the caller node has the kind `file`. The text
      does not compare the name with the file.
    - An empty `callers` → the line `no caller on the map: the code can call it through a table or an interface`.
    - An empty `callingFeatures` → no line «other features».
    - An empty `tests` → `tests: none`.
    - An empty list `impacts` → an empty text. The code that calls it tells the reason (S59).
  - The limits:
    - Each list shows its first 5 items, then `and N more`.
    - Each value of the map (a name, a file, the name of a feature) is on one line: a line break or a control
      character becomes a space. A value of more than 100 characters is cut, with `…` at the end.
    - The full text has at most 2,048 bytes in UTF-8 (`TextEncoder`, no `node:` module). The budget includes the
      line breaks and the last line `and N more lines (the limit of 2048 bytes)`.
  - The same input gives the same text: no time, no random value, no sort other than the order of `impacts`.
  - `tests/format-function-impact.test.ts`. The cases:
    - a short report: the exact text;
    - a function without a caller and without a test;
    - a function in no feature;
    - top-level code as a caller, with a feature and without one;
    - 7 callers → 5 lines and `and 2 more`;
    - a name with a line break, and a name of more than 100 characters;
    - many functions with multibyte text: at most 2,048 bytes, and the correct number in the line of the limit;
    - an empty list.
  - `CLAUDE.md`: the new file of the feature. `tests/architecture.test.ts` does not change.
  - The stage commit `stage(S57b): …` has the trailer `Solo-Stage: S57b`.
- Done when:
  - The tests pass, and `scripts/gate.sh` passes.
  - A script in the scratchpad reads `.antatlas/map.json` of this repo. It prints the report of
    `findChangedFunctions` (as in the example above), and the report of `toFunctionKey`: 7 callers on the map → 5
    lines and `and 2 more`. Each text has at most 2,048 bytes.
- Review: Codex: 3 findings — 3 in the card, 0 in Later, 0 dropped.
- Result: `formatFunctionImpact(impacts)` is in `src/report-function-impact/format-function-impact.ts`, and `index.ts`
  exports it. `FunctionCaller` has `isTopLevelCode` when the caller node has the kind `file`. Each value of the map is
  on one line (`\p{Cc}`, U+2028 and U+2029 become a space) and has at most 100 code points. The cut of the text keeps
  the most full lines that fit in 2,048 bytes with the line of the limit. A real run:
  - `tests/format-function-impact.test.ts`: 9 tests passed; `tests/find-function-impact.test.ts` passed, with
    `isTopLevelCode: true` on the 3 callers of a file;
  - a script in the scratchpad on `.antatlas/map.json` (commit `c4c4f4a`): the report of `findChangedFunctions` is the
    text of the example above (329 bytes). The report of `toFunctionKey` has «called by 7:», 5 lines and `and 2 more`
    (914 bytes). The report of all of the 745 functions has 1,921 bytes, and its last line is
    `and 3946 more lines (the limit of 2048 bytes)`.
- qa: Codex: 2 findings — 2 fixed, 0 in Later, 0 dropped. A control of the text direction (`Bidi_Control`, for example
  U+202E) in a value of the map becomes a space. Each list formats only the items that it shows.

### S58a — From the current file to the map: the ranges of the functions in the working tree

- Plan:
  - The map tells the lines of each function at the commit of the map. An uncommitted edit moves them.
  - The type `DiffPartRange` (`oldFirst`, `oldCount`, `newFirst`, `newCount`) is in
    `src/code-map-contract/shift-function-ranges.ts`. The name `DiffPart` is already the part of a diff with its lines.
  - `update-code-map/parse-file-diff.ts`: `parseDiffPartRanges(output)` → `DiffPartRange[]` from the heads
    `@@ -a,b +c,d @@` of the output of `git diff -U0`. A head without a count has the count 1. `parseChangedLines` uses
    it: one rule for the head of a part.
  - `update-code-map/read-git-state.ts`: `readWorkingTreeDiff(repoPath, commit, file)` → `DiffPartRange[] | undefined`.
    - It runs `git --literal-pathspecs diff -U0 --inter-hunk-context=0 --no-renames --no-color --no-ext-diff
      --no-textconv --relative <commit> -- <file>`, with a list of arguments and no shell.
    - `--inter-hunk-context=0`: without it, git can join two separate edits into one part.
    - `commit` must have the form of `COMMIT_ID`, and `readCommit` must find a commit, not a tree. Else git does not
      run the diff.
    - `undefined`: the commit is not correct, or git cannot read the diff.
    - `update-code-map/index.ts` exports the reader.
  - `src/code-map-contract/shift-function-ranges.ts`: `shiftFunctionRanges(functions, parts)` → for each function of
    the file: its node of the map (with the original key), and its current `line` and `endLine`, or no current range.
    It is shared: the card of a feature (S62b) uses it too. The rules:
    - A part fully above the function moves the two lines by `newCount − oldCount`. An insertion after a line above
      the first line is above the function.
    - A part inside the function moves only its last line.
    - A part below the function changes nothing. An insertion just after the last line is below the function.
    - A part that covers the first line and has new lines keeps the function: its first line is the first new line
      of the part. This is the edit of the signature: the Later line of the qa of S56a goes into this card. Remove it
      from `## Later`.
    - A part without new lines that removes the first line: the function has no current range.
    - A part that covers the last line puts the last line at the end of the new lines of the part. For a removal only,
      this is `newFirst`: the line before the removal. The last line is never above the first line.
  - The entry point gives the reader to `reportEditImpact` in S59 (the owner accepted it at «go»): no code calls the
    reader in S58a.
  - Tests:
    - `tests/shift-function-ranges.test.ts`: a part above, inside and below a function; an insertion just after the
      last line; a new function between two functions (the lower function moves, and the new lines are in no range);
      a removed function; an edit of the signature; a removal that covers the last line; nested functions; two edits
      with an unchanged line of the function between them; a moved function keeps its original key.
    - `tests/parse-file-diff.test.ts`: `parseDiffPartRanges` with `@@ -5 +5,2 @@`, `@@ -3,0 +4,2 @@` and
      `@@ -7,2 +8,0 @@`. `parseChangedLines` gives the same result as before.
    - The reader, with a temporary git repo as in `tests/watch-code-changes.test.ts`: an uncommitted edit → the parts;
      an unknown commit → `undefined`; the id of a tree → `undefined`; an option in place of a commit → `undefined`,
      and git does not run.
  - `CLAUDE.md`: the new functions and the new file. The stage commit `stage(S58a): …` has the trailer
    `Solo-Stage: S58a`.
- Done when:
  - The tests pass, and `scripts/gate.sh` passes.
  - A script in the scratchpad makes a temporary clone of this repo at the commit of `.antatlas/map.json`, and copies
    that map into the clone. The working tree of the owner and the dev server do not change.
    - Add 3 lines at the start of `src/update-code-map/find-changed-functions.ts`. `readWorkingTreeDiff` and
      `shiftFunctionRanges` give `findChangedFunctions` with the line 35 → 38, and `endLine` + 3.
    - Edit the signature of the same function: the function stays.
    - Then delete the clone.
- Review: Codex: 7 findings — 6 in the card, 0 in Later, 1 dropped (the move of the reader to S59 is the decision of
  the owner, and the owner accepted it).
- Result: `shiftFunctionRanges(functions, parts)` and the type `DiffPartRange` are in
  `src/code-map-contract/shift-function-ranges.ts`; each result keeps its node of the map, and `current` is absent when
  a part without new lines removes the first line. `parseDiffPartRanges` reads the heads of `git diff -U0`, and
  `parseChangedLines` uses it. `readWorkingTreeDiff` runs git only for a commit id that git knows as a commit, and
  `update-code-map/index.ts` exports it. A real run:
  - `tests/shift-function-ranges.test.ts` (11 tests), `tests/parse-file-diff.test.ts` and `tests/read-git-state.test.ts`
    (real git: two edits with one unchanged line between them give two parts; an unknown commit and the id of a tree
    give `undefined`; for `--output=…` in place of a commit, `execFileSync` does not run) passed;
  - a script in the scratchpad made a clone at `00e94a2` with that map. 3 lines at the start of
    `find-changed-functions.ts` gave the part `-0,0 +1,3`, and `findChangedFunctions` moved from 35-62 to 38-65 with
    the key `…:35:findChangedFunctions`. After an edit of its signature (the part `-35 +38`), it stayed at 38-65. The
    script removed the clone, and the working tree of the owner had only the changes of the stage.
- qa: Codex: 3 findings — 3 fixed, 0 in Later, 0 dropped. After a staged removal (`git rm`), a file that is on disk
  again is compared with the file of the commit (`<commit>:./<file>`); without the file on disk, the removal stays.
  The two readers of `git diff -U0` use `--text`: a source file that git takes as binary still gives its parts. The
  parsers read a head only at the start of a line of the output, split at `\n`: a line separator of Unicode in the code
  does not start a head, and `parseFileDiff` and `parseDiffPartRanges` have one rule for a head. A clone at `67e4ce3`
  with that map: `git rm` gave no current range; `git rm` and the file again with 3 lines at the start moved
  `findChangedFunctions` from 35-62 to 38-65; a line with a NUL byte and a line with U+2028 and the text of a head each
  moved it to 36-63.

### S58b — From the edited lines to the changed functions of the map

- Plan:
  - Before the build: the commit `chore: Store the texts of the namer after S58a` (done: `e5aeb61`).
  - `src/report-function-impact/find-edited-functions.ts`: `findEditedFunctions(map, file, editedLines, parts)` →
    `{ functionKeys: Set<string>, newCodeLines: number[] }`.
    - It is a pure function: the code that calls it gives the parts of the diff (`DiffPartRange[]`). It does not run
      git.
    - `editedLines` are the lines of the file now, in the working tree, not at the commit of the map.
    - The functions of the file: the nodes of the kind `function` or `method` without a mark and with `endLine`, in
      the tree and in `unreached`, one for each id of a node. Do not use `listFunctionsByFile`: it keeps one node for
      each key, and a getter and a setter with one key and other lines then lose a range.
    - `shiftFunctionRanges` gives the current ranges. A function without `current` is not in the search.
    - Each line alone, as in `findChangedFunctions` (S52): the innermost functions whose current range holds the
      line (`findInnermostFunctions` on copies of the nodes with the current lines). Two or more functions with the
      same range give all of their keys. The key is the original key of the node of the map (`toFunctionKey` with
      the first line at the commit of the map).
    - A line that no function of the map holds goes into `newCodeLines`: new code since the map, or top-level code.
    - `functionKeys` is in the order of the map, each key one time: the `ReadonlySet` of `findFunctionImpact`.
      `newCodeLines` is in the order of the lines, each line one time.
    - A file that is not on the map, or a map without `endLine` (before S52): no function, and each line is in
      `newCodeLines`.
  - `report-function-impact/index.ts` exports it. `tests/architecture.test.ts` does not change.
  - `tests/find-edited-functions.test.ts`. An edit:
    - in a function;
    - in a nested function: the key of the inner function;
    - in top-level code;
    - in a new function since the map: `newCodeLines`;
    - in a new nested function in an old function: the old function;
    - after a shift of 3 lines;
    - in a range over two functions: the two keys;
    - in the signature: the function stays;
    - in two functions with other names and the same range: the two keys;
    - in a getter and a setter with one key and other ranges;
    - in two functions with one name on other lines;
    - in a file that is not on the map;
    - with a map without `endLine`.
  - `CLAUDE.md`: the new file of the feature. Check `.antatlas/features.json`: the new function is in «Not reached»
    before S59, so it needs no entry. Add one only if the map shows a feature without a name.
  - The stage commit `stage(S58b): …` has the trailer `Solo-Stage: S58b`.
- Done when:
  - The tests pass, and `scripts/gate.sh` passes.
  - A script in the scratchpad imports the code of this repo. The repo that it reads is a temporary clone at the
    commit of `.antatlas/map.json`, with a copy of that map. The working tree of the owner does not change.
    - Add 3 lines at the start of `src/update-code-map/find-changed-functions.ts`, and give the lines 43–44.
    - The script stops with an error when `readWorkingTreeDiff` gives no diff.
    - `findEditedFunctions` gives the key `src/update-code-map/find-changed-functions.ts:35:findChangedFunctions`.
    - `findFunctionImpact` and `formatFunctionImpact` print the report with the caller `readChangedCodeSince`.
    - The lines 1–3 are in `newCodeLines`.
    - Then delete the clone.
- Review: Codex: 6 findings — 5 in the card, 0 in Later, 1 dropped (the code of S58a did not exist during the review;
  now it is in `67e4ce3`).
- Result: `findEditedFunctions(map, file, editedLines, parts)` is in `src/report-function-impact/find-edited-functions.ts`,
  and `index.ts` exports it. It shifts the functions of the file with `shiftFunctionRanges`, and for each edited line it
  gives the original keys of the innermost functions, or the line in `newCodeLines`. A real run:
  - `tests/find-edited-functions.test.ts` (13 tests: each edit of the card) passed;
  - a script in the scratchpad made a clone at `e5aeb61` with that map, and added 3 lines at the start of
    `find-changed-functions.ts`. `readWorkingTreeDiff` gave the part `-0,0 +1,3`. The lines 1–3 and 43–44 gave the key
    `src/update-code-map/find-changed-functions.ts:35:findChangedFunctions` and `newCodeLines` 1–3. The report named
    the caller `readChangedCodeSince` of «Build and keep a new map» and the test `tests/find-changed-functions.test.ts`.
  - without the edit, the script stopped with the error «readWorkingTreeDiff gives no diff». The script removed the
    clone each time, and the working tree of the owner had only the changes of the stage.
- qa: Codex: 1 finding — 1 fixed, 0 in Later, 0 dropped. `functionKeys` is in the order of the first node of each key
  in the map. Before the fix, a key whose later node only held an edit came after the keys of the nodes between them.
  A new test (a setter, then `save`, then a getter with the key of the setter) failed before the fix and passes now.

### S59 — The command `impact`: the report for the lines of a file

- Plan:
  - `src/report-function-impact/report-edit-impact.ts`: `reportEditImpact({ map, file, lines, readDiffParts })` →
    `{ text }` or `{ problem }`. `index.ts` only exports it. The command of this stage and the hook of S60a use it.
    - First, it finds if the file is on the map: a node in the tree or in `unreached`. A file that is not on the map
      gives one line `<file> is not on the map at <commit>`, and the diff is not read.
    - Then: `readDiffParts(map.commit, file)` → `findEditedFunctions` → `findFunctionImpact` →
      `formatFunctionImpact`.
    - `readDiffParts` is a small interface of the feature: `(commit, file) => DiffPartRange[] | undefined`. The entry
      point gives `readWorkingTreeDiff` of `update-code-map` with its `repoPath`, as it gives `FileChangesReader`. The
      feature does not import `update-code-map`.
    - The first line: `The impact of the edit of <file> <first>-<last> (the map at <7 characters of the commit>):`.
    - One line for each continuous range of `newCodeLines`:
      `lines <a>-<b> of <file> are in no function of the map: new code or top-level code`.
    - `readDiffParts` gives `undefined` → `{ problem: 'git cannot read the diff of <file> from the commit of the map
      <commit>' }`.
    - The name of the file in each line outside the formatter follows the one-line rule of S57b: `toOneLineValue` of
      `format-function-impact.ts` becomes shared in the feature.
  - `bin/antatlas-viz.ts`: the command `impact --repo <path> --file <file> --lines <first>[-<last>]`.
    - `impact` runs before `findTarget`: it needs only the stored map and git. It works in a repo without the entry
      file.
    - `--file`: a path from the repo root, or an absolute path. The repo and an existing file become real paths
      (`realpath`): on macOS `/tmp` is `/private/tmp`, and the hook of S60a gives an absolute path. A path outside the
      repo, also through a symbolic link → the usage and the exit code 2. The map and git get the normal path from the
      repo root.
    - `--lines`: `N` or `N-M`, safe integers, `1 ≤ N ≤ M`, at most 10,000 lines. Else the usage and the exit code 2.
    - The map: `readMapFile` of `analysed-repo`. No stored map, or a map that cannot be read → a message and the exit
      code 2, as `check`. `{ problem }` → stderr and the exit code 1. Else the text goes to stdout, and the exit code
      is 0.
    - `USAGE` tells the command.
  - Tests:
    - `tests/report-edit-impact.test.ts`, with a fake `readDiffParts`: an edit in a function; a file that is not on the
      map (the diff is not read); lines in no function; lines in functions and in no function (separate ranges);
      `readDiffParts` gives `undefined`; a file name with a line break.
    - `tests/antatlas-viz.test.ts`, a temporary repo with a stored map: the report and the exit code 0; the report
      after the removal of the entry file; no stored map → 2; `--lines 5-3` and a range that is too large → 2; a path
      outside the repo and a symbolic link to the outside → 2.
  - `CLAUDE.md`: the command in «Commands», the new file of the feature, and a line about `impact` in the text of
    `bin/antatlas-viz.ts`. The report is now reachable: after the update of the map, check that the new features have
    names, and add entries to `.antatlas/features.json` when the namer gives none.
  - The stage commit `stage(S59): …` has the trailer `Solo-Stage: S59`.
- Done when:
  - The tests pass, and `scripts/gate.sh` passes.
  - On this repo,
    `node bin/antatlas-viz.ts impact --repo . --file src/update-code-map/find-changed-functions.ts --lines 40-41`
    prints `findChangedFunctions`, its caller `readChangedCodeSince` (`update-map.ts`, «Build and keep a new map») and
    `tests/find-changed-functions.test.ts`.
  - A temporary clone at the commit of `.antatlas/map.json`, with a copy of that map (the working tree of the owner
    does not change): add 3 lines above the function; the command with `--repo <clone> --lines 43-44` gives the same
    function. Then delete the clone.
  - The command ends in at most 1 s (`/usr/bin/time`). The report of the stage tells the measured time. Before the
    stage: `--help` 0.22 s, the read of the map 15 ms.
- Review: Codex: 9 findings — 8 in the card, 0 in Later, 1 dropped (the code of S58b did not exist during the review;
  now it is in `8ecb664`).
- Result: `reportEditImpact({ map, file, lines, readDiffParts })` is in
  `src/report-function-impact/report-edit-impact.ts`, and `index.ts` exports it with the type `DiffPartsReader`.
  `toOneLineValue` of `format-function-impact.ts` is shared in the feature. The command `impact` of
  `bin/antatlas-viz.ts` runs before `findTarget`, and gives `readWorkingTreeDiff` with the real path of the repo. A
  real run:
  - `tests/report-edit-impact.test.ts` (7 tests) and the 3 new tests of `tests/antatlas-viz.test.ts` (the report, a
    repo through a symbolic link, an uncommitted edit, no entry file, no stored map → 2, an unknown commit of the map
    → 1, 11 wrong arguments → 2) passed;
  - on this repo (the map at `1051b1f`), `impact --file src/update-code-map/find-changed-functions.ts --lines 40-41`
    printed `findChangedFunctions`, the caller `readChangedCodeSince` (`update-map.ts`, «Build and keep a new map») and
    `tests/find-changed-functions.test.ts` (unit);
  - a clone at `1051b1f` with that map and 3 lines above the function: `--lines 43-44` gave the same report, and
    `--lines 1-3` gave «lines 1-3 … are in no function of the map». The script removed the clone;
  - the time (`/usr/bin/time`, 5 runs on this repo): 0.26–0.30 s (real), less than 1 s; in the clone 0.31 s.
- QA: Codex: 5 findings — 4 fixed, 0 in Later, 1 dropped. Fixed: the report does not show a commit of the map that is
  not a full commit id (a problem, the exit code 1); an unknown option or an option without its value gives the usage
  and the exit code 2; a symbolic link without its target and a folder are usage errors. Dropped (low): the report of
  a removed file; the line in `## Later` from the build keeps it.

### S60a — The hook of Claude Code: the report after each edit

- Facts before the card (the hooks reference https://code.claude.com/docs/en/hooks.md, and the session logs of this
  repo):
  - The input of `PostToolUse` on stdin: the common fields, `tool_name`, `tool_input` and `tool_response`. «The exact
    schema depends on the tool». A failed call has `tool_response` as a string.
  - The output: one JSON object on stdout, exit code 0:
    `{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"…"}}`. The exit code 2 shows stderr to
    Claude: the hook never uses it.
  - The timeout of a command hook is 600 s by default. On a timeout, Claude Code drops the output, and the agent
    continues.
  - `MultiEdit` is not a documented tool. The edits of a subagent start the same hooks.
  - `tool_response.structuredPatch` (`oldStart`, `oldLines`, `newStart`, `newLines`, `lines` with ` `, `-`, `+`) is not
    documented. The session logs have it for each `Edit` and `Write`; a `Write` of the type `create` has an empty patch.
- Plan:
  - Before the build: the commit `chore: Store the texts of the namer after S59` (done: `106d6d4`).
  - First, record the real input of the hook. A temporary `PostToolUse` hook writes its stdin into a file. Run
    `claude -p --model haiku --settings <file>` in a temporary folder, with one `Edit` and one `Write` of an existing
    file. The cost is a few cents.
    - Select the fields from these inputs. When the input has no `structuredPatch`, stop with `RESULT: BLOCKED`.
    - The recorded inputs become the test data `tests/support/claude-code-hook-payloads.ts`. Replace the home path and
      the session ids with neutral values.
  - The edited lines come from `structuredPatch` of the tool response, not from a search of `new_string` in the file.
    They are the lines of this edit only, also for `Write`: this closes the Later line of the qa of S56a about `Write`
    (remove it from `## Later`). Without `structuredPatch`, the hook gives no output. A line in `## Decisions`, revisit
    if: Claude Code stops to give `structuredPatch` to the hook.
  - `src/report-function-impact/claude-code-edit-hook.ts`, an adapter (the name of the technology and of its
    contract). `index.ts` exports it.
    - `readClaudeCodeEdit(payload)` → `{ filePath, lineRanges }` or `undefined`. A `zod` schema checks the input.
      `tests/architecture.test.ts` permits `zod` only in this file of the feature, with a test for it.
    - The lines: for each group of adjacent changed lines in a part of the patch, the new line numbers of the `+`
      lines. A group with only removed lines gives the line before the removal, at least 1. Thus one part that
      changes two functions gives the two functions.
    - A failed call, another tool, or an input without a patch → `undefined`.
    - `writeClaudeCodeHookOutput(text)` → the JSON of the output.
  - `reportEditImpact` takes `lines: readonly EditedLineRange[]`: one `Edit` with `replace_all` gives more than one
    part. The result gets `editedFunctionCount`. The hook prints the report only when the edit changed at least one
    function of the map. The output of `impact` does not change.
  - `bin/antatlas-viz.ts`: the command `edit-hook --repo <path>`.
    - It runs before the shared check of the repo (that check exits with the code 2), and before `findTarget`.
    - It reads stdin in chunks and counts the bytes. More than 10 MB → no output.
    - The path: the same check of the real path in the repo as `impact`. The map: `readMapFile`. The reader:
      `readWorkingTreeDiff`.
    - An empty stdin, a broken JSON, a file outside the repo, no folder of the repo, no stored map, a file that is not
      on the map, an edit only in new code, `{ problem }`, or any error → stdout and stderr stay empty, and the exit
      code is 0. The hook never stops the agent.
    - No timer of its own: the timeout of the hook in the settings (S60b) stops it.
  - Tests:
    - `tests/claude-code-edit-hook.test.ts`: `readClaudeCodeEdit` with each recorded input; a part of the patch that
      changes two functions; a removal; the exact JSON of the output.
    - `tests/report-edit-impact.test.ts`: more than one range, and `editedFunctionCount`.
    - `tests/antatlas-viz.test.ts`: the input of a hook gives the JSON with the report; an `Edit` of one function, then
      a `Write` of another function of the same file: the report names only the second function; each refusal and an
      input of more than 10 MB give two empty streams and the exit code 0; no folder of the repo → the exit code 0.
    - `tests/architecture.test.ts`: `zod` only in the adapter.
  - `CLAUDE.md`: the command and the new file. The stage commit `stage(S60a): …` has the trailer `Solo-Stage: S60a`.
- Done when:
  - The tests pass, and `scripts/gate.sh` passes.
  - The recorded input of an `Edit` of the lines 40–41 of `findChangedFunctions` on stdin of
    `node bin/antatlas-viz.ts edit-hook --repo .` prints the JSON. Its `additionalContext` has the report with
    `readChangedCodeSince` and `tests/find-changed-functions.test.ts`.
  - An empty or a broken input prints nothing, with the exit code 0. Each run ends in at most 1 s.
- Review: Codex: 9 findings — 8 in the card, 0 in Later, 1 dropped (no timer of its own: the timeout of the hook of
  S60b stops it, and the agent continues).
- Result: the adapter `src/report-function-impact/claude-code-edit-hook.ts` (`readClaudeCodeEdit`,
  `writeClaudeCodeHookOutput`; the only file of the feature with `zod`), `reportEditImpact` with a list of ranges and
  `editedFunctionCount`, and the command `edit-hook --repo <path>` of `bin/antatlas-viz.ts`. A real run:
  - the record: `claude -p --model haiku` (Claude Code 2.1.332, 7 turns, $0.002) in a temporary folder, with a
    temporary hook that wrote its stdin into a file: an `Edit` of the lines 40-41 of `findChangedFunctions`, an `Edit`
    with `replace_all` (two parts), a `Write` of an existing file and a `Write` of a new file. Each input had
    `tool_response.structuredPatch`; the `Write` of the new file had an empty patch. The inputs, with a neutral folder
    and neutral ids, are `tests/support/claude-code-hook-payloads.ts`;
  - `tests/claude-code-edit-hook.test.ts` (17 tests), 1 new test of `tests/report-edit-impact.test.ts`, the 2 new
    tests of `tests/antatlas-viz.test.ts` (an `Edit` of `log`, then a `Write` of `report`: the second report names
    only `report`; 11 refusals and errors give two empty streams and the exit code 0) and 7 new cases of
    `tests/architecture.test.ts` passed;
  - on this repo (the map at `106d6d4`), the recorded `Edit` with the path of this repo on stdin of
    `node bin/antatlas-viz.ts edit-hook --repo .` printed the JSON in 0.27 s: its `additionalContext` named
    `findChangedFunctions`, the caller `readChangedCodeSince` («Build and keep a new map») and
    `tests/find-changed-functions.test.ts`. An empty input and a broken input printed nothing, with the exit code 0, in
    0.23 s and 0.21 s.
- QA: Codex: 3 findings — 3 fixed, 0 in Later, 0 dropped. Fixed: a group of removed lines gives a removal point, and
  only the function that holds the line before and the line after it changed (the stage named `reportEditImpact` after
  the removal of `isFileOnMap` below it); the file on disk must have the lines of the patch before and after the
  report (another edit can move them); the first line and the lines of the new code show the first 5 items, then «and
  N more». The report of a function that the edit removes whole is a new line in `## Later`. The Later line of the
  stage about `replace_all` is closed.

### S60b — The hook in this repo, and the first real session with it

- Plan:
  - `.claude/settings.json` of this repo: a `PostToolUse` hook with the matcher `Edit|MultiEdit|Write`. It runs
    `node "$CLAUDE_PROJECT_DIR"/bin/antatlas-viz.ts edit-hook --repo "$CLAUDE_PROJECT_DIR"`, with `timeout: 10`. The
    hook `solo-guard.sh` stays. `solo-guard` asks the owner to approve this edit: one approval.
  - The real session, before the stage commit:
    - A temporary git worktree at HEAD: `git worktree add --detach <scratchpad>/s60b-worktree HEAD`.
    - In the worktree: a symbolic link to `node_modules` of this repo (without it, the hook cannot load `zod`), and a
      copy of `.antatlas/map.json` (git does not keep it).
    - In the folder of the worktree:
      `claude -p --model haiku --max-turns 6 --max-budget-usd 0.5 --permission-mode acceptEdits --output-format json
      --settings <this repo>/.claude/settings.json`. Thus the session gets the hook from the new file.
    - The task of the session: change one line in `findChangedFunctions` of
      `src/update-code-map/find-changed-functions.ts`, then stop.
    - The expected cost is about $0.01 (the owner knows it). The report tells the real cost from `total_cost_usd`.
  - The check: find the transcript by `session_id` in `${CLAUDE_CONFIG_DIR:-~/.claude}/projects/*/<session_id>.jsonl`.
    It has the report of the hook (`The impact of the edit of src/update-code-map/find-changed-functions.ts …`) as the
    additional context, right after the `Edit`. Copy these lines into the scratchpad as the evidence.
  - Clean: `git worktree remove --force`. Delete only the transcript of this run, and its folder when it is empty. The
    working tree of this repo has no change from the run.
  - `CLAUDE.md`: a line about the hook of this repo (`.claude/settings.json` → `PostToolUse` → `edit-hook`). The stage
    commit `stage(S60b): …` has the trailer `Solo-Stage: S60b`.
- Done when:
  - The transcript of the real session has the report as the additional context of the hook, right after the edit.
  - The worktree is removed: `git worktree list` shows only the main working tree, and `git status` is clean after the
    commit.
  - `scripts/gate.sh` passes.
- Review: Codex: 6 findings — 5 in the card, 1 in Later (S66), 0 dropped.
- Result: `.claude/settings.json` has the hook `PostToolUse` (`Edit|MultiEdit|Write`, `timeout: 10`) next to
  `solo-guard.sh`, and `CLAUDE.md` tells it. A real run:
  - a worktree at `46c310c` with a link to `node_modules` and a copy of the map at `46c310c`;
  - `claude -p --model haiku … --settings <this repo>/.claude/settings.json` (Claude Code 2.1.332, 3 turns,
    $0.0069): a `Read`, then one `Edit` of the line 42 of `findChangedFunctions`;
  - the transcript, right after the `Edit` and its result: `hook_success` (`PostToolUse:Edit`), then
    `hook_additional_context` with «The impact of the edit of src/update-code-map/find-changed-functions.ts 42-42 (the
    map at 46c310c)», the caller `readChangedCodeSince` and `tests/find-changed-functions.test.ts`. The agent told the
    caller and the test in its answer;
  - `git worktree remove --force` removed the worktree, and `git worktree list` showed only the main working tree.
    The transcript of the run and its empty folder are deleted.
- QA: Codex: 3 findings — 1 fixed, 1 in Later, 1 dropped. Fixed: the description of «Live project target search»
  does not name the code change watch: the watch keeps the language from the start. In Later: the hook in a worktree
  (S66, the owner accepted it at «go»). Dropped: «Give the file changes to the report» is the reader of the hook only
  (`readDiffParts` on the line 159, below `runEditHook`); the reader of `impact` is another node.

### S61a — Shared: the parse of the commands of an agent moves into `agent-tool-calls`

- Plan:
  - The meter (S61b–S61d) and the search hook (S63) need `findSearchCommands`. Code that two features use goes into a
    shared folder.
  - Move `src/watch-agent-searches/find-search-commands.ts` (`findSearchCommands`, `SearchCommand`, `isExpandedWord`,
    `summarizeSearch`, `summarizeRead`) without a change of its logic into a new shared folder
    `src/agent-tool-calls/find-search-commands.ts`. The name is a noun: the folder holds the tool calls of the agents.
    No `index.ts`, as the other shared folders (`code-map-contract`, `analysed-repo`).
  - The 5 files of `watch-agent-searches` (`find-searched-files.ts`, `agent-log-reader.ts`, `read-codex-searches.ts`,
    `track-agent-searches.ts`, `read-claude-code-searches.ts`) and the 3 tests (`tests/find-search-commands.test.ts`,
    `tests/find-searched-files.test.ts`, `tests/track-agent-searches.test.ts`) import the new path. Organize the
    changed imports with Biome. The assertions do not change.
  - `tests/architecture.test.ts`: the rule of `agent-tool-calls` (only `code-map-contract` and the modules of Node);
    `watch-agent-searches` may import `agent-tool-calls`.
  - `.antatlas/features.json`: the 4 entries with `file: src/watch-agent-searches/find-search-commands.ts` get the new
    path. Else the features lose their names and descriptions.
  - `CLAUDE.md`: the new shared folder, and the text of `watch-agent-searches` without this file. The stage commit
    `stage(S61a): …` has the trailer `Solo-Stage: S61a`.
- Done when:
  - The tests pass without a change of their assertions, and `scripts/gate.sh` passes.
  - The dev server on 4747 (`node --watch`) runs the new code: `curl -N -m 20
    http://127.0.0.1:4747/api/agent-searches/events` in the background, then the agent runs `rg findTarget src`. The
    stream gives an `agent-search` event with files of `src/`: the page draws the violet light from it.
  - After the update of the map, `node bin/antatlas-viz.ts check --repo .` gives the exit code 0 and «all of the N
    functions of the code are on the map».
- Review: Codex: 3 findings — 1 in the card (organize the imports: else the gate is red), 0 in Later, 2 dropped (the
  check of «Live changes» on the page: the stage does not change the page, and the event is what the page draws; the
  line «all of the N functions» is already in «Done when»).
- Result: `src/agent-tool-calls/find-search-commands.ts` (moved with `git mv`, no change of its logic), the 5 files of
  `watch-agent-searches` and the 3 tests import it (Biome organized the imports), the rule of `agent-tool-calls` and
  6 new cases in `tests/architecture.test.ts`, the 4 entries of `.antatlas/features.json`, `CLAUDE.md`. A real run:
  - the dev server on 4747 restarted with the new code; `curl -N` on `/api/agent-searches/events`, then
    `rg findTarget src`: the event `agent-search` `end` «rg findTarget» with `src/show-code-map/index.ts`,
    `src/build-code-map/index.ts` and `src/build-code-map/read-call-graph/find-target.ts`;
  - a scratch clone with the changes of the stage in a commit, `build` without `claude` in `PATH` (the namer failed,
    no model ran), then `check`: the exit code 0, «no feature needs a split», «all of the 736 functions of the code
    are on the map»; the 4 moved entries keep their names («Split shell commands into parts», «Extract search
    pattern and paths», «Summarize a search», «Summarize a file read»). The clone is deleted.
- QA: Codex: 0 findings — 0 fixed, 0 in Later, 0 dropped. The move is a rename of 100%, and no code or doc
  names the old path.

### S61b — The meter: the session logs of a repo as tasks

- Plan:
  - A new feature folder `src/measure-agent-work/` ◆ with `index.ts`. It measures the work of a coding agent in a
    repo. Its rule in `tests/architecture.test.ts`: it imports only `agent-tool-calls`, `zod` and the modules of Node.
    No other feature imports it in this stage.
  - `agent-session.ts`: the contract of a reader of a log.
    - `AgentSession`: `id`, `tasks`.
    - `AgentTask`: `prompt` (the text of the user), `startedAt` (milliseconds), `apiCalls`.
    - `ApiCall`: `messageId`, `model`, `at`, `folder` (the `cwd` of the record), `usage`, `toolCalls`.
    - `TokenUsage`: `input`, `cacheRead`, `cacheWrite5m`, `cacheWrite1h`, `output` (from `usage` and
      `usage.cache_creation`). S61c needs the two cache writes: they have different prices.
    - `ToolCall`: `id`, `tool`, `input`.
  - `read-claude-code-session.ts`: `readClaudeCodeSession(lines)` → `AgentSession`. A `zod` schema reads each line.
    The rules come from the real logs of this repo:
    - One API call for each `message.id` of an `assistant` record. The lines of one message have the same `usage`
      (0 differences in 7,647 lines). The `tool_use` parts of all of its lines go into its `toolCalls`.
    - A message with the model `<synthetic>` is not an API call.
    - A prompt is a `user` record with a text: a string, or a list of `text` parts only. A record with `isMeta` or
      `isCompactSummary` is not a prompt. A text that starts with `<task-notification>`, `<local-command-stdout>`,
      `<local-command-caveat>` or `[Request interrupted by user` is not a prompt. A slash command
      (`<command-name>/solo</command-name>`) is a prompt.
    - A prompt without an API call (for example `/clear`) gives no task. An API call before the first prompt is in no
      task.
    - A line that the reader cannot parse gives nothing.
  - `list-claude-code-session-files.ts`: `listClaudeCodeSessionFiles(logFolder, repoPath)` → the files
    `<logFolder>/<the repo path, each character that is not a letter or a digit becomes "-">/*.jsonl`. Only the files
    at the top of the folder: the logs of the subagents (`<session>/subagents/*.jsonl`) are not tasks of the user. The
    baseline of the vault plan counts the same: 70 sessions and 5,434 API calls, without the subagents.
  - `index.ts`: `readClaudeCodeSessions(logFolder, repoPath)` → `AgentSession[]`, in the order of the first task. A
    session without a task is not in the list (3 files of this repo before 2026-12-04 have records and no task). No
    command in this stage: the command `meter` of S61c gives the log folder (`findAgentLogFolders` of
    `watch-agent-searches`).
  - Tests: new builders in `tests/support/agent-log-lines.ts` (an `assistant` record with `usage` and a message id, a
    prompt, a slash command, a record with `isMeta`, a task notification, a compact summary).
    `tests/read-claude-code-session.test.ts`, `tests/list-claude-code-session-files.test.ts` (a temporary folder with
    a subagent log), and a test of `readClaudeCodeSessions` with a session without a task.
  - `CLAUDE.md`: the new feature.
- Done when:
  - The tests pass, and `scripts/gate.sh` passes.
  - A real run of `readClaudeCodeSessions` on `~/.claude/projects` and this repo, in a read-only `node` script: it
    keeps only the API calls with `at` before 2026-12-04T00:00Z, then counts the tasks and the sessions that still
    have a call: 71 sessions, 384 tasks, 5,452 API calls (a separate script of the talk gives these numbers).
- Review: Codex: 4 findings — 2 in the card (a session without a task is not in the list; the cutoff of the real
  run), 0 in Later, 2 dropped (the new test files: each stage commit adds them, and the QA line of `CLAUDE.md` is for
  the QA role; the feature file: no entry changes, and the new code is in `unreached` until S61c).
- Result: the new feature `src/measure-agent-work/` ◆: `agent-session.ts`, `read-claude-code-session.ts`,
  `list-claude-code-session-files.ts` and `index.ts` (`readClaudeCodeSessions`); its rule and 10 new cases in
  `tests/architecture.test.ts`; 8 new builders in `tests/support/agent-log-lines.ts`; 13 tests in
  `tests/read-claude-code-session.test.ts`, `tests/list-claude-code-session-files.test.ts` and
  `tests/measure-agent-work.test.ts`; `CLAUDE.md`. A real run: a read-only `node` script in a scratch folder read
  `~/.claude/projects` for this repo in 0.9 s (75 sessions with a task). With the API calls before
  2026-12-04T00:00Z: 71 sessions, 384 tasks, 5,452 API calls, the same numbers as the script of the talk.
- QA: Codex: 3 findings — 0 fixed, 3 in Later, 0 dropped. In Later: two repo paths that differ only in a character
  that is not a letter or a digit have one log folder; a log that Claude Code removes during the read stops
  `readClaudeCodeSessions`; the reader accepts negative and fractional token counts. Each one is a rare input, and no
  command reads the logs before S61c.

### S61c — The meter: the numbers of each task, and the command `meter`

- Plan:
  - `src/measure-agent-work/count-task-work.ts`: `countTaskWork(task, period)` → `TaskWork`. It counts only the API
    calls of the task with `at` in the period: at or after `since`, before `until`. `TaskWork` has the number of the
    API calls, of the search-only calls, of the edit calls and of the test-run calls, and the estimated cost of each
    group. It also has the search-only calls before the first edit (absent: the task has no edit in the period).
    - A search-only call: an API call with at least one tool call, and each tool call is a search or a read: `Read`,
      `Grep`, `Glob`; a `Bash` command where `findSearchCommands` of `agent-tool-calls` finds a search or a read (with
      the `folder` of the API call); or a `Bash` command that starts with `git diff`, `git log`, `git show`,
      `git status` or `git blame`, also after `cd <folder> &&`: a read of the history. The baseline counted `git` as a
      read: without it, a script of the talk gives 43.2% of the cost, not 45%.
    - An edit call: an API call with a tool call `Edit`, `MultiEdit`, `Write` or `NotebookEdit`.
    - A test-run call: a `Bash` command with `npm test`, `npx vitest`, `vitest run` or `scripts/gate.sh`.
    - The estimated cost: input × 1, cache read × 0.1, cache write for 5 min × 1.25, cache write for 1 h × 2.0,
      output × 5.0. The unit is the price of one input token, not dollars. Each model counts: 2 Haiku calls of 5,452
      change no share.
  - `src/measure-agent-work/format-work-report.ts`: `formatWorkReport(sessionWorks)` → plain text. Each item is one
    session with the `TaskWork` of each of its tasks: a list of tasks has no session. A session or a task counts only
    when it has an API call in the period. The text follows the baseline table of the vault plan (§1):
    - the sessions, the tasks and the API calls;
    - cache read, cache write and output as % of the cost;
    - the search-only calls as % of the cost and % of the calls;
    - the edit calls and the test-run calls as % of the cost;
    - the search-only calls before the first edit of a task: the median and p90, only for the tasks with an edit.
  - `index.ts` gives `countTaskWork` and `formatWorkReport`.
  - `bin/antatlas-viz.ts`: the command `meter --repo <path> [--since <date>] [--until <date>]`, in `COMMANDS` and in
    the usage text. It runs before the search of the entry file: it needs no map. The log folder is the `claude-code`
    folder of `findAgentLogFolders(process.env, homedir())`. A date is a value of `Date.parse`: `2026-12-04` is
    00:00 UTC. A wrong date, an unknown option or an option without its value is a usage error: exit code 2. The
    command prints the report and exits with the code 0.
  - Tests: `tests/count-task-work.test.ts` and `tests/format-work-report.test.ts` with the builders of S61b in
    `tests/support/agent-log-lines.ts`; one test of `meter` in `tests/antatlas-viz.test.ts` with a temporary
    `CLAUDE_CONFIG_DIR`.
  - `CLAUDE.md`: the command `meter` and the new files.
- Done when:
  - `node bin/antatlas-viz.ts meter --repo . --until 2026-12-04` on the logs of this repo gives the baseline of the
    vault plan (§1): the search-only calls are 45% of the cost (±1 pp) and 46% of the calls (±1 pp); the median of the
    search-only calls before the first edit is 4. A script of the talk gives 45.3%, 45.2%, the median 4 and p90 10.
  - `scripts/gate.sh` passes.
- Review: Codex: 8 findings — 1 in the card (the report gets the tasks by session), 7 in Later on «go», 0 dropped.
  The 7 for Later: (1) a `Bash` command with a search and a test run (`rg x && npm test`) → a test-run call, not a
  search-only call; (2) count `npm run lint`, `npm run build`, `tsc` and `biome` too, as the baseline line «Tests, lint,
  build: 19%»; (3) a period without an API call → one line «No API call in the period.», no `NaN`; (4) the shared
  parser of the CLI accepts each option for each command (`check --file x` too) → the options of each command;
  (5) the mean and the maximum context of an API call in the report; (6) a `Bash` call whose `command` is not a string
  is not a search; (7) the rule of p90 (the nearest rank), and p90 10 in «Done when».
- Result: `count-task-work.ts` (`countTaskWork`) and `format-work-report.ts` (`formatWorkReport`) in
  `src/measure-agent-work/`; the command `meter` in `bin/antatlas-viz.ts`; 7 tests in `tests/count-task-work.test.ts`
  and `tests/format-work-report.test.ts`, 2 tests of `meter` in `tests/antatlas-viz.test.ts`; `CLAUDE.md`. A real run
  of `node bin/antatlas-viz.ts meter --repo . --until 2026-12-04`: 71 sessions, 384 tasks, 5,452 API calls; the
  search-only calls are 45.3% of the cost and 45.2% of the calls; before the first edit, the median is 4 and p90 is 10
  (121 tasks with an edit). These are the numbers of the script of the talk. The code also does the Later items (6)
  and (7) of this review: a `Bash` call without a text command is not a search, and p90 is the nearest rank.
- QA: Codex: 6 findings — 0 fixed, 6 in Later, 0 dropped. 5 were in Later before this review: two repo paths with
  one log folder; a `Bash` command with a search and a test run; a log that Claude Code removes during the read;
  `NaN%` for a period without an API call; the options of other commands (`check --since x`). New in Later:
  `echo "npm test"` is a test-run call. Each one is a rare input or a small error of a share. The real run on this
  repo still gives the numbers of the talk. The Later items (6) and (7) of the review of the card went away: the
  build did them.

### S61d — The meter: the reports of the hook, and the searches after them

- Facts of the talk (2026-12-07, from the logs of this repo):
  - The logs after S60b (2026-12-04 18:35 UTC) have 0 reports of the hook. In them, the agents changed a file of
    `src/` or `bin/` 1 time with `Edit`, 6 times with `Write` (new files) and about 23 times with a `Bash` command
    (`python3 -`, `sed -i`, a heredoc). The matcher of the hook is `Edit|MultiEdit|Write`: it does not see a change
    through `Bash`. A manual run of `edit-hook` with an `Edit` payload on the current map gives the report in 0.5 s.
  - The meter of S61b reads only the `*.jsonl` files at the top of the project folder. In the `/solo` loop, the
    subagents make the edits: their logs are `<project folder>/<session id>/subagents/agent-*.jsonl`, and their
    records have the `sessionId` of the parent session.
  - In a log, a report of the hook is a record `{"type": "attachment", "attachment": {"type":
    "hook_additional_context", "hookName": "PostToolUse:Edit", "toolUseID": "<id of the tool call>", "content":
    ["The impact of the edit of <file> <lines> (the map at <sha>):\n…"]}}`. It comes after the `tool_result` of the
    edit. The log of the test session of S60b does not exist now.
- Plan:
  - `CLAUDE.md` → Conventions: «Change a file of `src/`, `bin/` or `tests/` only with `Edit`, `MultiEdit` or
    `Write`, not with a shell command: the hook of S60b sees only these tools.» Without it, the meter has no report to
    count.
  - `list-claude-code-session-files.ts`: also the logs of the subagents, `<session id>/subagents/agent-*.jsonl`,
    after the log of their session. Each log of a subagent is one more session: its first prompt is the prompt of the
    agent. `AgentSession` gets `isSubagent?: true`. The report counts the sessions as «sessions: N (subagents: M)».
  - `read-claude-code-session.ts`: an `attachment` record of the type `hook_additional_context`, with a `hookName`
    that starts with `PostToolUse:` and a text that starts with `The impact of the edit of `, is a report of the hook.
    It belongs to the API call with the tool call `toolUseID`. `ApiCall` gets `hookReports?: string[]`.
  - `src/measure-agent-work/read-impact-report.ts`: `readImpactReport(text)` → the names of the reported functions,
    the names of their callers, and `hasTests` (a block `tests N:`). It reads the format of S57b: a function line at
    the start of a line, `<name> — <file>:<line> · <feature>`; a caller line after `called by N:`, with 4 spaces. A
    name to search is the last part after a `.` (`Store.save` → `save`); `top-level code` is not a name. The test uses
    the real output of `edit-hook` on this repo.
  - `count-task-work.ts`: `TaskWork` gets `hookReports` (the number) and two counts of misses. A miss is a tool call
    of a later API call of the same task, in the period: the tool calls of the API call with the reported edit do not
    count, because the agent sent them before the report.
    - A search miss: a tool call `Grep`, or a search of `findSearchCommands` (not a read), whose pattern has a
      reported name as a word.
    - A test miss: a `Bash` command `npm test`, `npx vitest run` or `vitest run` without a path, after a report with
      `hasTests`. The gate (`scripts/gate.sh`) is not a miss: the pre-commit hook runs it at each commit.
  - `format-work-report.ts`: the lines «Hook reports: N (tasks with a report: M)», «Searches for a reported name: N»
    and «Full test runs after a report with tests: N».
  - `bin/antatlas-viz.ts`: `meter --compare <date>` gives two reports, «Before <date>» and «From <date>», each in the
    limits of `--since` and `--until`. `--since` keeps its meaning of S61c: the start of the period. (The plan of
    2026-12-04 gave the comparison to `--since`; S61c gave `--since` another meaning.)
  - Tests: `tests/read-impact-report.test.ts`; new cases in `tests/count-task-work.test.ts`,
    `tests/format-work-report.test.ts`, the test of `listClaudeCodeSessionFiles` and `tests/read-claude-code-session.test.ts`;
    one case of `--compare` in `tests/antatlas-viz.test.ts`. The builders of `tests/support/agent-log-lines.ts` get a
    record of the hook and a log of a subagent.
  - `CLAUDE.md`: the new files, and the command `meter` with `--compare`.
- Done when:
  - The build changes an existing function of the map with `Edit` (for example `countTaskWork`), after the stored map
    has the commit of S61c. Then `node bin/antatlas-viz.ts meter --repo . --compare 2026-12-04T18:35:00Z` shows the
    two reports, with the subagents in the counts of the sessions, and the block «From …» shows at least 1 hook report.
  - `scripts/gate.sh` passes.
- Review: Codex: 8 findings — 4 in the card (the option `--compare`, only the later API calls are misses, «Done when»
  with an `Edit` of a function of the map, the test text from `edit-hook`), 3 in Later, 1 dropped (the new field
  changes the expected object of `tests/read-claude-code-session.test.ts`: the field is optional, and the build updates
  the tests of the module).
- Result: `src/measure-agent-work/read-impact-report.ts` (`readImpactReport`); the logs of the subagents in
  `list-claude-code-session-files.ts` (`{ path, isSubagent }`); the reports of the hook in
  `read-claude-code-session.ts` (`ApiCall.hookReports`); `hookReports`, `reportedNameSearches` and
  `fullTestRunsAfterReport` in `count-task-work.ts`; 3 new lines and «(subagents: M)» in `format-work-report.ts`;
  `meter --compare` in `bin/antatlas-viz.ts`; the convention of the edits and the new files in `CLAUDE.md`. Tests: the
  new `tests/read-impact-report.test.ts` with 4 real reports of the hook and of `impact` (`EDIT_HOOK_REPORTS` of
  `tests/support/agent-log-lines.ts`), 4 new cases in `tests/count-task-work.test.ts`, 1 in
  `tests/read-claude-code-session.test.ts`, 1 of `--compare` in `tests/antatlas-viz.test.ts`. The real record of the
  hook in the log of the build agent has the format of the card. The build changed `countTaskWork` with `Edit` on the
  map at 292dc9b; then `meter --repo . --compare 2026-12-04T18:35:00Z` gave «Before»: 103 sessions (subagents: 30),
  439 tasks, 0 hook reports; «From»: 14 sessions (subagents: 9), 24 tasks, 459 API calls, 12 hook reports in 1 task,
  0 searches for a reported name, 0 full test runs after a report.
- QA: Codex: 6 findings — 0 fixed, 6 in Later, 0 dropped. 4 were in Later before this review: `npm test` in quoted
  text or a here-document (a new case on the line of `echo "npm test"`); `--project=unit`; `NaN%` in a period
  without an API call (a new case: `--compare`); `hasTests` after a cut. New in Later: `vitest run --reporter dot`
  (on the line of a filter: the same fix), the word boundary `\bsave\b`, and the `EPIPE` of `meter … | head -3` from
  the build. Each one is a rare input or a small error of a count; the real run of the stage still gives the numbers
  of its result.

### S62a — The card of a feature: its contents (the new feature `make-feature-card`)

- Plan:
  - A new feature folder `src/make-feature-card/` ◆: it collects what a coding agent must know about one feature
    before a task. The name is a verb: what the feature does.
  - `src/make-feature-card/collect-feature-card.ts`: `collectFeatureCard(map, featureId)` → `FeatureCard`, or
    `undefined` for an unknown feature id. It uses only the shared queries of `code-map-contract` (no new query there):
    - `path`: the names of the features from the top feature down to this feature (through `parent`); `name`,
      `description`, `isStale`.
    - `ownFunctions`: the functions with code of the feature itself, without the branches of the features below it
      (`findOwnFeatureNodes` + `isFunctionWithCode`), one for each key of `toFunctionKey`, in the order of the tree:
      the name, the file, `line`, `endLine`.
    - `subFeatures`: the names of the features just below it (their `parent` is this feature).
    - `callers`: the calls of the own functions (`findFunctionCallers`) whose caller is in another feature
      (`findCallFeature`), not in this feature and not in a feature below it: the called function, the caller (its
      name, file and line; the top-level code of a file is the file) and the name of the feature of the caller. Each
      pair of a caller and a called function one time.
    - `sharedCode`: the functions with code of `sharedNodes` of `findFeatureBranch` (code that the feature runs, which
      another branch expands), with the nodes of the features below it as `excludedNodes`: the shared code of a
      sub-feature is not in the card. One for each key: the name, the file, the line.
    - `tests`: the test files that call the own functions (`findFunctionTests`): the file and the type.
    - `change`, `changedFunctions`: the changes that a person did not review.
  - `src/make-feature-card/index.ts`: the only entrance (`collectFeatureCard`, the type `FeatureCard`).
  - `tests/architecture.test.ts`: the rule of `make-feature-card`: it imports only `code-map-contract`, and no package.
  - `tests/collect-feature-card.test.ts`, with a feature tree of `tests/support/feature-tree.ts`: a feature with
    callers from another feature, a feature with sub-features (their functions are not its own functions), a feature
    without tests, an unknown feature id.
  - `CLAUDE.md` → Structure: the new folder.
- Done when:
  - The tests pass: a feature with callers from another feature, a feature with sub-features, a feature without tests.
  - On the stored map of this repo, a one-time `node -e` script prints the counts of the card of the feature «Build and
    keep a new map»: its own functions, the callers from other features and the test files, each more than 0.
  - `scripts/gate.sh` passes.
- Review: Codex: 4 findings — 1 in the card (`sharedCode` without the shared code of the sub-features: `excludedNodes`
  of `findFeatureBranch`), 2 in Later, 1 dropped (`endLine` must be optional: `TreeNode.endLine` is optional, and the
  type of the card keeps it).
- Result: `src/make-feature-card/` with `collect-feature-card.ts` (`collectFeatureCard`, the types `FeatureCard`,
  `OwnFunction`, `OutsideCaller`, `CardFunction`) and `index.ts`; the rule of the folder in
  `tests/architecture.test.ts`; `CLAUDE.md` → Structure. `path` ends with the name of the feature itself. One call of
  `findFeatureBranch` with the nodes of the features below it gives the own nodes (the rule of `findOwnFeatureNodes`)
  and `sharedCode`. `ownFunctions` and `sharedCode` go through the index of the nodes: the order of the tree. Thus the
  first item of S62a in Later (the order of a part) is done. The test tree has test files, shared code and a mark
  that a person did not review: the second item of S62a in Later is done too. Tests: 6 cases in the new
  `tests/collect-feature-card.test.ts` (the full card of a feature with callers from 3 other features, also the
  top-level code of a file; a sub-feature; a feature without tests; a call from code in no feature; an unknown id).
  The real run on the stored map at 60b234c: the card of «Build and keep a new map» (`n492`, path «Map build command
  > Build and keep a new map») has 4 own functions, 2 callers from other features, 3 test files, 10 sub-features and
  53 functions of shared code, in 0.2 s.
- QA: Codex: 5 findings — 0 fixed, 5 in Later, 0 dropped. Each finding is on the files of the commit 60b234c (the
  wait guard and the time limit of the gate), before the stage, not on the code of S62a. Each one is on a gate file:
  the owner changes the gate. The QA runs showed each one: a child process that keeps the output pipe stops the timer
  of the gate; `SOLO_GATE_LIMIT=0` has no limit; the wait guard lets `cat <<EOF; sleep 40` and `sleep "31"` pass, and
  denies `echo sleep 60`. The build did the 2 items `(review of S62a)` of Later: they are not in Later now.

### S62b — The card of a feature: the short text

- Plan:
  - Shared text rules move into `code-map-contract`: two features use them, and `make-feature-card` imports only
    `code-map-contract` (the rule of S62a).
    - `toOneLineValue` and `listFirstItems` move from `report-function-impact/format-function-impact.ts` into
      `src/code-map-contract/to-one-line-value.ts`. `toOneLineValue(value, maxLength = 100)`: the card gives 600 to the
      description (the longest description of the stored map has 418 characters). `listFirstItems(items, formatItem,
      maxItems = 5)`: the card gives 20 or 5. `report-function-impact` imports them from there; its output does not
      change.
    - The type `DiffPartsReader` moves from `report-edit-impact.ts` next to `DiffPartRange` in
      `src/code-map-contract/shift-function-ranges.ts`; `report-function-impact/index.ts` exports it as before.
  - `src/make-feature-card/find-current-lines.ts`: `findCurrentLines(map, card, readDiffParts)` → the current lines of
    each function of the card, by its key (`toFunctionKey`): the own functions, the callers (not the top-level code of
    a file) and the shared code. It finds the node of each key with `listFunctionsByFile`, reads git one time for each
    file, and gives the nodes to `shiftFunctionRanges` of S58a. A function whose first line an edit removed
    (`shiftFunctionRanges` gives no current range) → «the first line changed in the working tree»: the body can still
    be in the file. `readDiffParts` gives `undefined` for one file or more, or the commit of the map is not a full
    commit id → the lines of the map for the whole card, and the card tells it.
  - `src/make-feature-card/format-feature-card.ts`: `formatFeatureCard(card, currentLines)` → plain text, at most
    8,192 bytes in UTF-8. The lines, in this order:
    - `AntAtlas card of the feature «<name>»`: the mark that the meter finds (S62e);
    - `Path: A › B › <name>`; `Description: …` (or `(no description)`; `(older than the code)` with `isStale`);
    - `Lines: in the working tree`, or `Lines: at the commit <commit> of the map (git cannot read the diff)`;
    - `Own functions N:`: `name file:line-endLine`;
    - `Sub-features N:`: the names;
    - `Called by other features N:`: `caller file:line → function (feature «…»)`; the top-level code of a file →
      `top-level code of file`;
    - `Shared code N:`: `name file:line`;
    - `Tests N:`: `file (type)`;
    - `Not reviewed: <change>, N changed functions:`: `name file`; no line without a mark.
    Each text of the map goes through `toOneLineValue`. An empty list keeps its head with `0`.
  - The limit of 8 KB, in steps: (1) the full text; (2) still too long → the lists after the own functions by name
    only, each list at most 20 items, then «and N more»; (3) still too long → each list at most 5 items; (4) a last cut
    of the lines, as `cutToByteLimit` of S57b, with «and N more lines (the limit of 8192 bytes)».
  - `src/make-feature-card/index.ts`: `makeFeatureCard(map, featureId, readDiffParts)` → the text, or `undefined` for
    an unknown feature id.
  - Tests: `tests/format-feature-card.test.ts` and `tests/make-feature-card.test.ts`: a short card (the exact text), a
    card that the limit cuts (a feature with 400 functions: at most 8,192 bytes, the own functions first, «and N
    more»), a function that an uncommitted edit moved (a fake reader with a part above it), a function whose first
    line an edit removed while its body stays, a reader that gives `undefined` for one file of two, a name with a line
    break and U+202E.
  - `CLAUDE.md` → Structure: the new files and the moved helpers.
- Done when:
  - The tests pass.
  - A one-time `node -e` script prints `makeFeatureCard` of the feature «Build and keep a new map» of the stored map of
    this repo, with `(commit, file) => readWorkingTreeDiff(repoPath, commit, file)`: at most 8 KB, the first line is
    the mark, the line `Lines: in the working tree`, and its own functions, their callers from other features and its
    test files.
  - `scripts/gate.sh` passes.
- Review: Codex: 7 findings — 4 in the card, 3 in Later, 0 dropped.
- Result: `src/code-map-contract/to-one-line-value.ts` (`toOneLineValue` with `maxLength`, `listFirstItems` with
  `maxItems`) and `DiffPartsReader` in `shift-function-ranges.ts`; the output of `report-function-impact` did not
  change. `src/make-feature-card/find-current-lines.ts` (`findCurrentLines` → `CurrentLines`: `working-tree`,
  `map-commit`, `map-unknown-commit`), `format-feature-card.ts` (`formatFeatureCard`: the lines of the card and the 4
  steps of the limit; the own functions get at most 5 items only in step 3) and `makeFeatureCard` in `index.ts`. The
  line `Lines:` shows the first 7 characters of the commit, as the report of an edit. A commit that is not a full
  commit id is not shown: `Lines: of the map (its commit is not a full commit id)`. One changed function is «1 changed
  function». The regular expression of `toOneLineValue` finds U+2028 and U+2029 with `\p{Zl}\p{Zp}` now: the same two
  characters, without an escape that an editor tool changes into the character itself. The entry
  «Make safe one-line texts» of `.antatlas/features.json` points to the new file. Tests: 6 cases in
  `tests/make-feature-card.test.ts` (the exact text with the lines that an edit moved, one read of git for each file,
  a removed first line, a reader without the diff of one file, a commit that is not a commit id, an unknown id) and
  6 in `tests/format-feature-card.test.ts` (a line break and U+202E, a description of 700 characters, no mark, step 2,
  400 functions, the last cut). The real run on the stored map at 25523ce: the card of «Build and keep a new map» has
  4,644 bytes, the mark, `Lines: in the working tree`, 4 own functions, 2 callers from other features and 3 test
  files; 13 reads of git, 0.5 s with the start of Node. In a temporary worktree, 2 new lines at the top of
  `update-map.ts` moved `updateMap` from 58-84 to 60-86.
- QA: Codex: 7 findings — 0 fixed, 6 in Later, 1 dropped. 4 were in Later before this review, in the 3 lines
  `(review of S62b)`: a function without `endLine` (a map from before S52), a long path, a head without its first item
  after the last cut, and a mark without `changedFunctions` (the rule by file). New in Later: a file path of more than
  100 characters (no path of this repo has more than 90), and the copy of `cutToByteLimit`. Dropped: the type of a
  test in the lists by name only: the type is not a place, and the name of a test is its file. No finding is on the
  main path of the stage: the code did not change.

### S62c — The command `card`: the card of a feature in the terminal

- Plan:
  - `src/make-feature-card/find-features-by-name.ts`: `findFeaturesByName(map, nameOrId)` → the feature whose `id` is
    the value; when no id matches, each feature whose `name` is the value exactly. `index.ts` exports it.
  - `bin/antatlas-viz.ts`: the command `card --repo <path> --feature <name or id>` (`card` in `COMMANDS`, a new option
    `--feature`). It runs before the search of the entry file, as `impact`: the real path of the repo, `readMapFile`,
    `findFeaturesByName`, then `makeFeatureCard` (S62b) with
    `(commit, file) => readWorkingTreeDiff(realRepoPath, commit, file)`.
    - One feature → the card on stdout with `process.stdout.write`, then `exitAfterOutput`. A line end follows only
      when the card has fewer than 8,192 bytes: stdout has at most 8,192 bytes. The exit code 0.
    - Two features or more with the name → on stderr, the path (`A › B › name`) and the id of each one; the exit
      code 1. The user then gives the id.
    - No feature → on stderr «No feature «X» on the stored map»; the exit code 1.
    - Each name, path, id and value of `--feature` in a message goes through `toOneLineValue`
      (`src/code-map-contract/to-one-line-value.ts`, S62b): a line break or a control of the text direction does not
      change the output.
    - No stored map → the exit code 2. A map that `readMapFile` cannot read (bad JSON, a failed schema) → the error
      on stderr, the exit code 2, with a `try`/`catch` as `impact` has. No `--feature` → the usage, the exit code 2.
    - The usage text gets the command.
  - Tests:
    - `tests/find-features-by-name.test.ts`: an id, a name, two features with one name, an unknown value.
    - `tests/antatlas-viz.test.ts`: `card` on a fixture repo with a stored map → the exit code 0 and the mark on the
      first line; an unknown feature → 1; no stored map → 2; a stored map with bad JSON → 2; no `--feature` → 2.
    - `tests/antatlas-viz.test.ts`: two features with one name below different parents (two entries of the feature
      file) → the exit code 1, and stderr has the two paths and the two ids; `card --feature <one of the ids>` → the
      card of that feature.
    - `tests/antatlas-viz.test.ts`: lines added above a known function in the working tree → the card shows the new
      line of the function: the CLI gives the diff of the working tree to the card.
  - `CLAUDE.md`: the command in «Commands», and the command and the new file in «Structure».
- Done when:
  - On this repo, `node bin/antatlas-viz.ts card --repo . --feature "Build and keep a new map"` prints the card: at
    most 8 KB, the line `Lines: in the working tree`, its own functions, their callers from other features and its
    test files. `time` shows at most 1 s.
  - `--feature n99999` gives the message and the exit code 1.
  - `scripts/gate.sh` passes.
- Review: Codex: 6 findings — 6 in the card (the owner took all of them), 0 in Later, 0 dropped.
- Result: `src/make-feature-card/find-features-by-name.ts` (`findFeaturesByName` → `FoundFeature[]`: `id` and `path`)
  and its export in `index.ts`; `findFeaturePath` of `collect-feature-card.ts` is exported: the list of the features
  with one name and the card show the same path. `bin/antatlas-viz.ts`: the command `card`, the option `--feature`
  and the usage text. An empty `--feature ""` is a usage error too. Two features with one name → stderr:
  `antatlas-viz: 2 features have the name «Read». Give the id of one with --feature:`, then one line
  `  A › Read — id <id>` for each one. No feature → `antatlas-viz: No feature «X» on the stored map.` Tests: 4 cases
  in the new `tests/find-features-by-name.test.ts` (an id that wins over a name, an exact name, two features with one
  name, an unknown value) and 3 in `tests/antatlas-viz.test.ts` (the card with the lines of the working tree, also 2
  new lines above `loadConfig`: 5-7 → 7-9; two features «Read» from 4 entries of the feature file, then the card of
  one id; no stored map, no `--feature`, an unknown feature, a value with a line break and U+202E, bad JSON and a
  failed schema). The real run on the stored map at a709c3e: `card --repo . --feature "Build and keep a new map"` gave
  the exit code 0, 4,645 bytes, the mark, `Lines: in the working tree`, 4 own functions, 2 callers from other features
  and 3 test files, in 0.48 s; `--feature n99999` gave the message and the exit code 1.
- QA: Codex: 3 findings — 1 fixed, 2 in Later, 0 dropped. Fixed: the error of a map that `readMapFile` cannot read
  showed a value of the map (the schema error) or a part of the bad JSON with its control characters: an escape
  sequence of the terminal (for example OSC 52) went to stderr. `card` now gives each line of the error to
  `replaceControlCharacters` (`toOneLineValue` without a cut); a test checks a `ref` and a bad JSON with ESC, BEL and
  U+202E. In Later: `EPIPE` when the reader closes the pipe before the write, the other commands with the same error
  print, and the value of `--repo` in the usage error.

### S62d — The page: the button «Copy for the agent» in the panel of a feature

- Plan:
  - `src/make-feature-card/make-shown-feature-card.ts`: `makeShownFeatureCard({ map, commit, entries, featureId,
    readDiffParts })` → `{ text }` or `{ problem, isMapChanged }`. The page shows the map of `commit` and `entries`,
    and the ids of the nodes come from them: no map, another commit or other entry files (`isSameFileList`,
    `listMapEntries`) → `isMapChanged: true`; an unknown feature → `isMapChanged: false`. Else `makeFeatureCard`. A
    pure function: the caller gives the stored map. `index.ts` exports it.
  - `bin/antatlas-viz.ts`: the server gets `readFeatureCard: (request) => makeShownFeatureCard({ map:
    readMapFile(repoPath), ...request, readDiffParts: (commit, file) => readWorkingTreeDiff(repoPath, commit, file)
    })` (`repoPath` of the server start). The server does not import `make-feature-card`.
  - `src/show-code-map/http-server/create-routes.ts`: `GET /api/features/card?featureId=…&commit=…&entries=…`, with
    the schema of the query of `GET /api/features/changes` (`CommitIdSchema`). The answer is the text of
    `makeFeatureCard`, `text/plain; charset=utf-8`. A bad query → 400; another map → 409; an unknown feature → 404.
    - `RouteDependencies` and `ServerOptions` of `show-code-map/index.ts` get `readFeatureCard`; `startServer` gives
      `options.readFeatureCard` to `createRoutes`, and `tests/start-server.test.ts` and `tests/http-server.test.ts`
      give a fake one.
    - The route gives the card without a line end at the end; `card` of S62c adds one line end when the card has
      fewer than 8,192 bytes. The pasted text has no extra empty line.
  - `src/show-code-map/web-page/map-view/request-feature-card.ts`: `requestFeatureCard(shownMap & { featureId })` →
    the text; it throws with the message of the server, as `requestFeatureChanges`.
  - `FeaturePanel.tsx`: the button «Copy for the agent», in the panel of each theme («Feature tree» and «Classic»; not
    in the condition of «Show the code», which only «Feature tree» has).
    - `App.tsx` gives `onCopyCard` to the panel, as it gives the review: with the shown map (`state.commit`,
      `state.entries`) and the id of the selected feature. A map without a commit (no stored map: the server built
      it in memory) → no `onCopyCard`, and the panel has no button.
    - A click copies the card: `navigator.clipboard.write([new ClipboardItem({ 'text/plain': <the promise of the
      text as a Blob> })])` in the click handler: Safari keeps the user gesture during the request. Without
      `ClipboardItem`, `writeText` after the request.
    - During the request: «Copying…», the button is disabled. Then «Copied» for 2 s. A failure: «Cannot copy: <the
      message>» in a line with `role="status"`, for 4 s.
    - The user pastes the card into the prompt of the agent, with the task.
  - Tests:
    - `tests/make-shown-feature-card.test.ts`: another commit, other entry files, no map → `isMapChanged`; an
      unknown feature → the problem; else the text of `makeFeatureCard`.
    - `tests/http-server.test.ts`: the route → 200 with `text/plain` and the text; a commit that is not a commit id
      → 400; `isMapChanged` → 409; an unknown feature → 404.
    - `tests/request-feature-card.test.ts`: the query, the text, the message of the server on an error.
  - `CLAUDE.md`: the route, the new files, and the button in «Structure».
- Done when:
  - On a server of this repo (port 4848, after `npm run build`), the text of `GET /api/features/card` for «Build and
    keep a new map» plus one line end is the same, byte for byte, as the output of `card --feature <its id>` (S62c).
  - In Chrome, a click on «Copy for the agent» shows «Copied», and `navigator.clipboard.readText()` in the page gives
    the same text.
  - The button is in the panel in «Feature tree» and in «Classic». At 375 px it is in the panel, without a
    horizontal scroll.
  - `scripts/gate.sh` passes.
- Review: Codex: 8 findings — 5 in the card, 2 in Later, 1 dropped (the last review of a card: solo 0.16.0).
- Result: `src/make-feature-card/make-shown-feature-card.ts` (`makeShownFeatureCard`; it uses the parts of
  `makeFeatureCard`: `index.ts` exports it, and a test compares the two texts). `GET /api/features/card` in
  `create-routes.ts`: the routes of the card and of the changes read the query with one function
  (`readShownFeatureQuery`); the answer has `content-type: text/plain; charset=utf-8`. `readFeatureCard` in
  `RouteDependencies`, `ServerOptions` and `bin/antatlas-viz.ts`. The page: `request-feature-card.ts`,
  `copy-feature-card.ts` (`copyFeatureCard`, `readPageClipboard`: the clipboard has its own small types, because the
  tests run in Node, which has no `ClipboardItem`), and the button in `FeaturePanel.tsx` with «Show the code» in the
  new row `.feature-panel__actions` (it wraps on a narrow screen). Tests: 3 cases in
  `tests/make-shown-feature-card.test.ts`, 4 in `tests/http-server.test.ts` (also the Host guard), 3 in
  `tests/request-feature-card.test.ts`, 8 in `tests/copy-feature-card.test.ts` (with and without `ClipboardItem`, a
  failed request, a clipboard that refuses the write, no clipboard). The real run on the stored map at 1d4eae0, on
  port 4848 after `npm run build`: the route gave 200, 4,644 bytes for «Build and keep a new map» (`n561`); the route
  text plus one line end is the same, byte for byte, as `card --feature n561` (4,645 bytes, `cmp`); another commit and
  other entry files → 409, `n99999` → 404, `HEAD` → 400. In Chrome (Playwright), a click showed «Copying…», then
  «Copied» for 1.9 s; `navigator.clipboard.readText()` gave the text of the route (the same SHA-256) in «Feature
  tree» and in «Classic». At 375 px, the button is in the panel in the two themes, and the page has no horizontal
  scroll (`scrollWidth` 375). A 409 of the route showed «Cannot copy: The stored map changed after the page loaded
  it. Reload the page.» with `role="status"` for 4.4 s.
- QA: Codex: 6 findings — 0 fixed, 6 in Later, 0 dropped. 3 were in Later before this review: an id that a new
  build at the same commit gives to another feature (the code is the same, so only a new engine can do it), the state
  of the copy on another feature, and the problem line below the visible part of the panel at 375 px. New in Later: a
  copy that writes the clipboard after a close of the panel, a query of more than 16 KB with some hundreds of entry
  files (Node answers 431: a test with a URL of 17,000 characters), and the repeated steps of `makeFeatureCard`. No
  finding is on the main path of the stage: the code did not change.

### S62e — The meter: the tasks that start with a card

- Plan:
  - `src/measure-agent-work/has-feature-card.ts` (`hasFeatureCard(prompt)`): true when a line of the prompt is the
    first line of a card (`AntAtlas card of the feature «…»`, S62b) and the next line starts with `Path: `. A text
    that only names the mark (a talk about the format of the card) does not count. The card can be anywhere in the
    prompt: the owner can write a task above or below it.
  - The meter keeps its own copy of the mark: it imports only `agent-tool-calls`, `zod` and the modules of Node, and
    the import rules do not change. A test gives the output of `formatFeatureCard` to `hasFeatureCard`: a change of
    the first line of the card then makes the test fail.
  - `count-task-work.ts`: `TaskWork` gets `hasCard` from `task.prompt`. Only the task whose prompt holds the card
    counts as a task with a card; the next prompts of the same session do not.
  - `format-work-report.ts`: a new block at the end of the report, the two groups side by side:
    `Tasks with a card / without a card: N / M`, then the median and p90 of the search-only calls before the first
    edit (only the tasks with an edit), the median of the API calls of a task, and the median of the estimated cost of
    a task. Without a task with a card, the block has one line: `Tasks with a card: 0`. With `--compare`, each of the
    two reports has the block.
  - Tests: `tests/has-feature-card.test.ts` (a card from `formatFeatureCard`; a card inside the text of a task; only
    the mark without the line `Path:`; a text that names the mark in quotes), and new cases in
    `tests/count-task-work.test.ts` and `tests/format-work-report.test.ts` with the builders of
    `tests/support/agent-log-lines.ts`.
  - The real run: `node bin/antatlas-viz.ts meter --repo . --since 2026-12-07` shows the block. The logs of this repo
    have no prompt with a card now: the build shows `Tasks with a card: 0` on the real logs, and the two groups on a
    log folder of the tests.
  - `CLAUDE.md`: the line of the command `meter` and the folder `measure-agent-work/` tell the new block.
- Done when:
  - `meter` on a log folder with tasks with a card and without a card shows the two groups side by side; on the real
    logs of this repo it shows `Tasks with a card: 0`.
  - `scripts/gate.sh` passes.
  - After this stage: the owner does at least 5 tasks with a card on this repo, then `meter` gives the numbers, and the
    owner decides with them if the engine must find the feature from the text of the task (`## Later`).
- Result: `src/measure-agent-work/has-feature-card.ts` (`hasFeatureCard`: a full line of the mark, and the next line
  starts with `Path: `; `\r\n` too), `TaskWork.hasCard` in `count-task-work.ts`, and the last block of
  `format-work-report.ts` (`formatCardComparison`: `<with a card> / <without a card>`; a group without a value shows
  `-`; the old list of the searches before the edit and the new block use one function, `listSearchesBeforeEdit`).
  Tests: 4 cases in `tests/has-feature-card.test.ts` (the first one on the output of `formatFeatureCard`), 1 in
  `tests/count-task-work.test.ts` (3 prompts of one session: only the first has the card), 3 in
  `tests/format-work-report.test.ts`. The real run: `meter --repo . --since 2026-12-07` ends with `Tasks with a card:
  0`. On a log folder of a temporary repo (`CLAUDE_CONFIG_DIR`, 4 tasks, 2 with a card): `Tasks with a card / without
  a card: 2 / 2`, `Search-only calls before the first edit: median 1.5 / 7.5 · p90 2 / 9 (tasks with an edit: 2 / 2)`,
  `API calls of a task: median 2.5 / 8.5`, `The estimated cost of a task: median 250 / 850`; with `--compare`, each
  of the two reports has the block.
- QA: Codex: 1 finding — 0 fixed, 1 in Later, 0 dropped. The median of the cost of a task uses the rounded costs:
  the cost is in input tokens, thus the difference is less than one token, and the report stays correct.

### S63a — The report after a search for the name of a function: the code and the command `search-hook`

- Plan:
  - `src/report-function-impact/find-searched-functions.ts` (`findSearchedFunctions(map, names)` → the keys of
    `toFunctionKey`): the functions of the map whose name is a searched name, or whose last part after `.` is a
    searched name (`Class.method`). The same nodes as `findEditedFunctions`: `function` and `method` without a mark
    and with `endLine`, in the tree and in `unreached`.
  - `src/report-function-impact/report-search-impact.ts` (`reportSearchImpact({ map, names })` →
    `{ text, searchedFunctionCount }`): the first line `The functions of the map with the searched name <names> (the
    map at <7 characters>):`, then `findFunctionImpact` → `formatFunctionImpact`: the same blocks and the same limit
    of 2,048 bytes as the report of an edit. The lines are the lines of the map: no read of git.
  - `src/report-function-impact/claude-code-search-hook.ts` (the adapter, `zod`): `readClaudeCodeSearch(payload)` →
    `{ names }` or `undefined`. `Bash`: `findSearchCommands(tool_input.command, cwd)` of `agent-tool-calls`; `Grep`:
    `tool_input.pattern`. A name is the pattern of a search (not a read) that is a plain identifier
    (`^[A-Za-z_$][\w$]*$`), and the folder of the search is in the repo. A read, `git log`, `git diff`, a text, a
    regular expression, a failed call (a text as `tool_response`) and another tool → `undefined`. The adapter
    imports `agent-tool-calls` and `zod`: a new rule in `tests/architecture.test.ts`, as for
    `claude-code-edit-hook.ts`.
  - The real inputs, as in S60a: one run of `claude -p --model haiku` in a temporary folder, with a temporary
    `PostToolUse` hook that writes its stdin into a file: one `Bash` `grep -rn`, one `Grep` and one `Bash`
    `git log`. Without the home path, they become the search inputs of `tests/support/claude-code-hook-payloads.ts`.
    The expected cost is about $0.01.
  - The command `search-hook --repo <path>` of `bin/antatlas-viz.ts`: the frame of `edit-hook` (stdin in chunks, at
    most 10 MB). It reads the input first, and reads the map (`readMapFile`) only when the input has a searched
    name: each `Bash` call of the agent runs the hook. It prints `writeClaudeCodeHookOutput(text)` only when
    `searchedFunctionCount > 0`. Each refusal and each error give no output and the exit code 0.
  - Tests: `tests/find-searched-functions.test.ts`, `tests/report-search-impact.test.ts`,
    `tests/claude-code-search-hook.test.ts`, and cases of `search-hook` in `tests/antatlas-viz.test.ts` (a `grep -rn`
    of a function of a fixture → the JSON; `git log` → no output).
  - `CLAUDE.md`: the command `search-hook` and the new files of `report-function-impact/`.
- Done when:
  - The real input of `grep -rn findChangedFunctions src`, given to `node bin/antatlas-viz.ts search-hook
    --repo .`, prints the JSON of the hook with the report; the real input of `git log` prints nothing.
  - `scripts/gate.sh` passes.
- Result: `src/report-function-impact/find-searched-functions.ts`, `report-search-impact.ts` (also `{ problem }` for a
  commit of the map that is not a full commit id, as the report of an edit) and `claude-code-search-hook.ts`
  (`readClaudeCodeSearch(payload, isInRepo)`: the entry point gives the check of the real path; the folder and each
  path of the search must be in the repo; a path that the shell expands is refused). `search-hook` of
  `bin/antatlas-viz.ts` shares the frame of `edit-hook` (`HOOK_COMMANDS`). The record: one run of `claude -p --model
  haiku` (Claude Code 2.1.332, $0.007) gave the 3 inputs of `tests/support/claude-code-hook-payloads.ts`. Tests: 3 in
  `tests/find-searched-functions.test.ts`, 5 in `tests/report-search-impact.test.ts`, 19 in
  `tests/claude-code-search-hook.test.ts`, 2 in `tests/antatlas-viz.test.ts`, the new rule in
  `tests/architecture.test.ts`. The real run on this repo: the recorded `Bash` input of `grep -rn findChangedFunctions
  src` and the recorded `Grep` input, with `cwd` of this repo, print the JSON with `findChangedFunctions —
  src/update-code-map/find-changed-functions.ts:35`, its caller `readChangedCodeSince` and its test; the input of
  `git log` prints nothing; the exit code is 0 each time.
- QA: Codex: 6 findings — 0 fixed, 5 in Later, 1 dropped. The hook only adds a report of the stored map to the
  context of the agent: a wrong path check or a wrong pattern gives a wrong report, not a security problem. Later:
  `..` after a link, a glob of Bash, an input redirection, more than one `-e` pattern, a pattern that Bash expands.
  Dropped: `EPIPE` of the hook output is in Later (qa of S61d: `exitAfterOutput`).

### S63b — The search hook in this repo, the meter, and a real session with it

- Plan:
  - `.claude/settings.json`: a second `PostToolUse` entry, the matcher `Bash|Grep`, `search-hook`, `timeout: 10`.
    The hooks `edit-hook`, `solo-guard.sh` and `wait-guard.sh` stay.
  - The meter: `read-claude-code-session.ts` reads a report of `search-hook` (an `attachment` of the type
    `hook_additional_context` with a text that starts with `The functions of the map with the searched name`).
    `formatWorkReport` gets the line `Search hook reports: N (tasks with a report: M)`.
  - The real session, as in S60b: a temporary worktree at HEAD with a link to `node_modules` and a copy of
    `.antatlas/map.json`; `claude -p --model haiku --settings <this repo>/.claude/settings.json`; the task: run
    `grep -rn findChangedFunctions src`, then `git log -3 --oneline`, then stop. Then `meter` on the folder of the
    run. Then remove the worktree, and delete only the transcript of this run.
  - `CLAUDE.md`: the hook of this repo and the new line of the meter.
  - The stage commit also holds the uncommitted new descriptions of `.antatlas/features.json`: the namer of the dev
    servers of the owner wrote them.
- Done when:
  - The transcript of the real session has the report right after the result of `grep`, and no report after
    `git log`; `meter` shows `Search hook reports: 1`.
  - `scripts/gate.sh` passes.
- Result: `.claude/settings.json` has a second `PostToolUse` entry (`Bash|Grep`, `search-hook`, `timeout: 10`).
  The meter reads a report of `search-hook` into `searchHookReports` of an API call (apart from the reports of
  `edit-hook`), and `formatWorkReport` has the line `Search hook reports: N (tasks with a report: M)`. A real run:
  - a worktree at `47364da` with a link to `node_modules` and a copy of the map at `47364da`;
  - `claude -p --model haiku --settings <this repo>/.claude/settings.json` (Claude Code 2.1.332, 3 turns, $0.0062):
    the agent sent the two `Bash` calls in one answer;
  - the transcript: after the result of `grep -rn findChangedFunctions src`, `hook_success` (`PostToolUse:Bash`), then
    `hook_additional_context` with «The functions of the map with the searched name findChangedFunctions (the map at
    47364da)», the caller `readChangedCodeSince` and `tests/find-changed-functions.test.ts`; no record of a hook after
    the result of `git log -3 --oneline`;
  - `meter --repo <worktree>`: `Search hook reports: 1 (tasks with a report: 1)` and `Hook reports: 0`;
  - then the worktree and only the transcript of this run were removed.
- QA: Codex: 2 findings — 0 fixed, 2 in Later, 0 dropped.

### S64 — The tests of the callers, when no test calls the function

- Plan:
  - `src/report-function-impact/find-function-impact.ts`: `FunctionImpact` gets `callerTests` (the file and the type
    of a test file, and the name of the caller). Only a function without a test file of its own gets them: one level
    up, `findFunctionTests` with the id of each caller node (also the top-level code of a file and the code of
    `unreached`). Each test file one time, with its first caller in the order of the callers.
  - `src/report-function-impact/format-function-impact.ts`: for a function without a test file of its own, the block
    `tests N:` lists the test files of the callers, and each item is `<file> (<type>) · through <caller>`. The first 5
    items, then «and N more». No test of the function and no test of its callers → `tests: none`, as before. The
    limit of 2,048 bytes stays.
  - The meter does not change: `read-impact-report.ts` finds the same head `tests N:`. Thus
    `fullTestRunsAfterReport` also counts a full test run after a report with the tests of the callers.
  - The report of an edit, the report of a search and the command `impact` get it through `formatFunctionImpact`.
    The card of a feature does not change.
  - Tests: new cases in `tests/find-function-impact.test.ts` and `tests/format-function-impact.test.ts`.
  - `CLAUDE.md`: the tests of the callers in `find-function-impact.ts` and `format-function-impact.ts`.
- Done when:
  - On this repo, `node bin/antatlas-viz.ts impact --repo . --file <file> --lines <line>` for a function without a
    test file of its own shows `tests N:` with the items `· through <caller>`.
  - `scripts/gate.sh` passes.
- Result: `FunctionImpact` has `callerTests` (`CallerTest`: the file, the type and the caller); the block `tests N:`
  lists them with `· through <caller>` (`through top-level code — <file>` for the code of a file). The real run:
  `impact --repo . --file src/report-function-impact/format-function-impact.ts --lines 35` gives `formatImpactBlock`
  with `tests 1:` and `tests/format-function-impact.test.ts (unit) · through formatFunctionImpact`.
- QA: Codex: 1 finding — 0 fixed, 1 in Later, 0 dropped. The map has no test link to the load of a module (S42a), so
  a function that only the top-level code of a module calls gets `tests: none`; it is not on the main path of S64.

### S65 — The command of the test runner in the report

- Plan:
  - `src/analysed-repo/package-file.ts`: `readPackageFile(repoPath)` reads `package.json` at the repo root through
    `readRepoFile`. A `zod` schema checks only `scripts.test`, `dependencies` and `devDependencies`. No file →
    `undefined`. A file that is not JSON, or a wrong shape → an error.
  - `src/report-function-impact/find-test-command.ts`: `findTestCommand(packageFile, testFiles)` → the command, or
    `undefined`. It has its own plain type of the package file: no import of `analysed-repo`, and no `zod`.
    - The runner: first `scripts.test` (`vitest` → Vitest, `jest` → Jest, `node --test` → the test runner of Node),
      then the names in `dependencies` and `devDependencies` (`vitest`, `jest`).
    - Vitest → `npx vitest run <files>`; Jest → `npx jest <files>`; Node → `node --test <files>`.
    - Another runner, no package file, no test file, or more than 20 test files → no command.
    - A file with a character that is not a letter, a digit, `.`, `/`, `_`, `-` or `@` goes in single quotes: an
      agent can copy the command into a shell.
  - `reportEditImpact` and `reportSearchImpact` get `packageFile`. The test files are each file of `tests` and of
    `callerTests` (S64) of the impacts, one time, in the order of the report. The last line of the report is
    `run: <command>`. It comes after the text of `formatFunctionImpact`, so the limit of 2,048 bytes does not cut it.
  - `bin/antatlas-viz.ts`: the commands `impact`, `edit-hook` and `search-hook` read the package file with
    `readPackageFile` and give it to the report. A package file that cannot be read gives the report without the line
    `run:`.
  - The meter does not change: `npx vitest run <files>` is not a full test run for `fullTestRunsAfterReport`. The
    card of a feature does not change.
  - Tests: `tests/find-test-command.test.ts`, `tests/package-file.test.ts`, and new cases in
    `tests/report-edit-impact.test.ts` and `tests/report-search-impact.test.ts`.
  - `CLAUDE.md`: the two new files and the line `run:`.
- Done when:
  - On this repo, `node bin/antatlas-viz.ts impact --repo . --file src/update-code-map/find-changed-functions.ts
    --lines <the line of findChangedFunctions>` shows `run: npx vitest run tests/find-changed-functions.test.ts`.
  - `scripts/gate.sh` passes.
- Result: `readPackageFile` (`src/analysed-repo/package-file.ts`), `findTestCommand` and `listImpactTestFiles`
  (`src/report-function-impact/find-test-command.ts`), and the last line `run: <command>` of `reportEditImpact` and
  `reportSearchImpact` (`formatTestCommandLine`). The entry point reads the package file for `impact`, `edit-hook` and
  `search-hook`; a package file that cannot be read removes only the line `run:`. A file with a control character
  gives no command. The real run: `impact --lines 35` of `find-changed-functions.ts` ends with
  `run: npx vitest run tests/find-changed-functions.test.ts` (that command passes, 6 tests); `search-hook` after a
  `Grep` of `findChangedFunctions` gives the same last line.
- QA: Codex: 5 findings — 0 fixed, 4 in Later, 1 dropped. The command of `run:` is a help for the agent: a rare path
  or script gives a wrong command, not a wrong report. Dropped: the place of `formatTestCommandLine` (a style point).

### S66 — The setup of the hooks in any repo

- Plan:
  - The new feature `src/install-agent-hooks/`. `index.ts` is the only entrance. The pure functions `addAgentHooks`
    and `removeAgentHooks`: the text of the settings → the new text and the list of the changes. The feature reads and
    writes the file of the repo only through `analysed-repo/repo-files.ts`. Add `removeRepoFile` there: that file has
    no remove function now.
  - The command `setup --repo <path> [--remove]` of `bin/antatlas-viz.ts` adds two `PostToolUse` hooks into
    `.claude/settings.local.json` of the repo:
    - the matcher `Edit|MultiEdit|Write`: `node '<absolute path>/bin/antatlas-viz.ts' edit-hook --repo
      "$CLAUDE_PROJECT_DIR"`, `timeout: 10`;
    - the matcher `Bash|Grep`: the same command with `search-hook`.
    The path of the tool is in single quotes: a space in the path does not break the command. The repo is
    `$CLAUDE_PROJECT_DIR`, as in this repo: the hook still works when the folder of the repo moves.
  - A hook of antatlas is a command with `antatlas-viz.ts` and with `edit-hook` or `search-hook`. A second `setup`
    replaces such a hook with the current one: a new path of the tool goes in. When the hooks are the same, `setup`
    writes nothing and prints «No change».
  - The file stays as it was. The other keys and hooks keep their order. The indentation comes from the file (2 spaces
    by default), and the line end at the end of the file stays. A `zod` schema checks only the part that `setup`
    changes.
  - `--remove` removes only these hooks. It removes a group, the list `PostToolUse` or `hooks` only when the removal of
    the hooks of antatlas made it empty. A file that becomes `{}` is removed, then the folder `.claude/` when it is
    empty.
  - When `.claude/settings.json` already has a hook of antatlas of the same kind (as in this repo), `setup` does not
    add it again and tells it. Else the hook runs two times.
  - The output: the path of the file and one line for each added or removed hook. A file that is not a JSON object →
    the exit code 1, and no write. A wrong argument → the exit code 2.
  - When git does not ignore `.claude/settings.local.json`, `setup` prints a warning: «add
    `.claude/settings.local.json` to .gitignore». It does not change `.gitignore` or `.git/info/exclude`. In `cc_api`, git does not ignore
    this file now.
  - Tests: `tests/install-agent-hooks.test.ts` (no file, a file with other hooks, a second run, a removal byte for
    byte for an indentation of 2 spaces, 4 spaces and a tab, a file that is not JSON), and a run of the CLI `setup`
    in a temporary folder in `tests/antatlas-viz.test.ts`. A rule for the new folder in `tests/architecture.test.ts`:
    it imports only `analysed-repo` and `zod`. `CLAUDE.md`: the command and the folder.
- Done when:
  - On a copy of `~/dev/antatlas/cc_api`: `setup` adds the hooks; a second `setup` changes nothing; `setup --remove`
    gives back the file byte for byte, or no file when there was none.
  - `scripts/gate.sh` passes.
- Result: `src/install-agent-hooks/` (`addAgentHooks`, `removeAgentHooks`, `installAgentHooks`, `uninstallAgentHooks`,
  `formatHookChanges`), `removeRepoFile` and `removeEmptyRepoFolder` in `repo-files.ts`, `canGitKeepFile` in
  `update-code-map`, and the command `setup` of `bin/antatlas-viz.ts`. The real run on a clone of `cc_api` in a scratch
  folder: `setup` added the two hooks and printed the warning of `.gitignore`; a second `setup` printed «No change»
  with the same hash of the file; `setup --remove` removed the file and the folder `.claude/`. A file with 4 spaces and
  `permissions`: `setup`, then `--remove`, gave back the file byte for byte (`cmp`).
- QA: Codex: 7 findings — 3 fixed, 3 in Later, 1 dropped. Fixed: a local settings file that exists but cannot be read
  stops `setup` with the exit code 1 (before, the write erased it); `writeRepoFile` keeps the permissions of the old
  file (a file with 600 stays 600); the output changes each control character of the path and of the matcher into a
  space. Dropped: `setup` accepts `--branch` and the other options without a use, as each other command does.

### S67a — The card of the repo at the start of a session: the card, the command `session-hook` and `setup`

- The owner said «go» for the split of S67: S67a is the card, the command `session-hook`, `setup` and the settings of
  this repo; S67b is the meter.
- Plan:
  - The new feature `src/make-repo-card/`. `index.ts` is the only entrance. The pure function
    `makeRepoCard({ map, commitDate, uncommittedFiles, repoPath, toolPath })` → the text of the card. It imports only
    `code-map-contract`, and `zod` in its adapter.
  - The text of the card: plain text, at most 4,096 bytes in UTF-8. Each text of the map goes through `toOneLineValue`.
    The lines:
    - `AntAtlas card of the repo`: the first line, the mark that the meter finds;
    - `Map: <7 characters of the commit> of <branch>, <the date of the commit>`;
    - `Top features N:`: one line for each feature without `parent`, in the order of the map:
      `<name> — <the first sentence of the description>`, `(no description)`, and `(older than the code)` for `isStale`;
    - `Uncommitted files on the map N:`: each uncommitted file that is the file of a node of the tree or of
      `unreached`, at most 10, then «and N more»;
    - `After each edit and each search for a function name, a hook tells the callers, their features and the tests of
      the function.`;
    - `The card of one feature: node '<toolPath>' card --repo '<repoPath>' --feature '<name>'`.
    The limit in steps: the full text; then the top features by name only; then a cut of the last lines with «and N
    more lines (the limit of 4096 bytes)».
  - `findFirstSentence` moves from `web-page/map-view/list-feature-tags.ts` into
    `code-map-contract/find-first-sentence.ts`: the page and the card use it.
  - The adapter `claude-code-session-hook.ts`: `readClaudeCodeSessionStart(payload)` → `{ source }` or `undefined`. A
    `zod` schema checks the input. Only `hook_event_name: "SessionStart"` with the `source` `startup`, `clear` or
    `compact` gives a card; `resume` gives none, because the session already has it. `writeSessionStartOutput(text)` →
    the JSON `hookSpecificOutput` with `hookEventName: "SessionStart"` and `additionalContext`.
  - The command `session-hook --repo <path>` of `bin/antatlas-viz.ts`, in the frame `HOOK_COMMANDS`: stdin, then the
    stored map (`readMapFile`), then the date of the commit and the uncommitted files from git (the readers of
    `update-code-map/read-git-state.ts`; `readCommitDate` is new). No stored map, an error or a wrong input → no
    output and the exit code 0: the hook never stops the agent.
  - `setup` of S66 adds a third hook: `SessionStart`, the matcher `startup|clear|compact`, `session-hook`,
    `timeout: 10`. `--remove` removes it. A hook of antatlas can also have `session-hook`. In this repo,
    `.claude/settings.json` gets the same `SessionStart` entry with `"$CLAUDE_PROJECT_DIR"`, as the two other hooks.
  - Tests: `tests/make-repo-card.test.ts` (the lines, the limit with 200 top features, the control characters, no
    uncommitted file), `tests/claude-code-session-hook.test.ts` (a real input of `SessionStart`, `resume`, another
    event), the CLI `session-hook` in a temporary repo in `tests/antatlas-viz.test.ts`, and `setup` with the third
    hook. The rule of `make-repo-card` in `tests/architecture.test.ts`. `CLAUDE.md`: the command and the folder.
- Done when:
  - A new session of this repo (`claude -p "Say OK"` in the repo root) gets the card: its log has the record, at most
    4,096 bytes.
  - `scripts/gate.sh` passes.
- Result: `src/make-repo-card/` (`makeRepoCard`, the adapter `claude-code-session-hook.ts`), `findFirstSentence` in
  `code-map-contract/find-first-sentence.ts`, `readCommitDate` and `readUncommittedFiles` in `update-code-map`, the
  command `session-hook`, the third hook of `setup` (`SessionStart`) and the `SessionStart` entry of
  `.claude/settings.json`. The real input of `SessionStart` comes from one `claude -p --model haiku` run in a scratch
  folder (Claude Code 2.1.332). The real run: `claude -p "Say OK"` in the repo root answered «OK», and its log has the
  record `hook_additional_context` of `SessionStart` with the card, 1,540 bytes: 28 top features by name only (the
  full text is longer than 4,096 bytes) and 11 uncommitted files on the map.
- QA: Codex: 6 findings — 0 fixed, 3 in Later, 3 dropped. No finding is on the main path: each one needs a rare
  settings file, a git error or a control character in a path. Dropped as «in Later» (qa of S66): the kind from the
  full command, the local hook that stays next to a shared hook, and the removal of an empty list from before (the
  line now names `SessionStart` too).

### S67b — «Agent context» on the page: what AntAtlas sends to the agent, in which form, and when

- Details:

  > **S67b**
  >
  > - **Goal** — The owner sees, on the AntAtlas page, the context that AntAtlas sends to the agent: its text, its
  >   form and when it goes.
  > - **Context** — S67a builds the repo card that a `SessionStart` hook gives to the agent. The S67a build runs now.
  > - **Tasks**
  >   1. Take this task into the work now. Do not put it into `## Later`.
  >   2. Show the card that goes to the agent on the page, next to the map of the AntAtlas visualizer.
  >   3. Show the context that goes to the agent, the form in which the agent gets it, and the time when it goes.
  >   4. Propose the other points that the owner did not say.
  > - **Unclear** — «фича-карт» can mean the repo card of S67 or the feature card of S62. The proposal below shows
  >   the two cards.

- The owner accepted the proposal of Claude (`## Decisions` → S67b).
- Plan:
  - `bin/antatlas-viz.ts`: `readRepoCard(repoPath)` → the text of the card, or `undefined`: the steps of
    `session-hook` (the real path, `readMapFile`, `readUncommittedFiles`, `readCommitDate`, `makeRepoCard` with the
    path of this file). `session-hook` and the server use it: the page shows the same text that the agent gets.
  - `src/install-agent-hooks/find-installed-agent-hooks.ts`: `findInstalledAgentHooks(repoPath)` → for each kind
    (`session-hook`, `edit-hook`, `search-hook`): the settings file (`.claude/settings.json` or
    `.claude/settings.local.json`) and the matcher of its group, or nothing. It reads through `repo-files.ts`, with
    `parseSettingsText` and `findAgentHookKind`. A settings file that it cannot read gives a problem for that file.
  - `src/code-map-contract/agent-context-schema.ts`: the `zod` schema of the answer of `GET /api/agent-context`:
    `repoCard` (`{ text }`, or `{ problem }`: `no-map`, `git-error`), `hooks` (the kind, the event, the settings file
    and the matcher of each installed hook), `setupCommand` (the command `setup` of this repo).
  - The server: the route `GET /api/agent-context` in `http-server/create-routes.ts`, behind the Host guard. The entry
    point gives `readAgentContext`, as `readFeatureCard`: the server imports neither `make-repo-card` nor
    `install-agent-hooks`.
  - The page: the header button «Agent context» opens `map-view/AgentContextView.tsx` at the right of the map, in
    the two themes (the designer, 2026-12-07). The button is at the end of the second header row, after «Test
    coverage», with `aria-expanded`. The panel is an `<aside>` in the frame of «Changes» (`.feature-changes-view`),
    with the heading «What AntAtlas sends to the agent» and «Close». At 640 px or less it is full width at the top, as
    «Changes». Only one panel is at the right: it closes the panel «Changes», and «Show the changes» closes it. The
    feature panel at the left stays. On open, the focus goes to the heading. «Close» and Escape close it, and the
    focus returns to the header button. Escape closes it first (`preventDefault`); the feature panel stays until the
    next Escape. `request-agent-context.ts` does the request.
  - The top of the panel: «Hooks on in this repo: N of 3», and «Updated at <time>» (`aria-live="polite"`).
  - Four blocks, in this order, each with an `h3` and a `<dl>` with «When», «Form», «Hook» and «Size», then its text:
    1. «At the start of a session»: the full text of the repo card. Form: «Claude Code adds the text to the context
       of the agent (`additionalContext` of the hook `SessionStart`).» A note: «A new session gets this text now. A
       running session keeps the card of its start.»
    2. «On "Copy for the agent"»: the card of the selected feature from `requestFeatureCard`, else «Select a feature on
       the map to see its card.». When: «When you click "Copy for the agent" in the panel of a feature.» Form: «You
       paste it into the prompt of the agent (Claude Code or Codex).» Hook: «No hook.» Size: «N of 8,192 bytes». A map
       without a commit: «This map is not stored, so "Copy for the agent" is off.»
    3. «After an edit of a function» and 4. «After a search for a function name»: no text, only the rule: «The text
       depends on the edit. It starts with "The impact of the edit of <file> <lines>", and it has at most 2,048 bytes
       · ≈ 512 tokens.» (the search: «The functions of the map with the searched name»). Form: `additionalContext` of
       `PostToolUse`.
    - Hook: «On · .claude/settings.json (shared through git)», «On · .claude/settings.local.json (only on this
      computer)», or «Off in this repo: the agent does not get it.» with the command `setup` in a `<code>`
      (`user-select: all`). A settings file that the server cannot read: «Cannot read <file>: <problem>. AntAtlas does
      not know if the hook is on.»
    - Size: for example «1,108 of 4,096 bytes · ≈ 277 tokens» (tokens = bytes / 4).
    - The text of a card is a `<pre>` with a maximum height of 320 px and its own scroll, `tabindex="0"`,
      `role="region"` and `aria-label` «Text of the repo card» or «Text of the feature card».
  - The states: «Loading the agent context…» (`role="status"`); «The agent context did not load: <message>.» with
    «Try again»; a failed live update keeps the old texts and shows «Not current: the last update failed.»; no stored
    map: «The agent gets no repo card now: the repo has no stored map.» with the command `build`, and blocks 3 and 4
    add «They need a stored map too.»; a git error: «The agent gets no repo card now: git cannot read the repo.»
  - The colors: only `--fg`, `--muted` and `--node-bg`, as «Changes». «On» and «Off» are words, not only a color.
  - `map-view/describe-agent-context.ts`: the words for each part of a matcher (`startup`, `clear`, `compact`,
    `Edit`, `MultiEdit`, `Write`, `Bash`, `Grep`), for example «At the start of a session, after /clear and after a
    compaction. Not on resume.» and «After Edit, MultiEdit or Write, when the edit changes a function of the map.»; an
    unknown matcher: «After a tool call that matches "<matcher>".». The text of the size.
  - Live: while the panel is open, it requests the context again on each `code-change` and `map-change` event of
    `GET /api/map/events`.
  - The last line of the panel: «Only Claude Code runs these hooks. Codex gets only a copied feature card.»
  - Not in this stage (the simplest reading; the owner can change it): no «Copy» button on the repo card, no hook
    status on the header button, and the panel is closed after a reload.
  - Tests: `tests/find-installed-agent-hooks.test.ts` (shared, local, the two, none, a file that is not JSON),
    `tests/describe-agent-context.test.ts` (the matchers, the size), the route in the tests of the routes (the schema,
    the Host guard), and one temporary repo in `tests/antatlas-viz.test.ts`: the text of `GET /api/agent-context` is
    the same as the `additionalContext` of `session-hook`. `CLAUDE.md`: the route, the files and the panel.
  - The size: about 3 hours, one stage.
- Done when:
  - On the page of this repo (a server on 4848), «Agent context» shows the repo card, its size with the limit of 4,096 bytes and
    «At the start of a session, after /clear and after a compaction. Not on resume.». The text is the same as the
    `additionalContext` of `session-hook`. An edit of a file of the map changes the uncommitted files in the open
    panel, without a reload. The panel opens next to the open feature panel.
  - At 375 px, the panel is full width without a horizontal scroll. Escape closes it, and the focus returns to
    «Agent context».
  - In a copy of `cc_api` without the hooks, each block of a hook shows «Off», «Hooks on in this repo: 0 of 3» and
    the command `setup`.
  - `scripts/gate.sh` passes.
- Result: the route `GET /api/agent-context` (`readAgentContext` and `readRepoCard` of the entry point,
  `findInstalledAgentHooks` of `install-agent-hooks`, `AgentContextSchema`), and the panel «Agent context» of the page
  with its four blocks. The real run (servers of a copy of the code on 4848 and 4850, because another server uses
  4849): the card on the page is byte for byte the `additionalContext` of `session-hook` (1,395 bytes, «Hooks on in
  this repo: 3 of 3»); an edit of `src/analysed-repo/map-file.ts` in a clone put «Uncommitted files on the map 1» into
  the open panel without a reload; the panel opens next to the feature panel; at 375 px it is 375 px wide, without a
  horizontal scroll; Escape closes it, the focus returns to «Agent context», and the feature panel stays; a copy of
  `cc_api` shows «Hooks on in this repo: 0 of 3», «Off» three times and the command `setup`. The file of the search is
  `find-hooks-in-settings-files.ts` (`findHooksInSettingsFiles`); `index.ts` gives `findInstalledAgentHooks`.
- QA: Codex: 9 findings — 1 fixed, 7 in Later, 1 dropped. Fixed: the note of the repo card told «A new session gets
  this text now» also when `session-hook` is off; now `describeRepoCardDelivery` tells «A preview: the hook is off, so
  a new session does not get this text.», or that AntAtlas does not know. Dropped as «in Later» (qa of S67a): a
  control character in a real path becomes a space in the commands `setup` and `build` (the same `quoteShellWord`).

### S67c — The card of the repo at the start of a session: the meter

- Plan:
  - The meter: `read-claude-code-session.ts` reads the record of a repo card: an `attachment` of the type
    `hook_additional_context` with a `hookName` that starts with `SessionStart:` and a text that starts with
    `AntAtlas card of the repo`. The session keeps the size of the card in bytes.
  - `tests/support/agent-log-lines.ts`: the real record of a session of this repo (the session of the «Done when» of
    S67a), without the paths of the owner.
  - `count-task-work.ts` and `format-work-report.ts`: the new block of the report: `Repo cards: N (sessions with a
    card: M)`, the median and the largest size of the card in bytes, and the estimated cost: the tokens of the card
    (bytes / 4) × (1.25 for the cache write + 0.1 for each later API call of the session), and its part of the cost
    of these sessions in %. Only the API calls in the period count, as in the other blocks. Without a card: only
    `Repo cards: 0`.
  - Tests: the reader with the real record, and the report with a card and without one. `CLAUDE.md`: the new block
    of `meter`.
- Done when:
  - `meter --repo . --since 2026-12-07` shows the size of the repo card and its estimated cost.
  - `scripts/gate.sh` passes.
- Result: `RepoCard` and `repoCards` of `AgentSession`, the read of the card in `read-claude-code-session.ts`,
  `countRepoCardWork` and `RepoCardWork` in `count-task-work.ts`, the block of the repo cards in
  `format-work-report.ts` (before the block of the feature cards), and `REPO_CARD_RECORD` in
  `tests/support/agent-log-lines.ts` (the session 655d0eb5 of S67a, with the path `/work/repo`). The real record has
  the `hookName` `SessionStart`, not `SessionStart:<source>`: the reader accepts the two names. A card counts when
  its time is in the period; its later API calls stop at the next card of the session (a compaction gives a new card).
  The real run: `meter --repo . --since 2026-12-07` → `Repo cards: 3 (sessions with a card: 3)`, `median 1,235 bytes ·
  largest 1,540 bytes`, `The estimated cost of the repo cards: 2,475 (0.2% of the cost of these sessions)`.
- QA: Codex: 3 findings — 0 fixed, 3 in Later, 0 dropped. No finding is critical: the formula of the cost is the
  one of the plan, the real logs have the time on each hook record, and a session with a card has an API cost.

### The card of the task before each task: S68a–S68f

The owner asked for it on 2026-12-07 (the quote block `S68a–S68f`). Below is the plan of Claude of 2026-12-07. The
talk of each stage can change it. It is L1 of the vault plan (`~/Obsidian/AntAtlas Product/AntAtlas Agent Context
Plan.md`, §5–§7).

The facts of 2026-12-07:

- `meter --repo . --since 2026-12-05`: 49 sessions (32 of them subagents), 99 tasks. The search-only calls are 52.9% of
  the cost. Before the first edit of a task: median 6.5 search-only calls, p90 14. `Tasks with a card: 0`: no person
  used the card of S62.
- A test of the selection: `claude -p` with `claude-haiku-5-5`, without the settings and the tools, gets the index of
  the 390 features (the id, the path, the first sentence: 63 KB) and a task in Russian. Two tasks: each answer came in
  3–4 s for about $0.004, with the correct features (`n1166`, `n59`, `n279`; `n1441`, `n1443`, `n1707`).
- Claude Code 2.1.332: the input of `UserPromptSubmit` has `prompt` and `source` (`user`, `sdk`, `system`, …), and its
  output can have `additionalContext`. The session log keeps that text as an `attachment` of the type
  `hook_additional_context` with the `hookName` `UserPromptSubmit`. `SubagentStart` can give `additionalContext`, but
  its input has only `agent_id` and `agent_type`, not the prompt. `PreToolUse` can give `updatedInput`.

The card of the task:

- The head: `AntAtlas card of the task` (the mark for the meter), the commit of the map, the lines (in the working
  tree), and the features of the task with the way the engine found them (a name in the prompt, or the model).
- For each feature (1–3): the card of the feature of S62, with the new parts of S68a:
  - the path, the description, the sub-features, the own functions with their current lines (as now);
  - `Files`: the own files (only this feature uses them) and the used files (`splitFeatureModules`);
  - `Called by other features` (as now) and `Calls other features` (new): the own function, the called function and
    its feature;
  - `Shared code`: by file, with the number of functions. Now the card of «Agent card for the map page» has 49 lines
    of shared code;
  - `Tests` and `Run:` (the command of S65);
  - `Uncommitted files` of the feature, and `Not reviewed` (as now);
  - `Last commits`: the last 3 commits of the files of the own functions: the short id, the date and the subject. The
    subject of a `stage(Sxx)` commit tells the section of `docs/PLAN.md` to read.
- At most 8,192 bytes for the full card of the task. The engine cuts the second and the third feature first.
- The imports: the map has the calls, not the imports. The calls give the links between the files of the code. A
  constant or a type that a file takes from another file is not on the map (`## Later`, S47).

The selection:

1. No card: `source` is not `user`, a slash command without text, or a prompt of fewer than 3 words («go», «да»).
2. A local match: a function name, a file path or the exact name of a feature in the prompt gives its feature. The
   model does not run.
3. Else the model: `claude-haiku-5-5` through `claude -p`, with the feature index and the prompt. It gives at most 3
   ids, or none for a text that is not a code task. The time limit is 15 s.
4. A failure or no feature: no card. The record tells why.

The delivery: the hook `UserPromptSubmit`. The card of a feature goes one time in a context. When the context has the
same card, one line tells it. After a compaction or a `/clear`, the card goes again.

### S68a — The card of a feature: the files, the calls of other features, the shared code by file, the test command, the uncommitted files and the last commits

- Plan:
  - Move `split-feature-modules.ts` and its test from the page into `src/code-map-contract/`. Do not change its
    logic. The page imports it from there.
  - `collect-feature-card.ts`: the new fields `files` (own and used, from `splitFeatureModules`) and `calledFeatures`
    (each call of an own function into a function of another feature, not a feature below it: the own function, the
    called function with its lines, and the feature of `findCallFeature`; each pair one time, in the order of the
    tree).
  - `update-code-map/read-git-state.ts`: `readLastCommits(repoPath, files, count)` → the short id, the date and the
    subject of each commit (`git log -n <count>`, a list of arguments, no shell).
  - `makeFeatureCard` gets the readers from the entry point, as `readDiffParts` now: `readLastCommits`,
    `readUncommittedFiles` and the test command (`findTestCommand` of `report-function-impact` with
    `readPackageFile`). `make-feature-card` still imports only `code-map-contract`.
  - `format-feature-card.ts`: the new lines `Files N:`, `Calls other features N:`, `Shared code N functions in M
    files:` (one line for each file, with its number of functions), `Run:`, `Uncommitted files N:` and `Last commits
    N:`. The limit stays 8,192 bytes. The new lists go into the steps of the cut.
  - The command `card`, «Copy for the agent» and «Agent context» get the new readers: one form of the card in each
    place.
  - Tests: `tests/collect-feature-card.test.ts`, `tests/format-feature-card.test.ts`, the reader of the commits on a
    temporary git repo, and the moved test of `splitFeatureModules`. `CLAUDE.md` and `.antatlas/features.json` up to
    date.
- Done when:
  - `node bin/antatlas-viz.ts card --repo . --feature n59` shows `Files`, `Calls other features`, `Shared code` by
    file (at most 15 lines, not 49), `Run:`, `Uncommitted files` and `Last commits`, in at most 8,192 bytes.
  - `scripts/gate.sh` passes.
- Result: `splitFeatureModules` is in `src/code-map-contract/`; the card has `files` and `calledFeatures`
  (`collect-feature-card.ts`), `readCardContext` with `FeatureCardReaders` (`read-card-context.ts`), `readLastCommits`
  of `update-code-map`, and the new lines of `format-feature-card.ts`; `bin/antatlas-viz.ts` gives the same readers
  (`makeFeatureCardReaders`) to `card` and to the server. The real run: `card --repo . --feature n59` gave 3,213 bytes
  with `Files 14`, `Calls other features 5`, `Shared code 49 functions in 12 files` (12 lines), `Run: npx vitest run
  tests/make-shown-feature-card.test.ts`, `Uncommitted files 5` and `Last commits 1`; `GET /api/features/card` of a
  server on port 4848 gave the same text. By the decision of the owner of 2026-12-07, `CLAUDE.md` does not change in
  this stage: S69 rewrites it.
- QA: Codex: 8 findings — 1 fixed, 6 in Later, 1 dropped. Fixed: `.antatlas/features.json` had a second entry of
  `splitFeatureModules` with the old path in the page; the namer had already added the entry with the new path, so
  the old entry went away. No other finding is on the main path: each one needs a rare repo, a rare git setting or a
  long list. Dropped: a test path that starts with `-` (in Later since the QA of S65).

### S68b — The selection: from the text of a task to the card of the task, and the command `context`

- Plan (the proposal of Claude, 2026-12-07; the talk of the stage can change it):
  - A new feature `src/make-task-card/` ◆ with its rule in `tests/architecture.test.ts`: `selectTaskFeatures` (the
    rules of the selection above, with a `LanguageModel` and a clock behind small interfaces) and `makeTaskCard` (the
    head and the cards of the features, at most 8,192 bytes).
  - `claude-code-language-model.ts` and `language-model.ts` move into a shared folder `src/language-model/`: the namer
    and the selection use them.
  - The command `context --repo <path> --task "<text>"` prints the card of the task, or the reason for no card.
  - Tests with a fake model. A real run with 5 prompts of the owner from the logs of this repo.
- Done when: `context --task "почини кнопку копирования карточки"` prints the cards of «Copy the feature card for an
  agent» and «Agent card for the map page»; `context --task "go"` prints the reason for no card.

### S68c — The hook before each prompt of the user: `prompt-hook`

- Plan (the proposal of Claude, 2026-12-07):
  - The command `prompt-hook --repo <path>`, in the frame of `HOOK_COMMANDS`: stdin, the input of `UserPromptSubmit`
    (a `zod` schema), the selection, the card as `additionalContext`. Each error gives no output and the exit code 0.
  - One time in a context: the hook reads `transcript_path` after the last compaction. A card of a feature with the
    same text goes as one line.
  - The record of each decision in `<the git folder>/antatlas/task-cards.jsonl`: the time, the session, the first 200
    characters of the prompt, the features, the way (a name or the model), the time of the model, the size and the
    text, or the reason for no card. It is not in the working tree.
  - `setup` installs the hook (`UserPromptSubmit`, `timeout: 30`). This repo runs it from `.claude/settings.json`.
    The line of the hooks in the repo card tells it.
- Done when: in a real session of this repo, a task in Russian gives the card; the session log has the record with
  `AntAtlas card of the task`; «go» gives no card.

### S68d — The board: the panel «Task cards» with «Sent» and «Preview»

- Plan (the proposal of Claude, 2026-12-07):
  - The header button «Task cards» opens the panel in the frame of «Changes» and «Agent context». Only one of them is
    open.
  - «Sent»: the records of `task-cards.jsonl`, the newest first, live. The server follows the file and sends an event
    to the page. Each record: the time, the first line of the prompt, the features, the size in bytes and ≈ tokens,
    the full text, or «No card» with its reason.
  - «Preview»: a field for the text of a task and the button «Show the card». `POST /api/task-card/preview` gives the
    card that the hook gives now for this text, with the same selection.
  - A click on a feature of a card selects it on the map, in the two themes.
  - «Agent context»: the block of the card of a feature tells «with each prompt», with the status of the hook.
- Done when: after a prompt in a session, its card shows in «Sent» without a reload; «Preview» shows the card of a
  typed task.

### S68e — The meter: the tasks with the card of the task

- Plan (the proposal of Claude, 2026-12-07):
  - The reader of the session log reads the record of a card of the task: `hook_additional_context`,
    `UserPromptSubmit`, the mark `AntAtlas card of the task`.
  - The block «Tasks with a card / without a card» counts it, with the card of S62. The cost of the card, and the cost
    and the time of the model from `task-cards.jsonl`.
  - Compare with the numbers since 2026-12-05: median 6.5 search-only calls before the first edit, 52.9% of the cost.
- Done when: `meter --since <the date of S68c>` shows the tasks with the card of the task and without it.

### S68f — The card of the task for a subagent

- Plan (the proposal of Claude, 2026-12-07):
  - 32 of the 49 sessions since 2026-12-05 are subagents. A subagent starts from zero.
  - First, a real run tells which way gives the card to a subagent: `PreToolUse` on `Agent` with `updatedInput` (the
    prompt and the card), or `SubagentStart` with `additionalContext` (its input has no prompt).
  - Then the hook gives the card of the prompt of the subagent. The record and «Sent» show it with the type of the
    agent.
- Done when: a real subagent of this repo gets the card of its prompt, and «Sent» shows it.

### S69 — Cut the start context: `CLAUDE.md` with only the commands and the rules, and the plugin `sdd` off in this repo

- Plan:
  - The facts of 2026-12-07: a session of this repo started with 85–91k tokens (about 9% of the window of 1M), and a
    subagent with 67k. `/context` measured `CLAUDE.md` at 30.5k tokens: 81 KB, and «Structure» had 70 KB of them.
    Each stage added a paragraph to «Structure»: 8 KB at S15a (2026-11-27), 48 KB at S59, 81 KB at S67c.
  - `CLAUDE.md` keeps only: one line for each command, one line for each folder of `src/`, the rules of the
    architecture, the conventions and the workflow. The first convention: this file holds only the commands and the
    rules.
  - It does not keep the descriptions of the files, the functions and the stages. The map gives them to the agent: the
    repo card, `card`, the reports of the hooks, and the card of the task of S68. `docs/PLAN.md` and git keep the
    stages.
  - `.claude/settings.json`: `"enabledPlugins": { "sdd@sdd": false }`. The skills and the agents of `sdd` do not load
    in this repo. The user settings keep the plugin for the other repos.
  - No build agent and no QA: the stage changes no code.
- Done when: `claude -p "/context"` in this repo shows `CLAUDE.md` at about 3.3k tokens and no skill or agent of
  `sdd`; `scripts/gate.sh` passes.
- Result: `CLAUDE.md` has 8,728 bytes (it had 81,037). `claude -p "/context"` in this repo: 21.2k tokens at the start
  (it was 50.1k); `CLAUDE.md` 3.4k tokens (it was 30.5k); the skills 6.5k (it was 9.9k); the custom agents 869 (it was
  2.7k); no line with `sdd:`. An interactive session gets about 29k fewer tokens at its start, and each subagent gets
  the same cut of `CLAUDE.md`.

## Decisions

- **S01** — the stack below — accepted by the owner.

| Layer | Choice |
|---|---|
| Language and runtime | TypeScript on Node 26, ESM, npm |
| CLI and server | One Node process: `antatlas-viz --repo <path>` reads the repo and starts a local Hono server |
| Page | React + Vite |
| Relations view | React Flow (`@xyflow/react`) + ELK (`elkjs`) for the layout |
| Map format | JSON with a `zod` schema, shared by the engine, the page and the AI agent |
| Storage | Files in a map folder inside the analysed repo; no database |
| Tests and lint | Vitest, Biome, `tsc --noEmit` |
| Code parser | Decide at S03, from the owner's details of the core engine |

- **S02** — Node runs the Node-side `.ts` files directly; only the page has a build (Vite) — no
  build step to keep in sync.
- **S02** — the server binds 127.0.0.1 and refuses a Host that is not local — a web page on
  another site cannot read the code map through DNS rebinding.
- **S03** — the code parser is the checker of TypeScript 7 (`typescript/unstable/sync`) — it finds
  the true declaration behind each call, also across files and through imports. Its API is
  unstable: `typescript` stays pinned at 7.0.2 in `dependencies`. Change the version only when
  `tests/typescript-calls.test.ts` passes.
- **S03** — each language is an adapter behind the `Language` contract (`src/engine/language.ts`),
  listed in `src/engine/languages.ts` — the owner wants a generic tool; the MVP reads TypeScript
  only. The walk, the map schema, the server and the page do not depend on the language.
- **S03** — the tree expands each function one time; other nodes of it get the mark `repeat` or
  `recursion` and a `ref` — the size of the tree stays linear in the number of calls. A call
  through an interface is a leaf. Functions from dependencies and the runtime are not in the tree.
- **S03** — the server builds the map again for each request — the page shows the current code.
  Revisit if a large repo takes more than 2 s.
- **S04** — JavaScript is the second language, on the adapter of the TypeScript checker — the
  checker reads JavaScript and CommonJS; no new dependency. TypeScript is first in the list,
  because a TypeScript repo often has built JavaScript too.
- **S04** — the load of a file of the repo (`import`, `export … from`, `require`, `import()`) is a
  branch: a `file` node with the calls of its top-level code — an Express app connects its routes
  through `require`. A file without such calls is not in the tree: most files only declare
  functions.
- **S04** — an exported function value (`module.exports = function`, `exports.f = …`,
  `export default () => …`) is a separate function, not code of the load — its code runs when
  something calls it. A function without a name gets the name of its file.
- **S04** — the `cc_api` test reads the path from `CC_API_REPO` (default `~/dev/antatlas/cc_api`)
  and skips when the folder does not exist — `cc_api` is a separate private repo.
- **S04** — the page shows the full tree when its text is readable (zoom 0.5 or more); else it
  shows the root at the zoom 1 — the tree of `cc_api` has about 100 leaves in a row.
- **S05** — a feature is a branch of the tree with a name: a node and all of the nodes below it.
  The engine finds the features after the walk, from the `name` and the `file` of the nodes only —
  it does not depend on the language — accepted by the owner.
- **S05** — a dispatch node has 3 or more children with a shared word at the start or at the end
  of the name (`routes/*Router.js`). Each of these children is a feature. Its name is the words
  that the children do not share (`routes/userRouter.js` → `user`) — no word lists, no framework.
- **S06** — when the full tree does not fit into the view at a readable zoom, the page opens with
  each feature and each action with children collapsed — the user sees the parts of the app first
  and expands one part at a time.
- **S06** — «Collapse all» collapses each node with children, except the root — then an expand
  shows one more level, not all of the branch.
- **S06** — a tree that does not fit at a readable zoom opens at the zoom 0.5, with the root at the
  top and the middle of the tree in the middle of the view when the root stays in the view. This
  replaces the S04 rule «the root at the zoom 1». The collapsed tree of `cc_api` is 2904 px wide:
  a view of 1200 px shows 7 of its 8 features.
- **S06** — the collapsed nodes are a state of the page only: `/api/map` does not change, and a
  reload of the page starts again.
- **tidy** — a selection in the search also expands the paths to the code that the feature shares
  with other branches — the dashed border of S05 is then visible. Each selection moves the view to
  the feature, also a second selection of the same feature. «Collapse all» shows all of the short
  tree that stays.
- **tidy** — each group of a dispatch node counts, not only the largest one. A child in two groups
  goes to the larger group — the owner accepted the fix of the Codex review. Revisit if a group of
  helpers (`corsMiddleware`, `authMiddleware`, `logMiddleware`) becomes false features.
- **tidy** — the feature file counts only when it is a regular file that is really inside the
  repo — a link to a file outside the repo can show a part of that file in an error, and a named
  pipe can stop the server. An entry can have `line` for two functions with one name in one file.
- **S05** — features have 2 levels: the feature (`user`) and its actions (`login`). The children of
  a top dispatch node are in 3 or more different files. The actions are the direct children of a
  feature, in a group of 2 or more. A test run found false features deeper (`TokenService.*`).
- **S05** — the file `.antatlas/features.json` in the repo gives names to functions. A name from the
  file wins over the guessed name. A person or an AI agent writes the file.
- **S05** — each node of the map can have `feature: { name, source }`, `source` is `guessed` or
  `file` — the AI agent reads the features in `/api/map`.
- **S05** — a selected feature highlights the path from the entry point and all of the nodes below
  the feature. The target of a `repeat` node below the feature gets a dashed border: the feature
  also runs that code, but another branch expands it.
- **S05** — the view moves to the feature and the nodes below it, not to the full path — the tree
  of `cc_api` is too wide to show the entry point and a deep feature at a readable zoom.
- **tidy** — the `Language` contract has `accepts(file)` instead of a list of extensions — a
  language rejects its files that are not source code (`.d.ts`). An entry file counts only when its
  real path is inside the repo — a symbolic link to a file outside the repo does not count.

- **S07** — the namer is a separate module (`src/namer/`). The model gets the outline of the calls
  of a group and the code of its files — the names of the code do not tell what a feature does.
- **S07** — the first model adapter is the Claude Code CLI (`claude -p --model claude-opus-5-5`, no
  tools, no MCP servers, no settings, no session) — this computer has the login of Claude Code
  and no API key. The prompt has the code of another repo: the model must not be able to do an
  action.
  Revisit if a user has no Claude Code: add an adapter on `@anthropic-ai/sdk`.
- **S07** — the names go into `.antatlas/features.json`, and the model runs only on the `name`
  command — the server builds the map for each request, and a model takes seconds. A name in the
  file stays. To get a new name, remove the entry and run the command again.
- **S07** — one request for each group (a feature at the top with the features of its branch), 4
  at a time — the names in a group agree with each other.
- **S07** — an entry has `line` only for two functions with one name in one file — a line changes
  when the code above it changes.
- **S07** — the height of a node counts the long lines (28 characters for each line) — with the new
  names, ELK put 15 nodes of `cc_api` into the bottom of the node above them. Now there are none.
- **S08** — the description is a field of the entry in `.antatlas/features.json` — one entry for one
  feature. The namer writes it into the entry that names the feature (the last entry that points
  to its node, as in `addFeatures`) and keeps the name of a person. A description in the file
  stays. To get a new one, remove the `description` field and run the command again.
- **S08** — the model gets the relations from the outline: a repeated function tells the feature
  that expands it — the code of the group does not show the other features.
- **S08** — the prompt asks for 300 characters or fewer; the schema refuses more than 600 — a
  description that is a little too long does not lose the answer of all of the group.
- **S10** — the namer writes each description in ASD-STE100: complete sentences with a subject,
  25 words or fewer, the present tense and the active voice — the owner asked for it. The prompt
  asks for 400 characters or fewer, because an STE sentence has more words. The rule of S08 stays:
  a description in the feature file stays. The new text of `cc_api` was an exception, one time
  only, by the owner.
- **tidy** — the `name` command shows a warning for each sentence of more than 25 words and keeps
  the text — S08: a small overrun does not lose the answer of the group. Code cannot find a phrasal
  verb: the prompt gives examples of them (`sign in`, `log out`, `set up`).
- **S09** — a module is a file of the repo: the page counts the different `file` values of the
  nodes below the feature and of the shared code that it runs — the map has no other unit, and this
  does not depend on the language. The path from the entry point does not count: it calls the
  feature. Revisit for a language whose module is a folder (a Go package).
- **S11** — the modules `shared`, `map`, `repo`, `engine`, `namer`, `server`, `web` and the
  direction of their imports (see S11 → Details) — the namer imported 4 internal files of the
  engine, and 3 places read the repo, each with its own check. Accepted by the owner.
- **S11** — `tests/architecture.test.ts` checks the import rules — a rule that only a document
  tells breaks with no sign.
- **S11** — `buildMap` gets the named features as an argument and gives `CodeMapSchema.parse(map)`
  — the engine reads no file, and the module that makes the map guarantees its invariants.
- **S11** — `src/map/` gets a rule only when two or more modules use it — no abstraction without a
  second case.
- **S12** — `entry` means only the entry file; an entry of the feature file is a `NamedFeature` —
  one word for one meaning. The fields of `/api/map` and `.antatlas/features.json` keep their
  names: they are the data of the users and the contract of the AI agent.
- **S12** — `Llm` keeps its name: `LanguageModel` is easy to confuse with `Language`, the
  programming language of the engine.
- **S13** — a feature on the load of a module also holds the calls of the parent into that module
  (`feature.parts` in `/api/map`) — in an ES module, the import and the call are different nodes,
  and the work is in the call. The parts are data of the map: the AI agent does not need the rule.
  Revisit if an adapter can tell the module of each call: then use it, not the files of the nodes.
- **S13 (qa)** — a call goes to the nearest load that loads its file, also through a `repeat`
  node. A call goes to no load when the parent loads its file itself. Two loads at the same depth:
  the first one wins, and it can be wrong. A node of the feature file is a feature in the search
  of the engine: the engine finds its parts and its actions, and does not look for features below
  them.
- **S14** — one folder of `src/` for each large abstraction, in the order of the steps of the map:
  `map`, `repo`, `call-graph`, `call-tree`, `features`, `knowledge`, `engine`, then `namer`,
  `server` and `web` — the folders told the technical role, and the code of a feature was in 5
  folders. Accepted by the owner. This replaces the S11 module `shared` and the S11 meaning of
  `map`.
- **S14** — `src/engine/` imports only the schema of `src/knowledge/`, and `src/knowledge/` imports
  no `node:` module — the engine reads no file (S11), and `src/repo/` stays the only code that
  reads and writes the files of the repo. `tests/architecture.test.ts` checks both rules.
- **S15** — the map has the list `features` next to the tree: `id` (the feature node), `nodes` (the
  feature node and its parts), `parent` (the nearest feature above, also through the parts) and
  `modules` — after S13 a feature is a set of sibling branches, and the page and the namer found
  the features with different rules. Accepted by the owner, in two stages: S15a adds the list,
  S15b removes `node.feature`.
- **S15b** — a node of the tree has no `feature`; `findFeatures` gives the features by the id of
  the node and does not change the tree — the list is the one place of the features, and the page,
  the namer and the AI agent read the same data.
- **S15b** — a test writes the feature next to a test node, and `tests/support/feature-tree.ts`
  makes the list from it — a small tree with its features then fits into a few lines. The code under
  test reads only the list.
- **S16** — one top folder of `src/` for each feature of the product: `build-code-map`,
  `name-and-describe-features`, `show-code-map`; two shared folders: `code-map-contract`,
  `analysed-repo` — with the S14 folders, the code of the map engine was in 7 top folders, and the
  map of this repo did not show the features. The name of a feature folder is a verb; the name of a
  shared folder is a noun. Another feature imports only the `index.ts` of a feature. Accepted by
  the owner. This replaces the S14 folders.
- **S17** — the page moves the parts of a feature below the box of the feature; `/api/map` keeps
  the parts as siblings — the parent calls a part, thus the tree of the map stays true to the code,
  and only the view shows one box for each feature.
- **S18** — a node of a function without code has `isAbstract: true` in the map, and it is not a
  feature or an action — the calls through an interface share the name of the interface
  (`CommandOutput.info`, `CommandOutput.error`), thus the rule of the names made false features.
  The adapter gives the flag, thus the search for the features still does not depend on the
  language. The node stays in the tree: the caller calls it.
- **S19a** — the tool stores the map in `.antatlas/map.json` with `branch` and `commit`, and the
  server gives the stored map, not a new map for each request — the owner wants the schema of one
  commit of the target branch. Revisit if a user needs the map of the working tree again.
- **S19a** — without a stored map that it can read, the server builds the map of the working tree
  in memory, as before S19 — a repo without git still shows its map, and the page tells why.
- **S19a** — `src/update-code-map/` runs `git` with `execFileSync` and a list of arguments, with no
  shell and no interface — git is local, and the tests use real temporary repos. A branch name that
  starts with `-` or that `git check-ref-format` refuses never goes to git; the commit of a stored
  map goes to git only as a full commit id. Revisit if a test needs a fake git.
- **S19a** — the server does not import `update-code-map`: `bin/antatlas-viz.ts` gives
  `checkMapUpdate` and `updateMap` to `startServer` — when the server imported the feature, the
  load of the feature was below the server on the map, and the feature had no box.
- **S19a** — in `bin/antatlas-viz.ts`, the `build` command comes after the `name` command — the
  engine expands `buildMap` in the branch of its first caller. The namer keeps it, as before S19a.
- **S19a** — `POST /api/map/build` refuses a request with an `Origin` that is not local — the host
  guard does not stop a form of another site: the browser sends the local Host.
- **S19a** — the map needs an update also when `.antatlas/features.json` is newer than
  `.antatlas/map.json` (the times of the files) — the namer and a person change the names without
  a commit. Revisit in S19b, when `name` writes `map.json` again.
- **QA after S19a** — the contract `Language` gets `canChangeMap(file)`: the adapter tells the
  files that can change the map (TypeScript and JavaScript, the declaration files, `tsconfig*.json`,
  `jsconfig*.json`, `package.json`). `build` checks only these files for uncommitted changes — the
  extension of `isSourceFile` missed the JavaScript of a TypeScript repo and the configuration.
- **QA after S19a** — `POST /api/map/build` accepts only an `Origin` that is `http://` and the Host
  of the request, and the proxy of Vite keeps the Host (`changeOrigin: false`) — a page of another
  local service (another port) has a local Origin too.
- **QA after S19a** — without the entry file in the working tree, the server starts when the repo
  has a stored map. It selects the target again for each request: the user can switch the branch.
- **QA after S20** — the namer gives the anchors of the features that it described
  (`NamingResult.describedFeatures`). The next write of the map removes their marks. A text that is
  the same as the old one is then current too. The first `name` without `map.json` does not mark
  its own new texts as old.
- **QA after S20** — the anchor of a feature has the line of its node when another node of the tree
  has the same file and the same name. Two such features do not exchange their marks.
- **QA after S20** — the namer of an update writes no text when the code is not at the commit of
  the stored map (`isCodeUnchanged`). The second write of the map needs the same commit. When it
  fails, the first map stays, and the problem goes to `namingProblem`.
- **S19b** — the mark of an old description goes from the earlier map to the new map by the file
  and the name of the feature node — the ids of the nodes change from one build to the next. A
  description that is not the one of the earlier map is current: someone wrote it for the code of
  now. A feature is old when a file of its `modules` changed: also the shared code that it runs.
- **S19b** — the namer takes the marks from `.antatlas/map.json`, not from its own `git diff` — the
  marks of the stored map are the ones that the page shows. Run `build` (or OK) before `name` after
  a new commit.
- **S19b** — `name` runs the update of the map after the namer, in `bin/antatlas-viz.ts` — the
  namer does not import `update-code-map`: else the load of that feature is below the namer on the
  map, and the feature has no box (S19a).
- **S20** — the entry point gives the namer to `updateMap` as a function (`FeatureNamer`) —
  `update-code-map` does not import the namer (`tests/architecture.test.ts`), and a test uses a
  fake namer. The OK button waits for the namer in one request. Revisit if a run of the namer is
  longer than the patience of the user: then store the map first and name the features after.
- **S21** — the marks `change` are in `.antatlas/map.json`, not in the feature file and not in the
  storage of the browser: the AI agent reads them, and they stay after a reload. A review writes
  the map at the same commit, without a build. Revisit if more than one person reviews the same
  repo: each copy of the repo has its own `map.json`.
- **S21** — the first map has no marks: no earlier map exists to compare. The `modules` of a feature
  have the files of the features below it, thus a change below a feature marks it too, and a
  collapsed box shows the change.
- **S21** — a review sends the commit and the entry file of the map that the page shows: the ids of
  the nodes come from the code and the entry file. The server refuses (409) a review for another
  map. A review keeps the modified time of `map.json`: the check of the feature file compares it.
- **S21 qa** — a feature of the earlier map is the feature with the same anchor, else the feature
  with the same file and name and the nearest line (`matchEarlierFeatures`). The marks `isStale` and
  `change` use the modules of the feature in the new map and in the earlier map.
- **S22** — the page starts the update of the map, not the server: the server keeps no periodic
  work (S19). The page checks when it opens and when the user returns to it. Revisit when a map
  must update without an open page.
- **S22** — `createRoutes` keeps the running update in memory: this works for one server process.
  Revisit if two processes can write the same `.antatlas/map.json`.
- **S22 qa** — `POST /api/map/build` means «update the map when it is old»: when no update runs
  and the map is current, it gives the stored map without a build. After a refusal (409), the page
  checks the status one more time: the page has no button to start the update again.
- **S23a** — the observer uses `fs.watch` of Node with `recursive`: no new dependency
  (`chokidar`). On macOS, one stream of FSEvents watches all of the repo. Revisit if the tool runs
  on Linux: there Node adds a watch for each folder, also in `node_modules/`.
- **S23a** — the observer watches all of the branches in `refs/heads/`, not only the target
  branch: a commit on another branch removes the uncommitted changes, and the page must tell it.
- **S23a** — the server gives the changes to the pages as server-sent events
  (`GET /api/map/events`), from one observer for all of the pages. The server starts no update:
  the page decides (S22).
- **S23a** — a map from the server with the same tree and other texts or marks of the features
  keeps the view and the selected feature (`findMapDifference`). Without it, each «Viewed» and
  each run of the namer reset the view of each open page.
- **qa (S23a)** — the page shows the line about HEAD also on a current map: «⏸ The map is current
  for main. HEAD is not at the last commit of "main"…». This changes the rule of S22, which showed
  a blocker only when the map needed an update. The owner chose it («fix all»).
- **S23b** — the marks «✎ edited» come from `changedFiles` of the status, not from the map: the
  map stays at a commit (S19). A shared file marks each feature that uses it.
- **S23b** — the observer watches the index of git: `git add` and `git reset` change the staged
  changes. The checks of the map do not write the index (`GIT_OPTIONAL_LOCKS=0`), thus they give no
  signal. A test checks it.
- **qa (S23a)** — git keeps `.antatlas/features.json` of this repo, but not `.antatlas/map.json`.
  A new clone gets the names, the descriptions and the entries of the features that the engine
  does not find (for example, «Live code changes»). After a run of the namer, commit the feature
  file. This replaces the note of S19 that git ignores `.antatlas/`.
- **S24** — the stored map keeps the changed files of a `changed` feature (`changedModules`), not
  a mark on each node: the ids of the nodes change from one build to the next. The page finds the
  green nodes by their file. Without the list, each module counts.
- **S24** — green is the code that the user did not review: each node of the branch of a `new`
  feature, and the nodes of the changed files of a `changed` feature, also in its shared code.
  «● changed» is green too (S21 had blue); the text tells it from «● new». S25 replaces this rule.
- **S24** — the page opens the branches of the marked features when it shows a map. The user can
  still collapse them.
- **S25** — the color of a node comes from its file: green for a file that did not exist at the
  last review, blue for a file that existed and changed, and no color for a file that did not
  change, also in the branch of a `new` feature. A node with the two colors is blue. The outline
  and the mark are green for `new` and blue for `changed`. The map keeps the new files in
  `newModules`, a part of `changedModules`: git tells a new file, the page cannot.
- **qa (S25)** — the mark of a feature colors only its own branch: the branches of the features
  below it have their own marks. «Viewed» removes the marks of the feature and of each feature below
  it: the user saw its full branch. The owner saw that «Viewed» removed only the color of the box of
  the feature: the marks of the features above and below it kept the other nodes blue.
- **qa (S24)** — a map at another commit with the same tree keeps the view, the selected feature
  and the collapsed nodes: for example, after a commit of the docs. This changes the rule of S23a,
  which showed such a map from the start. The page finds the new marks by feature and opens their
  full branches, also a path that the user collapsed. The owner chose it («fix all»).
- **S28b** — in a map with more than one entry file, each entry file after the first is one
  feature: below it, the search finds only its actions. The first entry file keeps the rules of a
  map with one entry file (qa of S28b: the search starts at it, not at the node `repo`, thus the
  entry files are never one group). An entry file that another entry file loads is a `repeat`
  node and a feature too: its modules come from the node that expands it.
  The tree of the page has 6 false guessed features (the calls `find*` in `App`), thus the rule «an
  entry without a feature» of the card gave no feature to `FeaturePanel.tsx`. The owner said «go».
  Revisit if a page needs features below it that the engine finds.
- **S28b** — a map with one entry file has no `entries`, and its root is the entry file, as before:
  an old `map.json` and the map of `cc_api` do not change. A map with more than one entry file has
  the root `repo` (`file: '.'`) and the list `entries`; `entry` is the first of them.

- **qa (S28b)** — the tool selects the language by the main entry file, as before S28b, and adds
  the other entry files of that language after it (`EntryFiles`). A language with only the entry
  files of pages wins only when no language finds a main entry file. Thus a TypeScript page does not
  replace the JavaScript program of a repo; the page of the other language is not in the map.

- **S29** — «Classic» (the current view) is the default theme, and it keeps the S06 zoom rule. It
  changes only by the audit fixes of S29 — the owner's decision.
- **S29** — the second theme «Feature tree» shows only the features: the app, the features and the
  actions, without the nodes of the code. The button «Show the code» of the panel opens «Classic»
  with the same feature — a non-technical person reads the names and the descriptions, and the code
  stays one click away.
- **S29** — «Feature tree» draws only the lines from a parent feature to its child features — a
  file that each feature uses (`error/ApiError.js` of `cc_api`) gives lines that hide the tree.
- **S29** — the names of the themes are «Classic» and «Feature tree».
- **S29** — the page keeps the selected theme in `localStorage`: one choice for each browser, host
  and port. Without a stored choice, the page shows «Classic» — the theme is a choice of the view,
  not data of the repo.
- **S29b** — «Feature tree» places its cards itself: one column for each level, and a card in the
  middle of the cards below it. ELK `mrtree` ignored the space between the levels and drew the
  cards next to each other. Each feature has one parent, so the tree needs no graph layout.
- **S29b** — a new map does not wait for the layout of all of the code: «Classic» measures the full
  tree when it shows the map the first time (`pendingCollapse`). Revisit if the first view of
  «Classic» comes too late on a large repo. A new mark during the wait opens its branch in
  `pendingCollapse` too (qa of S29b).
- **S29b** — «Show the code» moves the keyboard focus to the box of the feature in «Classic»: the
  button of the panel is not in «Classic» (qa of S29b). «Classic» opens again only with a new
  layout: an old fit request does not move its view.
- **S29b** — the tags of a card go to a new line when the line is full. The layout estimates the
  width of the words, because it places the cards before the browser measures them. The estimate
  of the actions is larger than their real width, thus a card can get an empty line (24 px), but a
  tag is not cut (qa of S29b).
- **S29** — «Viewed» does the same thing in the two themes — a non-technical person reviews a
  feature by its name and its description; a step through «Classic» is not necessary.
- **S30** — the switch «Live changes» is a choice of the page in `localStorage`, as the theme. The
  server still sends `changedFiles`: the page hides them. Off hides the full layer of the
  uncommitted changes, not only the pulse.
- **S30** — off removes the marks from the boxes of «Classic» at once (`hideEditedMarks`): the
  next layout of ELK comes 0.1–0.2 s later on a map of 500 nodes. The positions of the boxes stay
  until then. Off also hides the signs of the uncommitted changes in the legend (qa of S30).
- **S31a** — the searches come from the session logs of the agents, not from the hooks of the
  agents: no setup in the analysed repo, and Codex has no hook for a search. The formats of the
  logs are not contracts: one reader for each agent. Revisit if an agent gives a stable API of its
  events.
- **S31a** — a search is a search program (`grep`, `rg`, `git grep`, `ag`, `ack`, `find`, `fd`) or
  the tools `Grep` and `Glob` of Claude Code. The read of a file is not a search: the owner
  named only the grep and the search.
- **S31b** — the violet light is a class on the boxes and the cards after the layout, not a mark
  of the features: a mark of a feature makes ELK compute the layout again (0.1–0.2 s), and a search
  changes the lights some times in a second.
- **S31b** — the line of the last search is at the top of the map, not in the header: the header
  keeps its height (S29a).
- **S32** — the model chooses the sub-features of a large feature, not the engine: the names of
  the code do not show the parts of a React page, and the group `find*` of `App` gives false
  features (S28b). Each sub-feature is an entry of the feature file, thus the engine, the schema
  and the page do not change. Revisit if a language adapter can tell the parts (for example the
  components of a page) without a model.
- **S32** — a feature to split has no feature below it and 15 modules or more
  (`MIN_MODULES_TO_SPLIT`). Now only «Interactive map page» (35 modules) is such a feature. A
  large sub-feature gets a split in a later run of the namer. S34 replaces this rule.
- **S34** — a feature to split has 10 functions of its own or more (`MIN_FUNCTIONS_TO_SPLIT`),
  at each depth, also when it has features below it: then only the rest of its code counts. A
  count of the modules was a weak measure: «Find a feature in the list» has 26 functions in 3
  modules. Revisit if the rest of a feature gives sub-features that are only small helpers.
- **S34** — the namer works in rounds in one run, not one level for each commit. A round starts only
  when the earlier round gave a new feature. No limit of depth and no limit of rounds: each split
  takes 2 functions or more from the rest, thus the rounds stop.
- **S34** — the periodic check is the update of the map at each new commit of the target branch,
  not a timer: the code changes only with a commit. `antatlas-viz check` shows the result without
  the model.
- **S35** — the namer moves an entry with only `file` on a load without code to the main call into
  its module: it adds `function` to the entry of the user — the engine keeps one simple rule for an
  entry (a file is the load), and the feature file tells where the feature is. Revisit if a person
  wants a feature on the load of a module that has no code.
- **S37** — «Experimental» shows the features as a metro map: a line is a top feature with actions,
  and the top features without actions share one line without a number — a line with one station
  is not a line. Only the links from a parent to its child are pipes (S29).
- **S37** — a branch keeps the color of its line — this repo has 21 features with actions and 6 colors:
  a new color for each branch repeats, and the color then tells nothing. The owner took this
  recommendation. Revisit when the user wants to tell the branches apart.
- **S37a** — the layout of the metro map is its own code, without ELK: the branches go into the first
  free column, from the bottom to the top. Each placed branch is below the horizontal pipe of the
  next one, thus a free column always exists, and no pipe crosses a pipe or a label.
- **S37** — the first status of a map opens the branches above the edited features, in «Feature tree»
  too: the status comes after the map (qa of S37). A later edit does not open a branch.
- **S37** — the layout of the metro map measures the names with a canvas of the browser (`MeasureText`),
  not with a count of the characters: wide letters got more lines than the layout expected (qa of
  S37). «Feature tree» keeps its estimate.
- **S37a** — the header has two rows at 1720 px or less, in each theme, «Classic» too: the owner
  accepted it. The card had 1520 px, but the counts and the tools covered each other at 1521 px.
  S29 permits only audit fixes in «Classic»; the audit of S37 found this overlap.

- **S38** — the tooltip catches the pointer: the user can go to it and select its text (WCAG 1.4.13).
  This changes the rule «It does not catch the pointer» of the card; the owner allowed it. Revisit when
  it stops the user on the way to a node.
- **S40** — the map gets the missing functions in a second walk, after the tree of the calls — a function
  with a name in an object, a table, a condition or a class goes below the first code that names it. The
  tree of the calls does not change, thus no feature moves — accepted by the owner.
- **S40** — the functions that no code reaches (tests, migrations, dead code) go into a group of their own,
  and `check` fails when a function of the code is not on the map — accepted by the owner.
- **S40** — «all of the functions» are the functions with a name. The code of a function without a name
  (`list.map(x => …)`) stays in the function that holds it — accepted by the owner.
- **S40** — the owner accepted the split into S40a and S40b, before S39, then the split of S40b into
  S40b (the engine and `check`) and S40c (the page).
- **S40b** — the functions that no code reaches are in the field `unreached` of the map, next to the tree:
  the tree and the features do not change, and an old map stays correct. The namer does not read it: a
  text for each test costs tokens — accepted by the owner.
- **S39b** — a read is an event of the searches with `kind` `read`, not a stream of its own: the same log, the
  same times and the same light — one more stream doubles the server and the page. Revisit when the reads
  need other data.
- **S39a** — a changed file in no feature marks only the top features of its folder, not the features below
  them — all of the features of a folder are most of the map (110 for `map-view/`). Revisit if the user wants
  a more exact place.
- **S40c** — the branch «Not reached» is only on the page (`PageNode`, the kind `group`): the map and its schema
  stay, and the namer, `check` and an AI agent read `unreached`. Its number counts the functions with code,
  as `check` does — revisit when an AI agent needs the folders.
- **S41** — the code of the tests is not on the map, and the list of the exclusions is in the code of the
  adapter: it changes the decision of S40 that the tests go into «Not reached» — accepted by the owner. A call
  from the product into a folder `test` is not a branch. Revisit when a repo has product code in such a folder,
  or when the owner wants to change the list without a change of the code.
- **S42a** — the list of the tests is in the map at its commit, thus an uncommitted test stops the update again
  (S41 removed this) — the list tells the truth only for committed tests — accepted by the owner with the card.
- **S42a** — the list of the tests points to the functions that a test calls itself, and not to the code that they
  call: else each test covers most of the app. A test that starts the CLI as a process is in no list of a
  feature. Revisit when the owner wants the coverage of the lines.
- **S43** — the tests are labels on the features and the functions, and a list next to the map, not boxes: one
  test calls functions of up to 16 features, and 210 boxes hide the tree. S41 stays — accepted by the owner. Revisit
  if the user wants to follow a test as a branch.
- **S43b** — the list of the tests replaces the dialog of S42b, and a feature or a test is selected, not the two:
  the orange of a selection has one meaning. The list does not cover the map — accepted by the owner.
- **S43** — the boxes of «Classic» get the names of the test files: it changes the decision of S29 that «Classic»
  has only its audit fixes — accepted by the owner.
- **S43** — a test is a test file and a point is a function. Single test cases change the engine — accepted by the
  owner. Revisit when a file has the tests of many features.
- **S44** — the test coverage is the part of the functions that the calls of the tests and the code below them reach
  on the map, not a measure of a run — it needs no runner and no dependency, and it is near the measured 65 % of the functions. The
  marks, the list and a selected test still show only what a test calls itself (S42a). It changes the decision of
  S43a that the page has no percent — accepted by the owner. Revisit when the owner wants the coverage of the lines.
- **S44 (qa)** — a function that the code only names (S40a) counts in the percent: 21 of the 430 functions here, for
  example the methods of an object that run through an interface. Without them the percent is 61, farther from the
  measured 65. Which of the 21 ran was not checked. Revisit when the map has many tables of functions that do not run.
- **S45** — a dialog with one line for each type of the tests replaces the list of the tests, and the selected test of
  S43b goes away: the owner wants only the types, their quantity and the percentage. It changes the two decisions of
  S43b — accepted by the owner. Revisit if the user wants to see on the map what one test calls.
- **S45** — the percent of a type is the part of all of the functions that its tests run, not the part of the tests.
  A function can run in two types, thus the total is above the table and not a last row — accepted by the owner.
- **S46** — the dialog of the test coverage names the test files, closed first: it changes the rule of S45 that it
  names no file — accepted by the owner. The names are text: the selected test of S43b does not return.
- **S47** — the panel has two lists in place of one: the files that only the feature includes, and the other files that
  it uses. It changes the decision of S09, that the panel counts all of the files that a feature touches — accepted by
  the owner. `modules` of the map stays: the marks of the changes and the violet light need the shared files.
- **S47** — only a direct call from other code shares a file. A call that the page follows through `repeat` nodes gives
  no own file to a feature that another feature calls — accepted by the owner.
- **S47 (qa)** — a file with only functions without code (`isAbstract`: an interface) is not a file of only one feature:
  other code can implement it, and the map does not show the implementation — accepted by the owner.
- **S40b (qa)** — `const save = (() => run())` is a function of its own, as without the parentheses: its calls
  move below it in the tree of the calls. A function of a class expression has the prefix of its holder
  (`Worker.run`, before `run`): an entry of the feature file with the old name finds no node. The two changes
  are only for code of this form, and this repo and `cc_api` have none — accepted by the owner.
- **S48** — the page has one measure of the tests: the part of the functions that the tests run, for the map and for
  each feature. A feature counts its full branch with the features below it, without the shared code of a `repeat`
  node. Thus an open group and a closed group show the same percent — accepted by the owner.
- **S48** — the meter has the muted color of the text: green, blue, amber, violet and turquoise are marks of the changes
  and of the agents — accepted by the owner.
- **S48** — the panel tells the coverage of the branch, but lists only the tests that call the own functions: a feature
  can have coverage and no test of its own — accepted by the owner.
- **S48** — at 480 px or less, the button of the header has no meter: the button keeps its place in the line of the
  search (S44). Revisit if the header gets a different layout on a phone.
- **S49** — the owner rejected the percent of S48: a feature shows the number of its tests, not a percent. The meter
  and the percent of each feature go away; the header keeps «Test coverage · 64%» of S44 — accepted by the owner.
- **S49** — the sign of the tests is «☑» (U+2611 with U+FE0E: a text sign, not an emoji), in the neutral color. It
  replaces «🧪» on the tags, in «Classic» and in the legend — accepted by the owner.
- **S49** — a feature counts the test files that call functions of the feature and of the features below it, each file
  one time: an open group and a closed group show the same number, without «· N below» — accepted by the owner.
- **S49** — a module is a file (S47). The panel shows the number of the test files that call the functions of each file
  themselves. A shared file can thus have more tests than the feature — accepted by the owner.
- **S50a** — «which changes» are the changed lines of `git diff`, with the line of git above each part. The map has the
  first line of a function, but not its last line: thus no list of the changed functions, and a shared file shows all
  of its changes — accepted by the owner. Revisit when the map gets the last line of each function.
- **S50a** — a marked feature keeps `changedSince`: the commit of the earlier map when its mark starts. The changes go
  from the last view of the user, not from the last update. A mark from before S50 has none: its files show without
  lines until the review — accepted by the owner.
- **S50a** — the map keeps no lines: the server runs `git diff` for each request, one run for each file, synchronous.
  Revisit if a feature with many changed files makes the request slow.
- **S50a** — the reader of git stays in `update-code-map/read-git-state.ts`, with the other reads of git. The entry
  point gives it to `readFeatureChanges` of `review-feature-changes` (`FileChangesReader`): no second runner of git.
- **S50b** — the changed lines are in a dialog, not in the panel: the panel is 380 px wide, and a diff needs the width
  of the screen. The dialog has the form of «Test coverage» (the dialog of the browser) — accepted by the owner.
- **S50b** — a marked feature without changed files (no list, or an empty list) has no button «Show the changes».
- **fix (S50)** — a mark without the commit of the last view (a mark from before S50), or with a commit that git does
  not know, shows the last commit of each file with its lines: «Last commit of the file: e45559b · …». This replaces
  «files without lines until the review» of S50a and S50b: the owner clicked 69 such marks and saw no change in the
  code.
- **S50b** — the dialog is in the panel, which is a live region (`aria-live="polite"`). The dialog has
  `aria-live="off"`: a screen reader reads only its status lines (`role="status"`), not each changed line.
- **S51** — the reason of a module comes from the calls of the map, not from the imports: «its code» (the branch of the
  feature without the features below it), «calls» (the shared code behind a `repeat` node, or a function without code)
  and «through» (the features just below it). The page finds it only for the selected feature.
- **S52** — the mark `changed` is by function: only a feature whose own function changed (without the features below
  it) gets it. A caller of a changed function and a parent of a changed feature get no mark. This replaces the rule by
  file of S21 for a map with `endLine`.
- **S52** — each update finds the changes again from `changedSince` of each mark, not from the earlier map: thus a
  mark without a changed function goes away, and the 29 marks of the rule by file become marks by function.
- **S52** — a change of only the top-level code of a file (a constant, a type, an import) counts for each function
  of the file: the engine does not know which functions use a constant. Revisit when the map knows the uses of the
  constants.
- **S53** — the changed code is in a panel at the right of the map that opens with the selection, not in a dialog
  behind a button: the owner wants to see the code at once. It replaces the dialog of S50b.
- **S53** — the colors of the code come from `prism-react-renderer` 2.4.1 (React elements, no `innerHTML`; the themes
  `vsLight` and `vsDark` of VS Code, as Cursor). A diff has one column with the old and the new line numbers, not two
  columns side by side. Revisit if the owner wants two columns.
- **fix (S53)** — the server gives each HTML page with `Cache-Control: no-cache`: the owner saw the old page of S50
  with the new answer of S53 («expected array, received undefined» at `files`). The built scripts keep their cache:
  their names change with their code.
- **S53** — «Affected» are the features that call a changed function: a `repeat` node of the function, or the
  caller of its expanded node, in another feature. The features of the groups are not in it.
- **S54** — the panel «Changes» does not open with the selection: only a feature with its own mark `changed` has it, and
  the user opens it with «Show the changes». It replaces the decision of S53 «at once». A new feature and a feature
  with only changed features below it have no panel. Revisit if the owner wants them.
- **S55** — «Feature tree» is the metro map of S37a, and it is the default theme. The cards of S29b went away: the owner
  does not support them. This replaces the decisions of S29 «Classic is the default theme», «Feature tree draws only
  the lines from a parent feature to its child features» and «without a stored choice, the page shows Classic», the
  decisions of S29b about the cards and their tags, and the name «Experimental» of S37. A stored choice still wins,
  and the stored values `experimental` and `feature-tree` give «Feature tree».
- **S57a** — the feature of a call has one rule, `findCallFeature` of `code-map-contract`: a `repeat` or a `recursion`
  node has its own feature, and an expanded node has the feature of its caller. The report of the impact and the
  panel «Changes» use it, thus they cannot disagree. The report also reads `unreached`: a caller there has no feature.
- **S60a** — the hook takes the edited lines from `tool_response.structuredPatch` of Claude Code, which the
  documentation of the hooks does not tell: the lines of this edit only, also for a `Write`. Without the patch, the
  hook gives no output. Revisit if: Claude Code stops to give `structuredPatch` to the hook.

- **The loop (2026-12-04, the owner)** — a review of a card and the QA fix only a critical finding: a bug on the
  main path of the stage, a wrong assumption about the code that breaks the card, a data loss, a security problem,
  or a red gate. Each other true finding goes to `## Later` with the recommended change. An agent runs
  `scripts/gate.sh` one time only, through the pre-commit hook, and never waits in a loop.
- **One review for each stage (2026-12-07, the owner; solo 0.16.0)** — no review of the card before «go»: the card,
  then «go». Codex reviews the commits of the stage one time, after the build, and the QA fixes only a critical
  finding. A finding that `## Later` already holds gets no second line. The reason: two reviews of one design found
  the same edge cases two times (S62b–S62d: 5 Codex runs, 31 findings, 1 fix in the QA).

- **S61a** — a third shared folder `src/agent-tool-calls/` holds the parse of the commands of an agent
  (`find-search-commands.ts`), without `index.ts` — the watch of the searches, the meter (S61b–S61d) and the search
  hook (S63) need it, and a feature does not import a file inside another feature. Its rule in
  `tests/architecture.test.ts`: only `code-map-contract` and the modules of Node.

- **S61b** — a task of the meter is one prompt of the user with the API calls up to the next prompt. The reader of
  Claude Code finds a prompt with rules from the real logs: a message of the harness has `isMeta`,
  `isCompactSummary`, or a known start of its text. Revisit if: Claude Code writes a new kind of message of the
  harness as a user record: then the number of the tasks grows with no sign.

- **S61c** — the meter counts a read of the history of git (`git diff`, `git log`, `git show`, `git status`,
  `git blame`) as a read of the code, and its unit of cost is the price of one input token, with the same price ratios
  for each model. The baseline of the agent context plan counts the same, and S61d compares the new tasks with it.
  Revisit if: a model has other price ratios, or the report must show dollars.
- **S61d** — the meter reads the text of a report of `edit-hook` (the format of S57b) with its own reader
  (`read-impact-report.ts`), without an import of `report-function-impact`: the meter reads old logs, and a feature
  imports only the `index.ts` of another feature. A change of the format of `formatFunctionImpact` thus needs a change
  of the reader too. Revisit if: the report gets a second format, or a JSON part for the agents.
- **S66** — `setup` writes the settings again with `JSON.stringify` and the indentation and the line ends of the file,
  not with an edit of the text: a file that Claude Code or `JSON.stringify` wrote stays byte for byte after
  `setup --remove`, but a file with another format (an inline list, comments) gets the format of `JSON.stringify`. The
  hooks of antatlas are only in `hooks.PostToolUse`. Revisit if: a user keeps the settings in another format.
- **S67b** — the owner takes «Agent context» into the work now, before the meter (it becomes S67c), and accepted the
  proposal of Claude: a panel at the right of the map, opened from a header button, in the two themes; one block for
  each send of AntAtlas to the agent (the repo card at the start of a session, the feature card on «Copy for the
  agent», the reports after an edit and after a search); for each one the exact text, the form (`additionalContext`
  of the hook), the size in bytes and ≈ tokens, «When» from the matcher of the installed hook, and the status of the
  hook with the command `setup`; the repo card updates live on the events of the code; one line tells that only
  Claude Code runs the hooks; the route `GET /api/agent-context`, which the entry point gives to the server. The
  reports after an edit and after a search have no preview: their text depends on the edit or the search. Revisit
  if: the owner wants the history of the real sends from the session logs (what each session got, and when): a
  stage after S67b, or `## Later`.
- **S68a–S68f** — the owner accepted the plan of Claude (2026-12-07): the card of the task goes to the agent with each
  prompt of the user, with no manual step. The card is the card of the feature of S62 with new parts (S68a), for 1–3
  features, at most 8,192 bytes. A name in the prompt selects the feature first; else `claude-haiku-5-5` selects it,
  with a time limit of 15 s. The hook `UserPromptSubmit` gives the card (S68c). The board shows the cards that went
  and a preview of the card for a typed task, in a separate panel «Task cards» (S68d). Then the meter (S68e) and the
  subagents (S68f). The map has no imports: the calls give the links between the files. Revisit if: the meter of
  S68e shows no fewer search-only calls before the first edit than the median of 6.5 since 2026-12-05.
- **S69** — the owner decided (2026-12-07): `CLAUDE.md` holds only the commands and the rules. It does not describe a
  file, a function or a stage: each line goes into each session and each subagent, and the map describes the code. A
  stage card does not ask for «`CLAUDE.md` up to date». A new CLI command gets one line. The plugin `sdd` is off in
  this repo. Revisit if: an agent of this repo fails a task because `CLAUDE.md` has no rule for it. Then add the
  rule, not a description.

## Later

- (review of S60b) S66: when an agent enters a worktree, `CLAUDE_PROJECT_DIR` stays at the main checkout, and the
  hook gives no output for the files of the worktree. — The hook finds the repo from `cwd` of its input.

- After S68, the engine of the agent context (`~/Obsidian/AntAtlas Product/AntAtlas Agent Context Plan.md`). The card
  without a click of a person is S68a–S68f now (2026-12-07):
  - The offline replay of the stages for the resolver (§8 of the vault plan).
  - The signatures of the functions and the lines of the calls on the map.
  - An index of the strings: the texts of the interface, the routes, the events and the error messages, each with its
    function.
  - The hooks of Codex. MCP for the agents without hooks.
  - The agent writes what it found into the feature file, as `inferred`, with the review mark of S21.
  - Embeddings: only when the replay shows that the resolver picks a wrong feature.
- After S55: remove the theme «Classic». The owner keeps it for now (2026-12-03). Only «Classic» shows the order of
  the calls between the functions of a feature, and the list of the functions of `unreached`. The panel «Changes»,
  the panel of the feature and the stations show the rest. «Classic» costs `elkjs` (1.65 MB of the 2.2 MB bundle),
  about 1000 lines of code and 900 lines of tests. Each stage of the page did its work two times (S30, S31b, S38, S39a,
  S49). The AI agent reads `.antatlas/map.json` and `check`, not the page. The recommendation, in two stages:
  1. The card «Not reached» opens a panel with the folders, the files and the functions of `unreached`. The panel of
     a feature shows its own functions in the order of the calls, with `file:line`.
  2. Remove «Classic», the switch «Theme», the button «Show the code» and `elkjs`.
  Open: does a person need the order of the calls? If not, the list of the functions goes away from stage 1.
- After S54: an open page keeps its old scripts after a new build of the page: the owner saw the panel «Changes» of
  S53 after the commit of S54. The page can tell that a new version of the page exists, and ask for a reload.
- S47: the engine has no imports of constants. A file stays «only in this feature» when other code takes only a constant
  from it (`SIDES_NEXT_FIRST` of `place-feature-tooltip.ts`).
- S47: a call through a table (`LOG_READERS[agent](line)`) is not a call of the map. «Live agent searches» runs the
  readers of the logs, but their files are in «Agent log search readers».
- S44: the measured coverage from `coverage/lcov.info` of the analysed repo, when the file exists. Only a run of the
  tests makes it, thus it can be older than the code.
- qa of S44: only the assertions of `expect` tell a name from a call. `assert.ok(save)` of `node:assert` still gives
  `save` to the test, and a matcher of a project (`expect.extend`) that runs its value gives none.
- S42a: a test of a function that a call makes (`const findEntry = createFinder()`) does not point to it: the
  engine has no function with this name. The tests of `findTypeScriptEntryFiles` show only `isProjectFile`.

- S39b: the folder `watch-agent-searches`, `SearchCommand` and `findSearchCommands` hold the reads too. A
  rename (for example `watch-agent-activity`) is a stage of its own.
- S39b: a path with `$` of the tools `Read` and `Grep` (`routes/$id.tsx`) gives no light: the reader takes it
  as a variable of the shell. `awk`, `nl`, `less` and `bat` are not reads.

- S35: 4 features stay on a load without code: each function of their modules is a feature already
  («Build the map of calls», «Naming rules and text limits», «Prepare the sub-feature check») or the
  module has no function («Code map engine»). `check` marks them. A rule can remove such an entry,
  or put the features of its module below it.
- S34: the rest of a large feature gives many small sub-features. «Interactive map page» has 40
  sub-features after S34, and about one half of them has 1 function («Make the map title», «Close
  the panel with Escape»). A rule for the size of a sub-feature (for example 3 functions or more)
  can stop them.
- The entry calls the commands through names of different forms (`runNamer`, `startServer`), and
  it calls `findTarget` of the engine itself. Thus the top of the map mixes the engine and the
  commands. Give the commands one form of name (for example `serveCommand`, `nameCommand`).
- An LSP adapter: one adapter for each language that has a language server (`gopls`,
  `rust-analyzer`, `pyright`). It gives an exact tree when the server is on the machine.
- A tree-sitter adapter: an approximate tree (calls found by name) for a language without a
  language server. Mark its nodes as guessed.
- A call through an interface (`deps.loadMap()`) is a leaf now. Find the function that the caller
  gives for it (for example, `loadMap` in `startServer`).
- A large tree is hard to read (`cc_api`: 198 nodes, about 100 leaves in a row). Let the user
  find a function by name. (The collapse is S06. The search for a feature is in S05.)
- Better names for the features: the path of a route (`router.use('/user', …)`) in an adapter of
  a framework, or names from an LLM.
- `.antatlas/features.json`: tell the user about an entry that matches no node, or that matches two
  nodes without `line`. Let an entry remove a guessed feature.
- An adapter of the namer on `@anthropic-ai/sdk` (`ANTHROPIC_API_KEY`), for a user without Claude
  Code.
- An option of `antatlas-viz name` that gives new names in place of the names from an earlier run.
  Now the user removes the entries from the feature file.
- The search for a feature finds the names and the node names only. Let it find a word of the
  description too.
- The installation of antatlas-visualizer and the place of its data. The owner removed this stage
  on 2026-11-27, before it started; the S11 of the table is a different stage. Two facts from a
  test run: Node 26 does not strip the types of a file below `node_modules`, and `tsc` with
  `rewriteRelativeImportExtensions` makes the JavaScript.
- The namer gives the model the files of a group without the shared code that the group runs.
  After S15a, each feature of the map has its `modules`. Let the namer use them.
- The test fixtures build nodes with nouns (`node('n1')`, `tree()`, `file('a.js')`). S12 kept
  them: they read as test data, not as logic.
- The load of a module is at the start of the children, and its parts are at the end (the order of
  the code). Thus the view of a selected feature fits a wide part of the tree. Put the parts next to
  the feature node in the layout.
- A feature is not found when the load of its module is not in the tree: a module without
  top-level code that runs. Find the features in the calls into the modules too. S23a:
  `watch-code-changes` imports only `node:` modules, thus only an entry of the feature file gives
  it a box.
- The observer of S23a does not watch the refs of git in the `reftable` format
  (`.git/reftable/`).
- S23b: a save of any project file during the namer stops the write of all of its texts
  (`isCodeAtCommit` in `update-map.ts`). The run of S23b saw it: a save of `src/log.ts` stopped
  the new description of «Count down». Check only the modules of the described features.
- The code of a library module (for example, `buildMap` of the engine) is in the branch of the first
  feature that calls it (the namer). Another feature gets a `repeat` node.
- The guessed name `update-code-map` of the new feature: `antatlas-viz name` gives it a name and a
  description.
- A periodic check of the target branch (S19 removed it for now): the server runs
  `git fetch origin main` at an interval, compares `origin/main` with the commit of
  `.antatlas/map.json`, and runs `build` when the working tree is clean and on `main`. The page
  asks the server for a new map at an interval.
- The problem of the namer shows on the page only one time, after OK. After a reload, the page
  does not tell that a feature has no current description, and the page cannot start the namer
  when the map is current.
- A new feature with a description in the feature file gets `isStale` when its file is new in the
  commit (S21 run: «Audit»). The rule of S19b keeps a new description current only for a feature
  of the earlier map.
- The marks `change` of S21: a box of a collapsed branch that tells the number of the marks below
  it. (S33 made the button that marks all of the features as reviewed.)
- S50: the uncommitted edits («✎ edited») have no changed lines. The panel lists only their files.
- S52: a change in code that is in no feature (the path above the features) marks no feature now.
- S50: after «Mark as viewed» (in the panel or in the dialog «Changes in …»), the line of the mark goes away, and the
  focus goes to the page. The focus can go to the name of the feature in the panel.
- qa of S25: a feature that starts to run a file that a commit after its last review added, but
  that the commit of the update did not change, shows that file without color. Green needs the
  commit of the last review of each feature: then the tool can ask git whether the file existed
  at that commit.
- S27: a fuzzy search in the feature list, as in the quick open of an editor: `lgnem` finds «Log
  in with email and password».
- S26: tests of the order of the requests of `useStoredMap`: the first load after a newer map, a
  newer request that fails, a check during an update. They need `jsdom` and
  `@testing-library/react`.
- S28b: the server finds the target for each request of the status, and the search for
  `index.html` reads all of the folders of the repo. A large repo can make the status slow: keep
  the list of the pages until the observer tells a change of a folder.
- S28b: a map of the page alone (`--entry src/show-code-map/web-page/main.tsx`) has 6 false
  guessed features: the calls `findOpenedNodes`, `findEditedFeatures`, `findMapDifference` and more
  in `App` share the word `find`. The rule of the groups can skip a group of the functions of one
  caller that share only a verb.
- S29: «Feature tree» can show the relations between the features that use the same files, for
  example as dashed lines, without the files that each feature uses.
- S29: one theme for all of the ports of the tool: a setting that the server keeps.
- S31a: Codex writes the record of a command about 3 s after its end (the real run). Thus the
  light of a search of Codex comes later than the light of a search of Claude Code.
- S31a: the reader does not know the value of a variable or of `~` in a shell command. A search in
  `$dir` or after `cd "$dir"` gives no light, also when it is in the repo.
- S31b: Claude Code writes the result of a background command (`run_in_background`) at once, and
  writes the results of the calls of one message after the last call. Then the end of a search in
  the log is not the end of the command.
- S31b: at 375 px the line of the last search covers the first line of the list of «Feature tree».
- S31: the logs tell the time of a search command, not the time of each file. Only a trace of the
  system (`fs_usage` on macOS, with `sudo`) tells when a process reads each file.
- S40b: the list of the functions does not read `.gitignore`. A folder with built code and another name
  (`coverage/`, `out/`) gives its functions to `unreached`.
- S40b: a function in a call has no name for the engine: a React component in `memo(() => …)` or
  `forwardRef(() => …)`, and a callback with a name (`list.map(function save() {})`). Its code is in the
  function that holds it.
- S32: two helper functions of one caller that share a verb are a group of guessed actions. The
  first run of S32 had `formatGroupProgress` and a new `formatTextTitle` in `runNamer`: the namer
  named them «Show progress of each group» and «Show title of a new text». S32 kept the title in
  the loop and did not keep these two entries.
- S32: a new feature with a description gets `isStale` when a file of its modules changed in the
  commit of the update, also when the description is for the new code. The run of S32 saw it on
  «Find large features to split»: the next namer gave it a new text.
- S32: the sub-features of a split are «● new» until the user marks them as viewed, also when
  their code did not change (the rule of S21 for a feature that the earlier map does not have).
- The fix of the violet light after S33: the page does not use the field `folders` of an event of
  `GET /api/agent-searches/events` now. Remove the field from the contract and the server, or show
  the folders in the line of the last search.
- qa of S32: a large feature that the model cannot split (its modules are shared code) stays in
  `findFeaturesToSplit`. Thus each update of the map starts the namer for it. The namer sends no
  request, but the update builds the map two more times. The rule of `findGroupsToSplit` is in the
  namer, and `update-code-map` cannot import it.
- S38, audit: a tooltip for the boxes of the code (the name, the file, the feature): in the first view of
  «Classic», 14 of 21 visible boxes have none.
- S38, audit: a tap on a box of «Classic» at 375 px shows no tooltip and no panel (not verified).
- S38, audit: the search does not read the descriptions: «uncommitted changes» gives «No match», and the
  tooltip of «Read the map status» has these words.
- S59: `impact` on a file that git removed after the commit of the map tells «lines … are in no function of the map:
  new code or top-level code». A line «<file> is removed since the map» tells it better. The QA of S59 (Codex) found
  it too. The fix changes the contract `readDiffParts` of the plan (S59, also `makeFeatureCard` of S62): it also gives
  the removal that git tells.
- (qa of S60a) An `Edit` that removes a whole function gives no report: the agent does not get the callers of the
  removed function, and their code breaks. — Read the removed lines in `tool_response.originalFile`: shift the
  functions of the map to that text with a diff from the commit of the map, and report the removed function.
- (qa of S61b) Two repo paths that differ only in a character that is not a letter or a digit (`/work/a_b` and
  `/work/a-b`) have one log folder of Claude Code: the meter then counts the prompts and the tool calls of the other
  repo. — Keep a session only when the `cwd` of its first record is the repo path or a folder in it; add a test with
  two sessions of the two paths in one folder.
- (qa of S61b) A log that Claude Code removes between the list of the files and the read (the clean-up of old logs)
  stops `readClaudeCodeSessions` with `ENOENT`, and the meter gets no session. — In `index.ts`, skip a file that
  `readFileSync` cannot find (only `ENOENT`), and read the other logs; add a test.
- (qa of S61b) `UsageSchema` of `read-claude-code-session.ts` accepts negative and fractional token counts: the cost
  estimate of S61c is then wrong. — Use `z.number().int().nonnegative()` for each token count (a line with a bad
  count gives nothing, as a line that the reader cannot parse); add tests for the two counts.

- (review of S61c) A `Bash` command with a search and a test run (`rg x && npm test`) is now a test-run call, and
  also a part of a search-only call. — A tool call with a test run is never a search: the API call is a test-run call
  only.
- (review of S61c) The baseline line «Tests, lint, build: 19%» counts more commands than the test runs of S61c. —
  Count `npm run lint`, `npm run build`, `tsc` and `biome` too, in a group «tests, lint, build».
- (review of S61c) A period without an API call can give `NaN` in the shares of the report. — Print one line «No API
  call in the period.». (qa of S61d) `meter --compare <date>` with a date before the first log gives it in the block
  «Before»: `NaN%` in each of the 8 shares.
- (review of S61c) The shared parser of the options of the CLI accepts each option for each command (`check --file x`
  too). — Give each command its list of options; an option of another command is a usage error.
- (review of S61c) The report does not show the size of the context. — Add the mean and the maximum context of an API
  call (input + cache read + cache write), as in the baseline (208k).
- (qa of S61c) The rule of a test run finds `npm test` at any place in the text of a `Bash` command: `echo "npm test"`
  and `grep "npm test" CLAUDE.md` are test-run calls. — Find the program and its arguments in each command of the
  shell text (the parts between `&&`, `||`, `;` and `|`), not in the full text; add a test for `echo "npm test"`.
  (qa of S61d) `isFullTestRun` of `count-task-work.ts` splits the text at `;`, `|` and a line break also in quoted
  text and in a here-document: a line `npm test` in a here-document is a full test run. — Use the shell parser of
  `find-search-commands.ts` for the two rules.

- (review of S61d) A log of a subagent has the `sessionId` of its parent session. — Give the session of a subagent
  the id `<session id>/<agent id>`.
- (review of S61d) A report that the limit of 2,048 bytes cuts after the line `tests N:` gives `hasTests` without a
  test file. — Set `hasTests` only when the report has a line of a test file.
- (review of S61d) A test run with a filter (`-t`, `--project`) and without a path counts as a full test run. — Read
  the arguments of the command: a filter makes it a part run. (qa of S61d) The value of an option in the next word
  is not a path: `vitest run --reporter dot` is a full test run, but the meter does not count it. — Read each option
  with its value before the check for a path.
- (qa of S61d) A search for a reported name with a regex word boundary before the name (`rg '\bsave\b'`) is not a
  search for `save`: the `b` of `\b` is a character of a name. The logs of this repo have 6 such commands in 576
  `grep` and `rg` commands. — In `hasWord` of `count-task-work.ts`, a letter after a `\` is not a part of the name;
  add a test for `\bsave\b`.
- (qa of S61d) A `meter` output into a pipe that closes early (`meter … | head -3`) can stop with an `EPIPE` stack
  trace from `exitAfterOutput` of `bin/antatlas-viz.ts`. 3 runs of the QA did not show it again: it depends on the
  time. — Ignore the error `EPIPE` of `stdout` in `exitAfterOutput`, and exit with the code of the command.
- (qa of S62a) `scripts/gate.sh`: when a check exits and its child process keeps the output pipe open, the timer of
  `run_with_limit` stops, and `$(…)` waits for the child without a limit: the gate can hang. The QA run: a limit of
  2 s, and the gate waited 8 s for a background `sleep 8`. — Keep the timer until the output pipe closes (perl reads
  the output of the check itself), and stop the process group at the limit. Change `templates/gate.sh` of the solo
  skill first, then this file.
- (qa of S62a) `scripts/gate.sh`: `SOLO_GATE_LIMIT=0`, or a value that is not a number, gives `alarm 0`: the checks
  run without a time limit. — Refuse a value that is not a positive integer before the first check.
- (qa of S62a) `.claude/hooks/wait-guard.sh`: the rule of a heredoc also removes the rest of its first line:
  `cat <<EOF; sleep 40` passes. — Remove only the body and the last line of the heredoc, and keep the commands of the
  first line. The hook is an exact copy of `templates/wait-guard.sh` of solo 0.15.0: change the template first, then
  copy it.
- (qa of S62a) `.claude/hooks/wait-guard.sh`: the hook removes the texts in quotes before it reads the durations:
  `sleep "31"` passes. — Read a number in quotes as the duration of a `sleep`.
- (qa of S62a) `.claude/hooks/wait-guard.sh`: the hook denies `echo sleep 60`: it finds `sleep` at each place, also in
  the arguments of another command. — Find `sleep` only at the start of a command, and the words of a loop only in the
  syntax of the shell.
- (review of S62b) `listFunctionsByFile` skips a function without `endLine` (a map from before S52): the card does
  not find its current lines. — Find the nodes by key in the index of the tree, and show only the first line of a
  function without `endLine`.
- (review of S62b) A long path can use the budget of 8 KB before the own functions, and the last cut can leave a head
  without its first item. — Limit the length of the path, keep space for the own functions, and cut at the boundary
  of a section.
- (review of S62b) A mark without `changedFunctions` (the rule by file) gives «0 changed functions». — Show the mark
  without a count, and test it.
- (qa of S62b) `toOneLineValue` cuts a file path of more than 100 characters, in the card and in the report of an
  edit: the agent cannot open the cut path. No path of this repo has more than 90 characters. — Give the file paths a
  larger limit (for example 300 characters), and test a path of 150 characters.
- (qa of S62b) `cutToByteLimit` of `format-feature-card.ts` is a copy of the one of `format-function-impact.ts` with
  another limit: a fix of the rule needs two edits. — Move it into `src/code-map-contract/to-one-line-value.ts` as
  `cutToByteLimit(lines, maxBytes)`, and use it in the two features.
- (qa of S62c) `card` writes the card with `process.stdout.write`: a reader that closes the pipe before the write
  (for example `| true`) gives an `EPIPE` stack trace and the exit code 1. `| head -1` has no error: the card is one
  write of at most 8 KB. — Stop at `EPIPE` on stdout without the stack trace, and test it with a closed pipe.
- (qa of S62c) `impact`, `check`, `build`, `name`, `meter` and the start of the server print the error message without
  `replaceControlCharacters` of `bin/antatlas-viz.ts`: a value of the map, a part of the bad JSON or a file name can
  send an escape sequence of the terminal to stderr. — Give each printed error message to `replaceControlCharacters`.
  The value of `--repo` in the usage error `not a directory: <path>` too.
- (review of S62d) A new build at the same commit and entry files can give another feature to an id. — Check that the
  id still names the selected feature (the review and the changes have the same rule).
- (review of S62d) `App.tsx` keeps the same `FeaturePanel` when the selection changes: «Copied» of an earlier click
  can show on another feature. — Tie the state of the copy to the feature of the click, and stop its timers on a new
  selection or a close.
- (build of S62d) At 375 px, the panel has at most 50% of the height and scrolls: the line «Cannot copy: …» comes
  below the buttons, and it can be below the visible part of the panel. — Scroll the line into the view, or show the
  problem on the button.
- (qa of S62d) A copy that waits for its card writes the clipboard also after a close of the panel. A close, a new
  selection and a click on «Copy for the agent» in the time of the request can give the earlier card last. In one
  panel, the button is disabled during the request. — Stop the request and the write of a copy on a close of the
  panel or a new selection (an `AbortController`), and test it.
- (qa of S62d) `GET /api/features/card` and `GET /api/features/changes` send each entry file in the query. With some
  hundreds of entry files, the request line is more than 16 KB: Node answers 431, and the copy and the changes fail.
  This repo has 2 entry files. — Send a short version of the shown map (for example a hash of the commit and the entry
  files) in the query, and test a map with 500 entry files.
- (qa of S62d) `makeShownFeatureCard` repeats the steps of `makeFeatureCard` (`collectFeatureCard`, `findCurrentLines`,
  `formatFeatureCard`): its file cannot import `index.ts`. A test compares the two texts on one map. — Move
  `makeFeatureCard` into its own file, and call it from `makeShownFeatureCard` and from `index.ts`.
- (qa of S62e) `formatCardComparison` rounds the cost of each task before it calculates the median. Two groups with
  different medians can then show the same value. — Calculate the median from the original costs, and round only the
  shown median.
- (qa of S63a) `isPathInRepo` of `bin/antatlas-viz.ts` removes `..` before it resolves the symbolic links: with
  `link` to a folder outside the repo, `grep -rn save link/..` passes the check of the repo. — Resolve the links
  of each part of the path before each `..`, and test a link to a folder outside the repo.
- (qa of S63a) The search hook takes a glob of Bash as a plain path: `grep -rn save link*` passes the check of the
  repo when the glob finds a link to a folder outside the repo. — Refuse a path with a glob character that has no
  quotes; `findSearchCommands` must then keep the quotes of each word.
- (qa of S63a) `findSearchCommands` removes the path of an input redirection: `rg save < /tmp/input` gives a report
  of the repo. — Keep the paths of the input redirections, and check them as the paths of the search.
- (qa of S63a) `findSearchCommands` keeps only the first pattern: `rg -e save -e load src` reports only `save`. —
  Keep each pattern of `-e` (and of `--regexp`), and check each one as a plain identifier.
- (qa of S63a) The search hook takes `"$symbol"` and `$x` as a function name, but Bash expands them (`'$x'` is a real
  name). — Keep the quotes of each word in `findSearchCommands`, and refuse a pattern that Bash expands.
- (qa of S63b) The description of «Live project target search» in `.antatlas/features.json` says that the code watch
  uses the current target, but the watcher uses the language of the server start. — Tell that the status and the
  update find the target again, and that the watcher uses the language of the start.
- (qa of S63b) The descriptions of the meter in `.antatlas/features.json` do not tell the count of the reports of
  `search-hook`. — Add the line `Search hook reports: N (tasks with a report: M)` to the description.
- (qa of S64) `findTests` does not record a load of a module as a test link (S42a). Thus a function that only the
  top-level code of a module calls shows `tests: none`, also when a test imports that module. — In `find-tests.ts`,
  record the node of the load of the module (a `file` node) for a test that imports it; `findCallerTests` then finds
  the test through the top-level code. Add a test on a map that `buildMap` makes from a fixture, and check that
  `countCoveredFunctions` and the tags of the page do not change.
- (qa of S65) A test file whose path starts with `-` becomes an option of the runner in the line `run:`, also in
  quotes. — Put `./` before such a path in `findTestCommand`, and add a test for it.
- (qa of S65) The command of `run:` has paths from the repo root, so it fails when the agent is in another folder. —
  Start the command with `cd <the repo root> &&`, or tell the folder in the report.
- (qa of S65) `findScriptRunner` finds a runner name anywhere in `scripts.test` (an argument, a quoted text), and it
  checks `vitest` first: `jest --ignore vitest` selects Vitest. — Read the program of each command of the script, not
  each word, and add tests for a runner name in an argument and in quotes.
- (qa of S65) A `scripts.test` with another runner (`mocha`) and `vitest` in the dependencies gives a Vitest command.
  — Use the names of the dependencies only when the script does not start a runner (no script, or `npm run …`).
- (qa of S66) `findAgentHookKind` searches the full command: a tool path with a space and the word `edit-hook` gives
  the wrong kind, and a command of another tool with `antatlas-viz.ts edit-hook` in an argument matches. — Read the
  words of the command: the program `node`, a script path that ends with `antatlas-viz.ts`, then the kind.
- (qa of S66) When `.claude/settings.json` gets a hook of antatlas after `setup`, the local hook of the same kind stays,
  and the two hooks run. — Remove the local hook of a kind that the shared settings have, and tell it in the output.
- (qa of S66) `setup`, then `setup --remove`, removes a `PostToolUse: []` or a `hooks: {}` that was in the file before,
  and can remove the file. Since S67a, the same for a `SessionStart: []`. — Remove a container only when it has no
  other key and `setup` made it (compare with the text before `setup`, or keep a mark).
- (qa of S67a) A `session-hook` in `.claude/settings.json` with the matcher `startup` only stops `setup`: the local
  hook for `clear` and `compact` is not added. `listAgentHookKinds` does not read the matcher. — Compare the sources of
  the shared matcher with `startup|clear|compact`, and add a local hook only for the sources that it does not have.
- (qa of S67a) `readUncommittedFiles` gives `[]` when `git rev-parse HEAD` fails for another reason than an unborn
  branch: the card then tells 0 uncommitted files, but git did not check the working tree. — Use only
  `readChangedFiles` (`git status` also works on an unborn branch), so that a failure gives `undefined` and no card.
- (qa of S67a) The last line of the card puts a control character of the real path of the tool or of the repo as a
  space: the command can open another path. — Quote such a path with `$'…'` and escapes, and keep the command on one
  line.
- (qa of S67b) `findHooksInSettingsFiles` counts a hook of antatlas under another event than its own (a
  `session-hook` under `PostToolUse`) as on, but the hook refuses that event. — Count a hook only when its event is
  the event of its kind (`HOOK_EVENTS`).
- (qa of S67b) When the shared and the local settings both have a hook of one kind, the panel «Agent context» tells
  «When» only from the first matcher. — Show each matcher with its settings file.
- (qa of S67b) A `session-hook` with the matcher `*`, empty or with `resume` makes the panel say that the agent gets
  the card on resume, but `readClaudeCodeSessionStart` refuses `resume`. — Describe only the sources that the matcher
  and the hook both accept (`startup`, `clear`, `compact`).
- (qa of S67b) The command `build` of the panel has no `--branch`: a server that started with `--branch` suggests the
  wrong branch. — Give the branch of the server start to `readAgentContext` and add `--branch` when it is not `main`.
- (qa of S67b) A failed live request of the feature card removes the last card of the same feature, against the plan
  («a failed live update keeps the old texts»). — Keep the loaded text of the same `cardKey` and show «Not current:
  the last update failed.».
- (qa of S67b) The panel does not load the context again when the event stream connects again, so it can miss the
  changes during the break. — Call `setVersion` in `onConnect` after the first connection.
- (qa of S67b) A settings file that is a symbolic link to a file outside the repo looks absent, so the panel tells
  «Off». — Give a problem «the file is outside the repo» for a path that exists but that `isFileInRepo` refuses.
- (qa of S67c) The cost of a repo card charges a cache write also when no API call comes after the card, and the first
  later API call gets a write and a read. The formula is the one of the plan of S67c. — Charge the write to the first
  API call after the card, a read to each later one, and no cost without an API call.
- (qa of S67c) `HookContextRecordSchema` requires `timestamp` for each attachment, so a record of `edit-hook` or
  `search-hook` without a valid time is not counted any more. The 189 real records of this repo all have the time. —
  Require the time only for a repo card, and add a test with a report without `timestamp`.
- (qa of S67c) `formatShare` shows `Infinity%` (or `NaN%`) when the sessions with a repo card have no API cost in the
  period. — Show `-` when the total is 0.
- (qa of S68a) `readLastCommits` runs `git log` without `--no-show-signature`: with `log.showSignature` on, git runs
  the program that checks the signatures, and its lines can go into the list of the last commits. — Add
  `--no-show-signature`, and test it with `log.showSignature=true`.
- (qa of S68a) `readLastCommits` gives an empty list when `rev-parse HEAD` fails for a reason other than a repo
  without a commit: the card tells `Last commits 0` and not «git cannot read the history». — Give an empty list only
  for a repo without a commit, else `undefined`.
- (qa of S68a) `readUncommittedFiles` gives an empty list when git cannot resolve HEAD, also when the working tree has
  changes: the card tells `Uncommitted files 0`. — Read `git status` without the check of HEAD, and give `undefined`
  when git cannot read it.
- (qa of S68a) A long line `Run:` (up to 20 test files) is never cut: the last cut of the card can then remove
  `Uncommitted files` and `Last commits`. — Show a short line in place of a command that does not fit, and keep the
  space for the later lists.
- (qa of S68a) `findCalledFeatures` gives a called function the feature of its expanded node, not the feature of
  `findCallFeature` for the called node: a `repeat` node whose feature is not the feature of its target gets the other
  feature. — Use `findCallFeature`, and test a `repeat` call with two different features.
- (qa of S68a) `Shared code` shows at most 10 files (`MAX_SHARED_CODE_FILES`) also when the card has space: for n59 it
  shows 10 of 12 files. — Show each file when the card fits, and use the smaller limit only in the steps of the cut.
