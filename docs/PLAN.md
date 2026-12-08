# antatlas-visualizer — plan

The owner's plan. The owner gives the details of each stage when it starts. The file keeps only the quote blocks of
the owner, the table of the stages, `## Decisions` and `## Later` (`## Decisions` → «The form of the plan»).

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

> **S68c, S68g**
>
> - **Goal** — An engine collects the necessary context for each prompt, and the agent starts the work without a
>   search.
> - **Context** — The owner tells a task, for example «change the display of a feature» or «change the test
>   coverage». The prompt goes into AntAtlas. AntAtlas finds on the map the features that the task changes and the
>   adjacent features. It makes the context from the data of the map: the description of each feature and the
>   adjacent modules that the work needs. It sends the context back to the agent. The agent does not search: it uses
>   the context and starts the work. The card of the task is always in English.
> - **Tasks**
>   1. Divide the engine into the necessary stages, in their order.
>   2. Start the development.

> **S70–S71b**
>
> - **Goal** — The theme «Classic» gets a more relevant name, and it shows the relations in the code as a metro map.
> - **Context** — The theme «Feature tree» shows the features as a metro map. The theme «Classic» shows the code
>   tree as boxes with lines between them.
> - **Tasks**
>   1. Give the button «Classic» a more relevant name, for example «Code view». Claude can propose the name.
>   2. Show the relations in the code as the stations of a metro map, in the same style as «Feature tree».

> **S72–S73**
>
> - **Goal** — The theme «Code calls» gets back the marks of a selected feature and the names of the test files.
> - **Context** — After S71b, a selected feature in «Code calls» marks only its station and the path to it. A code
>   station shows only the count of its test files. The owner accepted the proposal of Claude to fix these two
>   items (the QA of S71b, `## Later`).
> - **Tasks**
>   1. Mark the branch of a selected feature and its shared code on the metro map of «Code calls».
>   2. Show the names of the test files of a code station, not only their count.

> **S74a–S74b**
>
> - **Goal** — The page shows how the modules of the code connect to each other.
> - **Context** — The page has the themes «Feature tree» and «Code calls».
> - **Tasks**
>   1. Add a third theme «Code connections»: the connections between the modules.
>   2. Show it as the third tab of the theme switch.

> **S74c**
>
> - **Goal** — The theme «Code connections» is clear for all users.
> - **Context** — The owner looked at the map of S74b: it has too many colors and it is confused. The owner asked
>   Claude to think deeply and propose a better way to show the connections. The owner accepted the proposal of
>   Claude (`## Decisions` → S74c).
> - **Tasks**
>   1. Show the connections between the modules in a form that is clear for all users.

Progress (2026-12-08): 110 of 110 stages are done, 0 are open.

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
| S68b | The selection: from the text of a task to the card of the task, and the command `context` | — | done |
| S68c | The hook before each prompt of the user: `prompt-hook` | — | done |
| S68g | The adjacent features in the card of the task: the parent feature, the callers and the called features | — | done |
| S68d | The board: the panel «Task cards» with «Sent» and «Preview» (the owner removed the panel in ux 79fc1dc; «Agent context» shows the sent cards) | — | done |
| S68e | The meter: the tasks with the card of the task | — | done |
| S68f | The card of the task for a subagent | — | done |
| S69 | Cut the start context: `CLAUDE.md` with only the commands and the rules, and the plugin `sdd` off in this repo | — | done |
| S70 | A more relevant name for the theme «Classic» | Claude proposes | done |
| S71a | The code theme as a metro map: the layout of the tree of the code calls | — | done |
| S71b | The code theme as a metro map: the page «Code calls» shows the metro map of the code | — | done |
| S72 | «Code calls»: the marks of the branch and the shared code of a selected feature | — | done |
| S73 | «Code calls»: the names of the test files of a code station | — | done |
| S74a | «Code connections»: the connections between the modules from the tree of the calls | — | done |
| S74b | «Code connections»: the third theme on the page | — | done |
| S74c | «Code connections»: the modules in three bands by their role, and the colors only on focus | Claude proposes | done |

