# antatlas-visualizer — plan

The owner's plan. The owner gives the details of each stage when it starts.

> «выбор стека (ты можешь мне здесь предложить); затем инициализация проекта и зависимостей; затем
> строим core engine: я расскажу как и что дальше. спроси меня когда дойдем до core engine (это
> двигатель который рисует связи)»

| Id | Stage | Talk | Status |
|---|---|---|---|
| S01 | Stack choice | Claude proposes | done |
| S02 | Initialization of the project and the dependencies | — | done |
| S03 | Core engine: the engine that draws the relations | ask the owner | todo |

Talk: `ask the owner` — get the details first · `Claude proposes` — one proposal · `—` — Claude
shows «What I will do». Status: `todo` · `talk` · `building` · `done`.

## Review

- The idea says that an AI agent must understand the result too. No stage names the text map for
  the agent. If S03 includes it, no change is necessary.
- The code parser depends on the core engine. S01 fixes the stack of the shell only; S03 selects
  the parser.
- S03 needs a test repo to check the engine. Name it when S03 starts.

## Stages

### S02 — Initialization of the project and the dependencies

- Done when: `npm run dev` opens the page with a demo tree from the server; `npm test`,
  `npm run lint` and `npm run build` pass.
- Result: the CLI, the Hono server, the React Flow + ELK page with a demo tree, the temporary map
  schema, 7 tests, the quality gate and `CLAUDE.md`.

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

## Later