Talk: `ask the owner` — get the details first · `Claude proposes` — one proposal · `—` — Claude
shows «What I will do». Status: `todo` · `talk` · `building` · `done`.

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
- **The form of the plan** — the owner decided (2026-12-07): `docs/PLAN.md` keeps only the quote blocks of the
  owner, the progress line, the table of the stages with the status of each stage, `## Decisions` and `## Later`. It
  has no section for a stage: the card of a stage is only in the chat, and the build agent gets the accepted card in
  its prompt. The result of a stage goes into the body of its commit. At most 10 stages are open (`todo`, `talk`,
  `building`). When a stage is done, update the progress line. Remove a quote block when all of its stages are done.
  git keeps the old text: the sections of the stages up to S69 are in `git show 1b0804c:docs/PLAN.md`, and the plan
  of S68b–S68f is in `git show 07449f7:docs/PLAN.md`. `## Later` stays as it is. The card of the talk keeps its form
  for now. Revisit if: a build agent often needs the details of a done stage, or a new agent cannot continue a
  stopped build without the card.
- **No panel «Agent context»** — the owner decided (2026-12-07): remove the panel «Agent context» of S67b from the
  page. The owner did not see its goal, and its text was not clear. The route `GET /api/agent-context` and the code
  that only the panel used are also removed. The hooks and the repo card at the start of a session stay. A later
  stage does not use this panel. Revisit if: the owner asks for a view of what AntAtlas sends to the agent.
- **S68c** — «one time in a context» compares the exact text of each feature card (full or cut) with the texts of
  the hooks `UserPromptSubmit` in the session log after its last `compact_boundary`. A card with one changed line
  goes again in full. Each decision is one JSON line in `<git dir>/antatlas/task-cards.jsonl`: `time`,
  `sessionId`, `prompt` (200 characters), `modelMilliseconds` (only when the model ran), then `features` (id and
  name), `way`, `bytes`, `text`, or `reason`. S68d and S68e read this file. Revisit if: Claude Code changes the
  format of the session log.
- **S68d** — the schema of a record is in `code-map-contract` (`task-card-record-schema.ts`): the hook writes it, the
  server and the page read it. The server reads only the last 1 MiB of the file, and `GET /api/task-cards/events`
  sends the 50 newest valid records as the data of each event: at the connection and after each change. The entry
  point follows the file with `fs.watchFile` (500 ms): the hook writes it from another process, and the file can be
  absent at the start. `context`, `prompt-hook` and «Preview» use one function of the entry point, so the three give
  the same card. Revisit if: the file grows so fast that 1 MiB has fewer than 50 records.
- **S68f** — the card of a subagent goes through the hook `PreToolUse` on `Agent`: `updatedInput` is the input of the
  tool with the card after the prompt. The probe (Claude Code 2.1.332) showed that `updatedInput` works without
  `permissionDecision`, so the hook gives none and the permission check of the tool stays. `SubagentStart` has no
  prompt in its input. A record of a subagent has `agentType`; the meter skips these records, because they are not
  decisions before a prompt of the user. Revisit if: Claude Code renames the tool `Agent` or ignores `updatedInput`.
- **S70** — the theme «Classic» gets the visible name «Code calls» — accepted by the owner (2026-12-07). The theme
  shows the calls between the functions; «view» does not tell what it shows. The stored value `classic` in the
  browser storage does not change: it is the data of the users. The code comments use the new name. Revisit if: S71
  changes what the theme shows.
  QA: Codex: 5 findings — 1 fixed, 2 in Later, 2 dropped.
- **S71a** — `layoutMetroMap` takes a generic tree of stations (`MetroStationNode`: an id, the name and the marks,
  the children, an optional `ref`), not the list of the features. «Feature tree» gives it `listFeatureStations`, and
  «Code calls» gives it `listCodeStations` from the tree of the page. A `repeat` or a `recursion` is a usual station
  of the kind `station` with `ref` in its data: the page of S71b chooses how it shows it. A snapshot of the
  positions from before the change (`tests/__snapshots__/layout-metro-map.test.ts.snap`) keeps the layout of
  «Feature tree» the same. Revisit if: the code needs a station kind that a feature does not have.
  QA: Codex: 2 findings — 0 fixed, 2 in Later, 0 dropped.

- **S71b** — «Code calls» draws `MetroMapView` with `listCodeStations` + `layoutMetroMap`. The boxes of ELK
  (`MapView.tsx`, `layout-tree.ts`) and `elkjs` are gone: the bundle is 743 kB, not 2.2 MB. A new map opens each
  line and the branches above the new, changed and edited code; a click on an interchange opens its branch. The
  hub has the id of the entry node, and a station with a `ref` is always a `station`. A click on a `repeat` or a
  `recursion` moves the view and the focus to the station of its `ref`. The station of a feature starts with `◆`, and
  a click on it selects the feature. The counts say «calls» (`CODE_WORDS`). The list of a narrow screen takes the
  tree of the stations of each theme. The id `classic` in the browser storage stays. The functions of «Not reached»
  have no stations: the card counts them, and the card of «Feature tree» moves the view to the card of «Code calls».
  Run: this repo — 374 stations at first, 1783 after «Expand all»; `cc_api` — 15 stations, 4 lines; 1440 px and
  390 px, no console errors. Revisit if: a user needs the list of the functions of «Not reached».
  QA: Codex: 9 findings — 0 fixed, 6 in Later, 3 dropped.

- **S72** — The first click on the station of a feature in «Code calls» selects the feature and opens its branch,
  also when the branch is open: the marks stay visible. A next click on it opens or closes the branch.
  QA: Codex: 3 findings — 1 fixed, 1 in Later, 1 dropped.

- **S73** — A code station names its test files in its tooltip and in its row of the narrow list: at most 5 names,
  then «and N more».
  QA: Codex: 3 findings — 0 fixed, 3 in Later, 0 dropped.

- **S74a** — The module of a file is its first two folders (`src/build-code-map`, `bin`, `.` for a file of the repo
  root). `listModuleConnections` and `listFileConnections` give the same shape `{ parts, connections }`: a part
  is a module or a file. Each edge of the tree and of `unreached` is one call; a `repeat` or a `recursion` node
  counts one time. On this repo: 18 modules, 42 connections, `bin` → `src/show-code-map` with 2 calls.
  QA: Codex: 2 findings — 0 fixed, 2 in Later, 0 dropped.

- **S74b** — «Code connections» has its own layout without ELK (`layout-connection-map.ts`): the column of a module
  is its depth from the modules of the entry files along the shortest path of the calls, the unreached modules are
  in the last column, and a column keeps the order of the paths. A pipe to the same or an earlier column is an arc;
  it is dashed only when it is in a cycle. The view opens at the zoom 1 from the top left, as «Feature tree». An
  opened module shows its files and the modules around them as grey stations (`listOpenedModuleConnections`).
  The selected feature marks the modules with code of the feature or of the features below it.
  QA: Codex: 7 findings — 0 fixed, 7 in Later, 0 dropped.

- **S74c** — the owner accepted the proposal of Claude (2026-12-08): «Code connections» shows the modules in three
  bands from the top to the bottom: «Entry», «Features», «Shared code». The role of a module comes from the graph,
  not from the folder names. The pipes from the entry are not drawn: a mark ▶ on a module shows them. A pipe from a
  feature to a feature is the main signal. A pipe to the shared code is thin and grey. The colors show only on focus.
  The reason: on this repo, `bin` calls 16 of 17 modules, so the columns of S74b put almost all of the modules in
  one column with arcs through the labels, and 18 line colors had no meaning. By the rule, `src/build-code-map` is
  in «Shared code»: three features use it. Revisit if: the owner wants each feature folder (◆) in «Features».
  Result: `findStationRoles` gives the roles; a start module that another module calls (`src/show-code-map`, the
  module of the page entry) is in «Features», not in «Entry». A band wraps at 6 stations, and its next row moves by
  half a column. On this repo: «Entry» `bin`; «Features» 12 modules; «Shared code» `build-code-map`,
  `analysed-repo`, `agent-tool-calls`, `code-map-contract`, `language-model`. Without a focus, the only accent
  pipe is `make-task-card → make-feature-card` with 8; a hover colors only the pipes of the station.
  QA: Codex: 5 findings — 1 fixed, 4 in Later, 0 dropped.

## Later

- (qa of S74c) A pipe that crosses three or more rows goes straight down from its station: it can go behind a box
  of a row between them, when that row has no half-column shift. — Route the pipe through the gaps between the
  boxes of each row that it crosses.
- (qa of S74c) A map update can remove the station that the user clicked: the saved focus then fades all of the
  stations and hides each call count. — Clear the focus when the layout has no station with its path.
- (qa of S74c) Two stations in one row that call each other get the same arc, so one focus color covers the other.
  — Draw the two pipes on two different arcs, for example one below and one above the row.
- (qa of S74c) The legend of «Shared code» says «two or more modules call it», but the rule does not count the
  calls from the entry. — Say «two or more modules out of the band Entry call it».
- (S74c) In an opened large module (`src/show-code-map`, 78 files), most files are in «Features», so the map has
  many accent pipes, and the names of the boxes are cut (`web-page/map-view/…`). — Show the file name first, and
  group the files by their folder.
- (qa of S74b) Two pipes can put their call counts at the same place: the arcs of two stations in one column that
  call each other have the same curve, and two forward pipes that cross at their middle have the same middle. On
  this repo, the module view has 14 counts that touch another count. A different point on the curve does not solve
  it. — Route the two arcs of a pair on different sides, and move a count that touches another count along its pipe.
- (qa of S74b) A pipe has no arrow: on an arc, the user cannot see which station makes the calls. — Add an arrow
  to each pipe that points to the called station.
- (qa of S74b) The view opens with the top at y −48: an arc above the stations of the top row has its count above
  that, out of the view. This repo has no such arc. — Set the start offset from the top of the arcs and their counts.
- (qa of S74b) A map update can remove the last file of the opened module: the page keeps the module open and shows
  an empty map with «← Modules». — Show the modules again when the new map has no file in the opened module.
- (qa of S74b) A file of the repo root whose name starts with a newline is an outside module in its own module view.
  A rare input. — Keep the kind of a part apart from its path.
- (qa of S74b) The tooltip of a station can go past the right or the bottom edge of the view. — Use the placement of
  the feature tooltip (`place-feature-tooltip.ts`).
- (qa of S74b) «Expand all» is enabled in «Code connections», but it does nothing. — Hide or disable it in this theme.

- (qa of S74a) An edge of the tree is also a function that the code gives as an argument, or a file that the code
  loads: `callCount` of «Code connections» counts these edges as calls. — Label the counts as connections of the
  tree, or record the kind of each edge in the engine and count only the calls.
- (qa of S74a) The key of a connection joins the two paths with a newline: two paths with a newline in them can
  share a key and merge their counts. — Keep the connections in a map of maps, with one key for each path.

- (qa of S73) The tooltip of the station of a feature in «Code calls» counts the tests of all of the feature, but
  names only the tests of the function of the station. — Show the count of the station with its names, or name the
  two counts clearly.
- (qa of S73) A tooltip and a row of the narrow list name only 5 test files; a station of a function that is not a
  feature has no panel with the full list. — Show all of the names, or give a control that opens the full list.
- (qa of S73) A `repeat` or a `recursion` station finds its test files by its own id, but the tests point only to the
  node of its `ref` (the count before S73 had the same problem). — Find the names by the `ref` when the station has
  one.

- (qa of S72) `findSharedCodePaths` does not open a shared station: when a `repeat` target is below another shared
  station, the target stays hidden (the station above it shows with its mark). — Open each station above each
  `repeat` target, also a shared station, and keep the calls of the targets closed.

- (S71b) The functions of «Not reached» have no view after S71b: «Code calls» shows only their number on the card.
  — Stage 1 of the item «After S55» below: a panel of the card with the folders, the files and the functions.
- (S71b) The collapse functions of the boxes have no caller in the page now: `buildVisibleTree`,
  `findBranchesBelowRoot`, `findCollapsibleFeatures`, `findPathsTo` (`collapse-branches.ts`), `findUnreachedGroups`,
  `openUnreachedBranch`, `updateUnreachedCollapse`, `listUnreachedNodeIds` (`add-unreached-branch.ts`), and the
  styles `.tree-node*` and the old signs of the legend in `styles.css`. — Remove them and their tests.
- (S71b) A long name of a code station that starts with `◆` puts the sign alone on the first line
  (`routes/conversationRouter.js` of `cc_api`). — Keep the sign on the line of the first word.
- (qa of S71b) The list of a narrow screen has no row for the hub and no `data-feature-id` on the card «Not reached»:
  a `ref` to the entry and «Not reached» of «Feature tree» do not scroll. `useListScroll` also does not move the
  focus to `fit.focusId`. — Give the hub and the card their ids in `MetroMapList.tsx`, and focus the button of the
  row of `focusId` after the scroll.
- (qa of S71b) The legend of «Feature tree» says that «Not reached» shows the functions in «Code calls», but the card
  there shows only their count. — Say that the card of «Code calls» counts them, until the panel of the item above.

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
- (qa of S68b) At the time limit, `runCommand` sends SIGTERM only to the `claude` process: that process or its child
  processes can keep running, and their pipes keep `context` alive. — Start the command in its own process group,
  stop the group at the limit, and close the pipes.
- (qa of S68b) `findNamedFeatures` skips a plain function name such as `run`, also in code quotes or as `run()`. —
  Match a plain name when code quotes or a call form mark it.
- (qa of S68b) A full path of the map also matches the end of a longer path, so an unrelated feature can take one of
  the 3 slots of the card. — Use the exact path when it is on the map, and the path endings only when it is not.
- (qa of S68b) `findNamedFeatures` splits a quoted file path at its spaces, and a task with an exact path can go to
  the model. — Read each quoted text as one value before the match.
- (qa of S68b) The index of the model calls `findFeaturesByName` for each feature, and each call makes the map of the
  features again (n² steps; 407 features now). — Make the map of the features one time.
- (qa of S68b) The CLI accepts `--task` on the other commands and ignores its value. — Refuse `--task`, except for
  `context`.
- (qa of S68b) `makeTaskCard` repeats the steps that assemble a feature card, so the commands `card` and `context` can
  show different content after a change. — Share the steps, and keep the byte limit in the formatter.
- (qa of S68c) `prompt-hook` loses the task card when the session log becomes unavailable between `existsSync` and
  `readFileSync`. — Read the log one time, and use no earlier contexts when the read fails.
- (qa of S68c) `prompt-hook` loses a task card that it made when the write of `task-cards.jsonl` fails. — Catch the
  error of the record write apart from the card, and send the card.
- (qa of S68c) `makeTaskCard` finds an earlier card with `includes`: a new card that is the start of a longer earlier
  card (for example, the last line became shorter) becomes the line «the card is above, with no change». The list
  «Adjacent features» (S68g) has the same problem. — Compare the full text of each earlier card and of the adjacent
  list: split the earlier context into its sections.
- (qa of S68c) `listAgentHookKinds` counts a hook of antatlas under each event. A `prompt-hook` under the wrong event
  in the shared settings stops `setup` from adding it under `UserPromptSubmit`. — Count a kind only under its event.
- (qa of S68c) The task card shows the commit subjects as they are, also in another language, but the plan says that
  the card is always in English. — Decide: an English summary of a subject, or the subject as data with a note.
- (qa of S68g) `findAdjacentFeatures` counts the calls by the feature name: two features with the same name add their
  counts, and the list can show the wrong feature and file. — Keep the feature id on each call of the card, and count
  and find by the id.
- (qa of S68g) The adjacent list cuts a file path of more than 100 characters with `toOneLineValue`: the agent cannot
  open that file. — Keep the full path; make the description shorter, or remove the line when it does not fit.
- (qa of S68g) `findAdjacentFeatures` collects the card of each selected feature again: each prompt with a card scans
  the tree and the call graph two times. — Give the feature cards that `makeTaskCard` has to the adjacent list.
- (qa of S68d) «Preview» makes the card with no session history: it shows a full card when the hook would send a
  reference to a card that is already in the session. The accepted card said «Preview» gives the card of
  `context --task`. — Decide: let the user select a session, and use the prompt history of that session.
- (qa of S68d) When the first read of `task-cards.jsonl` fails, «Sent» stays on «Loading» until the file changes. —
  Send the read error to the page, and let the user try again.
- (qa of S68d) The user can change the text of the task during «Selecting…» and then sees the card of the old text
  below the new text. — Clear the result when the text changes, and ignore a response for an earlier text.
- (qa of S68d) The tabs «Sent» and «Preview» have no arrow-key navigation, and no ARIA link from each tab to its
  panel. — Add the arrow keys, `aria-controls` and `aria-labelledby`.
- (qa of S68d) The reader and the follower of `task-cards.jsonl` are in `bin/antatlas-viz.ts`, not in the task-card
  feature. — Move them into `src/make-task-card/`, and let the CLI give them to the server.
- (S68e) The meter shows only the time of the selection by the model, not its cost: the record in `task-cards.jsonl`
  has no tokens of the model. — Write the tokens of `claude-haiku-5-5` into the record, and add the cost to the meter.
- (qa of S68e) The estimated cost of a task card charges a cache read also for the first API call of the task, and
  charges the cache write when `--since` excludes the first call. — Charge the write only when the first call is in
  the period, and a read only for each later call in the period.
- (qa of S68e) The reader skips a prompt with text and an image: the card of that prompt and its API calls go to the
  previous task. — Read a prompt with an image part as a prompt, and match each card to its prompt record.
- (qa of S68e) When `task-cards.jsonl` disappears or cannot be read after the existence check, `meter` stops without
  the session report. — Read the file in one step, and treat a missing file as an empty log.
- (qa of S68e) The meter prints each reason of `task-cards.jsonl` as it is: «the model failed: <error>» gives one line
  for each error text, and the raw text can hold control characters. — Count each model failure under «the model
  failed», and keep the raw error text out of the report.
- (S68f) The meter counts a task card only from the attachment of `UserPromptSubmit` in the session log, and it skips
  the records of `agent-hook`. A card in the prompt of a subagent needs its own count: the subagent log has the card
  in its first user line. — Count the subagent cards and their tokens separately in the meter.
- (qa of S68f) The meter reads and parses all of the session logs on the thread of the server: the map requests and
  the live updates stop until the report is ready. — Run the meter in a worker thread or in a child process.
- (qa of S68f) When `writeTaskCardRecord` fails (a full disk, no permission), `agent-hook` and `prompt-hook` stop with
  no output: the agent gets no card, although the card is ready. — Catch the error of the record write separately,
  and return the card.
- (qa of S68f) `POST /api/meter` changes an invalid JSON body and `null` to `{}`: the meter then reads all of the logs.
  — Return HTTP 400 for an invalid JSON body or a body that is not an object. Accept `{}` for a period with no limits.
- (qa of S68f) `POST /api/meter` accepts a `since` after `until`, and a `compare` outside the period: the report is
  then not correct. Only the form of the page checks them. — Do the same period checks on the server, and return
  HTTP 400.
- (qa of S68f) The card of the task selects features by «a name in the prompt» also for usual words: the prompt of a
  QA agent with «hook» and «edit» got «Claude Code hook setup» and «Edit impact report», not «Agent work meter» and
  «Task card for agents». — Match a feature name only as a full name or a long phrase, else let the model select.
- (ux, 2026-12-07) The owner removed the panel «Task cards» from the page: «Agent context» shows the sent cards. The
  route `POST /api/task-card/preview` and `previewTaskCard` of the entry point have no user now. — Remove them and
  their tests.
- (qa of S70) A new feature shows in «Changes» only the lines of its mapped functions: the top-level lines of a new
  file (imports, constants, types) are not shown. — Show the full diff of each added file of a new feature.
- (qa of S70) After the removal of «Task cards», «Agent context» shows only the last prompt with no card and its
  reason; the earlier reasons are not visible. — Let the user browse the prompts with no card in «Agent context».
