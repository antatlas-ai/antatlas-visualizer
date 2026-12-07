#!/usr/bin/env node
import {
  appendFileSync,
  closeSync,
  existsSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  realpathSync,
  type Stats,
  statSync,
  unwatchFile,
  watchFile,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { FEATURE_FILE_PATH } from '../src/analysed-repo/feature-file-schema.ts';
import { MAP_FILE_PATH, readMapFile, type StoredCodeMap } from '../src/analysed-repo/map-file.ts';
import { type PackageFile, readPackageFile } from '../src/analysed-repo/package-file.ts';
import { readRepoFile } from '../src/analysed-repo/repo-files.ts';
import { EngineError, findTarget, type Target } from '../src/build-code-map/index.ts';
import { TaskCardRecordSchema } from '../src/code-map-contract/task-card-record-schema.ts';
import { toOneLineValue } from '../src/code-map-contract/to-one-line-value.ts';
import {
  formatHookChanges,
  installAgentHooks,
  LOCAL_SETTINGS_FILE_PATH,
  SHARED_SETTINGS_FILE_PATH,
  uninstallAgentHooks,
} from '../src/install-agent-hooks/index.ts';
import { ClaudeCodeLanguageModel } from '../src/language-model/claude-code-language-model.ts';
import type { LanguageModel, LanguageModelRequest } from '../src/language-model/language-model.ts';
import {
  type FeatureCardReaders,
  type FoundFeature,
  findFeaturesByName,
  makeFeatureCard,
  makeShownFeatureCard,
} from '../src/make-feature-card/index.ts';
import { makeRepoCard, readClaudeCodeSessionStart, writeSessionStartOutput } from '../src/make-repo-card/index.ts';
import {
  makeTaskCard,
  makeTaskCardDecision,
  makeTaskCardRecord,
  readClaudeCodeAgentStart,
  readClaudeCodePromptSubmit,
  readEarlierPromptContexts,
  selectTaskFeatures,
  type TaskCardDecisionInput,
  type TaskCardRecord,
  writeAgentStartOutput,
  writePromptSubmitOutput,
} from '../src/make-task-card/index.ts';
import {
  countRepoCardWork,
  countTaskWork,
  formatWorkReport,
  type PromptHookDecision,
  readClaudeCodeSessions,
  selectPromptHookDecisions,
  type WorkPeriod,
} from '../src/measure-agent-work/index.ts';
import { countWaitingSplits, runNamer, runSubFeatureCheck } from '../src/name-and-describe-features/index.ts';
import {
  type EditedLineRange,
  findTestCommand,
  isEditInFile,
  readClaudeCodeEdit,
  readClaudeCodeSearch,
  reportEditImpact,
  reportSearchImpact,
  writeClaudeCodeHookOutput,
} from '../src/report-function-impact/index.ts';
import {
  markAllFeaturesReviewed,
  markFeatureReviewed,
  readFeatureChanges,
} from '../src/review-feature-changes/index.ts';
import { startServer } from '../src/show-code-map/index.ts';
import {
  canGitKeepFile,
  checkMapUpdate,
  checkStoredMapWithoutEntry,
  type FeatureNamer,
  hasStoredMap,
  readCommitDate,
  readFileChangesBetween,
  readGitFolder,
  readLastCommits,
  readLastFileChanges,
  readUncommittedFiles,
  readWorkingTreeDiff,
  runFunctionCheck,
  runMapUpdate,
  updateMap,
} from '../src/update-code-map/index.ts';
import { findAgentLogFolders, watchAgentSearches } from '../src/watch-agent-searches/index.ts';
import { watchCodeChanges } from '../src/watch-code-changes/index.ts';

const USAGE = [
  'Usage: antatlas-viz [--repo <path>] [--entry <file>] [--branch <name>] [--port <number>]',
  '       antatlas-viz build [--repo <path>] [--entry <file>] [--branch <name>]',
  '       antatlas-viz name [--repo <path>] [--entry <file>] [--branch <name>]',
  '       antatlas-viz check [--repo <path>] [--entry <file>] [--branch <name>]',
  '       antatlas-viz impact [--repo <path>] --file <file> --lines <first>[-<last>]',
  '       antatlas-viz edit-hook [--repo <path>]',
  '       antatlas-viz search-hook [--repo <path>]',
  '       antatlas-viz session-hook [--repo <path>]',
  '       antatlas-viz prompt-hook [--repo <path>]',
  '       antatlas-viz agent-hook [--repo <path>]',
  '       antatlas-viz meter [--repo <path>] [--since <date>] [--until <date>] [--compare <date>]',
  '       antatlas-viz card [--repo <path>] --feature <name or id>',
  '       antatlas-viz context [--repo <path>] --task <text>',
  '       antatlas-viz setup [--repo <path>] [--remove]',
  '',
  '  build  build the map and store it in .antatlas/map.json of the repo, at the last commit of the',
  '         target branch (--branch, default main); HEAD must be at that commit, and the files of',
  '         the project must have no uncommitted changes; a feature whose code changed after its',
  '         description gets a mark: the description is old; then the namer gives the texts to the',
  '         new features and to the marked features (as `name`), and the map is stored again',
  '  name   give new names to the guessed features, and a description to each feature without one',
  '         or with an old one, with Claude Code (`claude -p`); write them into',
  '         .antatlas/features.json of the repo, then store the map again; a name that is in the',
  '         file stays',
  '  check  check the sub-features of the stored map, without the model: show the tree of the',
  '         features with the level and the functions of each feature, and the features that the',
  '         namer splits; then compare the functions of the code with the map; the exit code is 1',
  '         when a feature needs a split or a function is not on the map, 2 without a stored map',
  '  impact report what an edit of the lines of a file affects: the functions of the stored map',
  '         that hold the lines now, their callers, the features of the callers and the tests;',
  '         --file is a path from the root of the repo or an absolute path inside the repo; --lines',
  '         is N or N-M, at most 10000 lines; the exit code is 2 without a stored map, 1 when git',
  '         cannot read the diff from the commit of the map',
  '  edit-hook  the hook PostToolUse of Claude Code: read the input of the hook on stdin; after an',
  '         Edit or a Write that changed a function of the stored map, print the JSON of the hook with',
  '         the report of `impact` for the edited lines; else print nothing; the exit code is always 0',
  '  search-hook  the hook PostToolUse of Claude Code: read the input of the hook on stdin; after a',
  '         Bash search or a Grep in the repo for a plain name of a function of the stored map, print',
  '         the JSON of the hook with the callers, their features and the tests of each function with',
  '         the name; else print nothing; the exit code is always 0',
  '  session-hook  the hook SessionStart of Claude Code: read the input of the hook on stdin; at the',
  '         source startup, clear or compact, print the JSON of the hook with the card of the repo: the',
  '         stored map, its top features, the uncommitted files on the map and the command of the card',
  '         of one feature, at most 4096 bytes; else print nothing; the exit code is always 0',
  '  prompt-hook  the hook UserPromptSubmit of Claude Code: read the input of the hook on stdin; print',
  '         the JSON of the hook with the card of the task of the prompt, as `context` gives it; a card',
  '         of a feature that the context of the agent has after its last compaction becomes one line;',
  '         write each decision into <git dir>/antatlas/task-cards.jsonl; a prompt without a card or an',
  '         error prints nothing; the exit code is always 0',
  '  agent-hook  the hook PreToolUse of Claude Code on the tool Agent: read the input of the hook on',
  '         stdin; print the JSON of the hook with the prompt of the subagent and the card of its task',
  '         after it, as `prompt-hook` selects it; write each decision with the type of the agent into',
  '         <git dir>/antatlas/task-cards.jsonl; a prompt without a card or an error prints nothing;',
  '         the exit code is always 0',
  '  metermeasure the work of Claude Code in the repo from its session logs, also the logs of the',
  '         subagents: the sessions, the tasks and the API calls, the estimated cost, the share of the',
  '         calls that only search or read the code, the reports of `edit-hook`, and the searches for',
  '         a reported name and the full test runs after them; only the API calls at or after --since',
  '         and before --until count; --compare gives two reports: before the date and from the date;',
  '         a date is a value of Date.parse: 2026-12-04 is 00:00 UTC',
  '  card   print the card of a feature of the stored map for a coding agent: its path, its',
  '         description, its functions with their lines in the working tree, the calls from other',
  '         features, its shared code and its tests, at most 8192 bytes; --feature is the id or the',
  '         exact name of the feature; the exit code is 1 when no feature or more than one feature',
  '         has the name, 2 without a stored map',
  '  context  print the card of a task for a coding agent: the features that the text of --task',
  '         names (a function, a file or a feature of the stored map), else at most 3 features that',
  '         claude-haiku-5-5 selects (`claude -p`, at most 15 s), and the card of each feature, at most',
  '         8192 bytes; else print `No card: <reason>`; the exit code is 0, 2 without a stored map',
  '  setup  add the hooks `edit-hook` and `search-hook` (PostToolUse), `session-hook`',
  '         (SessionStart), `prompt-hook` (UserPromptSubmit, at most 30 s) and `agent-hook`',
  '         (PreToolUse on Agent, at most 30 s) of this tool into',
  '         .claude/settings.local.json of the repo, as hooks of',
  '         Claude Code; the other settings stay; a hook that',
  '         .claude/settings.json already has is not added again; --remove removes only these hooks;',
  '         the exit code is 1 when a settings file is not a JSON object',
].join('\n');

function exitWithUsage(message: string): never {
  console.error(`antatlas-viz: ${message}\n${USAGE}`);
  process.exit(2);
}

/**
 * Ends the process after each write of a command. On macOS a write to a pipe is asynchronous: a
 * `process.exit` at once cuts a long output, for example the tree of `check` (qa of S34).
 */
async function exitAfterOutput(exitCode: number): Promise<never> {
  await Promise.all(
    [process.stdout, process.stderr].map((stream) => new Promise((resolve) => stream.write('', resolve))),
  );
  process.exit(exitCode);
}

/** The options and the command. An unknown option or an option without its value: the usage and the exit code 2. */
function parseCommandLine() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        repo: { type: 'string', default: '.' },
        entry: { type: 'string' },
        branch: { type: 'string', default: 'main' },
        port: { type: 'string', default: '4747' },
        file: { type: 'string' },
        lines: { type: 'string' },
        since: { type: 'string' },
        until: { type: 'string' },
        compare: { type: 'string' },
        feature: { type: 'string' },
        task: { type: 'string' },
        remove: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    });
  } catch (error) {
    exitWithUsage((error as Error).message);
  }
}

const { values, positionals } = parseCommandLine();

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const [command, ...extraArguments] = positionals;
const COMMANDS = [
  'name',
  'build',
  'check',
  'impact',
  'edit-hook',
  'search-hook',
  'session-hook',
  'prompt-hook',
  'agent-hook',
  'meter',
  'card',
  'context',
  'setup',
];
if ((command !== undefined && !COMMANDS.includes(command)) || extraArguments.length > 0)
  exitWithUsage(`unknown command: ${positionals.join(' ')}`);
if (values.remove && command !== 'setup') exitWithUsage('--remove is an option of setup only');

/** The largest input of the hook on stdin: a larger input gives no output (S60a). */
const MAX_HOOK_INPUT_BYTES = 10 * 1024 * 1024;

/** The model that selects the features of a task, and its time limit (S68b). */
const TASK_MODEL = 'claude-haiku-5-5';
const TASK_MODEL_TIMEOUT_MILLISECONDS = 15_000;

/** The records of the hook before a prompt (S68c), in the git folder: not in the working tree. */
const TASK_CARD_RECORD_PATH = join('antatlas', 'task-cards.jsonl');

/**
 * The package file of the repo for the line `run:` of a report (S65). This is the edge of the reports: a package
 * file that cannot be read removes only the line `run:`, the report of the callers and the tests stays useful.
 */
function readPackageFileForReport(realRepoPath: string): PackageFile | undefined {
  try {
    return readPackageFile(realRepoPath);
  } catch {
    return undefined;
  }
}

/**
 * The readers of the card of a feature (S68a): git and the package file of the repo. The command `card` and the button
 * «Copy for the agent» use the same readers, so each place shows one form of the card.
 */
function makeFeatureCardReaders(repoFolder: string): FeatureCardReaders {
  return {
    readDiffParts: (commit, file) => readWorkingTreeDiff(repoFolder, commit, file),
    readLastCommits: (files, count) => readLastCommits(repoFolder, files, count),
    readUncommittedFiles: () => readUncommittedFiles(repoFolder),
    findTestCommand: (testFiles) => findTestCommand(readPackageFileForReport(repoFolder), testFiles),
  };
}

/** Reads stdin to its end, in chunks. `undefined`: the input has more than `maxBytes` bytes, and the read stops. */
async function readStandardInput(maxBytes: number): Promise<string | undefined> {
  const chunks: Buffer[] = [];
  let byteCount = 0;
  for await (const chunk of process.stdin) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    byteCount += buffer.length;
    if (byteCount > maxBytes) return undefined;
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * `antatlas-viz edit-hook` (S60a): the hook `PostToolUse` of Claude Code. It reads the input of the hook on stdin.
 * Returns the JSON of the hook with the report of the edited lines, or `undefined` (no output): the edit changed no
 * function of the stored map, or the input, the repo, the map or git cannot give the report. It needs only the stored
 * map and git, not the entry file. The edited lines come from the patch of the edit, the same as `impact` for a range.
 * The diff of git reads the file on disk: the file must have the lines of the patch at their places before and after
 * the report. Else another edit moved the lines of this edit, and the report can name another function (qa of S60a).
 */
async function runEditHook(repoFolder: string): Promise<string | undefined> {
  const input = await readStandardInput(MAX_HOOK_INPUT_BYTES);
  if (input === undefined) return undefined;
  const edit = readClaudeCodeEdit(JSON.parse(input));
  if (edit === undefined || !statSync(repoFolder, { throwIfNoEntry: false })?.isDirectory()) return undefined;
  const realRepoPath = realpathSync(repoFolder);
  const file = findFileInRepo(realRepoPath, edit.filePath);
  const map = file === undefined ? undefined : readMapFile(realRepoPath);
  if (file === undefined || map === undefined) return undefined;
  const fileText = readRepoFile(realRepoPath, file);
  if (fileText === undefined || !isEditInFile(edit, fileText)) return undefined;
  const report = reportEditImpact({
    map,
    file,
    lines: edit.lineRanges,
    removalPoints: edit.removalPoints,
    readDiffParts: (commit, diffFile) => readWorkingTreeDiff(realRepoPath, commit, diffFile),
    packageFile: readPackageFileForReport(realRepoPath),
  });
  if ('problem' in report || report.editedFunctionCount === 0) return undefined;
  if (readRepoFile(realRepoPath, file) !== fileText) return undefined;
  return writeClaudeCodeHookOutput(report.text);
}

/**
 * `antatlas-viz search-hook` (S63a): the hook `PostToolUse` of Claude Code after a search. It reads the input of the
 * hook on stdin. Returns the JSON of the hook with the report of the functions of the stored map whose name the agent
 * searched for, or `undefined` (no output). Each `Bash` call of the agent runs the hook: it reads the map only when
 * the input has a searched name. The search must run in the repo. It needs only the stored map, not git.
 */
async function runSearchHook(repoFolder: string): Promise<string | undefined> {
  const input = await readStandardInput(MAX_HOOK_INPUT_BYTES);
  if (input === undefined || !statSync(repoFolder, { throwIfNoEntry: false })?.isDirectory()) return undefined;
  const realRepoPath = realpathSync(repoFolder);
  const search = readClaudeCodeSearch(JSON.parse(input), (path) => isPathInRepo(realRepoPath, path));
  const map = search === undefined ? undefined : readMapFile(realRepoPath);
  if (search === undefined || map === undefined) return undefined;
  const report = reportSearchImpact({
    map,
    names: search.names,
    packageFile: readPackageFileForReport(realRepoPath),
  });
  if ('problem' in report || report.searchedFunctionCount === 0) return undefined;
  return writeClaudeCodeHookOutput(report.text);
}

/**
 * `antatlas-viz session-hook` (S67a): the hook `SessionStart` of Claude Code. It reads the input of the hook on stdin.
 * Returns the JSON of the hook with the card of the repo, or `undefined` (no output): another source than `startup`,
 * `clear` or `compact`, no stored map, or git cannot list the uncommitted files. It needs only the stored map and git.
 */
async function runSessionHook(repoFolder: string): Promise<string | undefined> {
  const input = await readStandardInput(MAX_HOOK_INPUT_BYTES);
  if (input === undefined || readClaudeCodeSessionStart(JSON.parse(input)) === undefined) return undefined;
  if (!statSync(repoFolder, { throwIfNoEntry: false })?.isDirectory()) return undefined;
  const repoCard = readRepoCard(realpathSync(repoFolder));
  return repoCard === undefined ? undefined : writeSessionStartOutput(repoCard);
}

/**
 * The card of the repo that a new session of the agent gets (S67a). `undefined`: the repo has no stored map, or git
 * cannot list the uncommitted files. `realRepoPath` is a real path. A stored map that cannot be read throws.
 */
function readRepoCard(realRepoPath: string): string | undefined {
  const map = readMapFile(realRepoPath);
  const uncommittedFiles = map === undefined ? undefined : readUncommittedFiles(realRepoPath);
  if (map === undefined || uncommittedFiles === undefined) return undefined;
  return makeRepoCard({
    map,
    commitDate: readCommitDate(realRepoPath, map.commit),
    uncommittedFiles,
    repoPath: realRepoPath,
    toolPath: fileURLToPath(import.meta.url),
  });
}

/**
 * `antatlas-viz prompt-hook` (S68c): the hook `UserPromptSubmit` of Claude Code. It reads the input of the hook on
 * stdin. It selects the features of the prompt as `context` does, and returns the JSON of the hook with the card of
 * the task, or `undefined` (no output): the prompt gets no card, or the input, the repo or the map cannot give it. A
 * card of a feature that the session log has after its last compaction becomes one line. Each decision with a stored
 * map goes into `<git dir>/antatlas/task-cards.jsonl`.
 */
async function runPromptHook(repoFolder: string): Promise<string | undefined> {
  const input = await readStandardInput(MAX_HOOK_INPUT_BYTES);
  const promptSubmit = input === undefined ? undefined : readClaudeCodePromptSubmit(JSON.parse(input));
  if (promptSubmit === undefined || !statSync(repoFolder, { throwIfNoEntry: false })?.isDirectory()) return undefined;
  const realRepoPath = realpathSync(repoFolder);
  const map = readMapFile(realRepoPath);
  if (map === undefined) return undefined;
  const transcriptPath = promptSubmit.transcriptPath;
  const { modelMilliseconds, decision } = await decideTaskCard({
    realRepoPath,
    map,
    task: promptSubmit.prompt,
    // The first prompt of a session can come before the session log exists.
    readEarlierContexts: () =>
      existsSync(transcriptPath) ? readEarlierPromptContexts(readFileSync(transcriptPath, 'utf8')) : [],
  });
  writeTaskCardRecord(
    realRepoPath,
    makeTaskCardRecord({
      time: new Date(),
      sessionId: promptSubmit.sessionId,
      prompt: promptSubmit.prompt,
      modelMilliseconds,
      decision,
    }),
  );
  return 'reason' in decision ? undefined : writePromptSubmitOutput(decision.text);
}

/**
 * `antatlas-viz agent-hook` (S68f): the hook `PreToolUse` of Claude Code on the tool `Agent`. It reads the input of
 * the hook on stdin. It selects the features of the prompt of the subagent as `prompt-hook` does, and returns the JSON
 * of the hook with the prompt and the card after it, or `undefined` (no output: the subagent starts as before). A
 * subagent starts from zero, so each card of a feature is full. Each decision with a stored map goes into
 * `<git dir>/antatlas/task-cards.jsonl`, with the type of the agent.
 */
async function runAgentHook(repoFolder: string): Promise<string | undefined> {
  const input = await readStandardInput(MAX_HOOK_INPUT_BYTES);
  const agentStart = input === undefined ? undefined : readClaudeCodeAgentStart(JSON.parse(input));
  if (agentStart === undefined || !statSync(repoFolder, { throwIfNoEntry: false })?.isDirectory()) return undefined;
  const realRepoPath = realpathSync(repoFolder);
  const map = readMapFile(realRepoPath);
  if (map === undefined) return undefined;
  const { modelMilliseconds, decision } = await decideTaskCard({ realRepoPath, map, task: agentStart.prompt });
  writeTaskCardRecord(
    realRepoPath,
    makeTaskCardRecord({
      time: new Date(),
      sessionId: agentStart.sessionId,
      prompt: agentStart.prompt,
      agentType: agentStart.agentType,
      modelMilliseconds,
      decision,
    }),
  );
  return 'reason' in decision ? undefined : writeAgentStartOutput(agentStart, decision.text);
}

/**
 * The selection and the card of a task (S68b, S68c, S68d): the features that the text names, else that the model
 * selects in at most 15 s. `context`, `prompt-hook` and «Preview» of the board use it, so each place gives the same
 * card. `readEarlierContexts` gives the texts that the context of the agent has: a card of a feature in them becomes
 * one line. `modelMilliseconds` is absent when the model did not run.
 */
async function decideTaskCard({
  realRepoPath,
  map,
  task,
  readEarlierContexts = () => [],
}: {
  realRepoPath: string;
  map: StoredCodeMap;
  task: string;
  readEarlierContexts?: () => string[];
}): Promise<{ modelMilliseconds: number | undefined; decision: TaskCardDecisionInput }> {
  const model = new ClaudeCodeLanguageModel({ model: TASK_MODEL, timeoutMs: TASK_MODEL_TIMEOUT_MILLISECONDS });
  let modelMilliseconds: number | undefined;
  const timedModel: LanguageModel = {
    modelName: model.modelName,
    ask: async <T>(request: LanguageModelRequest<T>): Promise<T> => {
      const start = performance.now();
      try {
        return await model.ask(request);
      } finally {
        modelMilliseconds = Math.round(performance.now() - start);
      }
    },
  };
  const selection = await selectTaskFeatures({ map, prompt: task, model: timedModel });
  if ('reason' in selection) return { modelMilliseconds, decision: { reason: selection.reason } };
  const text = makeTaskCard({
    map,
    selection,
    readers: makeFeatureCardReaders(realRepoPath),
    earlierContexts: readEarlierContexts(),
  });
  const names = new Map(map.features.map(({ id, name }) => [id, name]));
  const features = selection.featureIds.map((id) => ({ id, name: names.get(id) ?? id }));
  return { modelMilliseconds, decision: { features, way: selection.way, text } };
}

/** Appends the record to `<git dir>/antatlas/task-cards.jsonl`. A repo without git gets no record. */
function writeTaskCardRecord(realRepoPath: string, record: TaskCardRecord): void {
  const gitFolder = readGitFolder(realRepoPath);
  if (gitFolder === undefined) return;
  const recordFile = join(gitFolder, TASK_CARD_RECORD_PATH);
  // The record holds the prompts of the user: only the owner of the file can read it.
  mkdirSync(dirname(recordFile), { recursive: true, mode: 0o700 });
  appendFileSync(recordFile, `${JSON.stringify(record)}\n`, { mode: 0o600 });
}

/** The most bytes of the end of the record file that the board reads (S68d): the newest records are at the end. */
const MAX_TASK_CARD_READ_BYTES = 1024 * 1024;
/** The time between two checks of the record file: the hook runs in another process. */
const TASK_CARD_FOLLOW_INTERVAL_MILLISECONDS = 500;

/**
 * The text of the last lines of the record file (S68d), at most 1 MiB, or `''` without the file. The first line of a
 * part can be cut: the server skips a line that is not JSON.
 */
function readTaskCardRecordText(recordFile: string): string {
  let file: number;
  try {
    file = openSync(recordFile, 'r');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return '';
    throw error;
  }
  try {
    const size = fstatSync(file).size;
    const length = Math.min(size, MAX_TASK_CARD_READ_BYTES);
    const buffer = Buffer.alloc(length);
    readSync(file, buffer, 0, length, size - length);
    return buffer.toString('utf8');
  } finally {
    closeSync(file);
  }
}

/** Calls `onChange` after each change of the record file, also when the hook makes the file (S68d). */
function followTaskCardRecords(recordFile: string, onChange: () => void): { close: () => void } {
  const onStat = (current: Stats, previous: Stats): void => {
    if (current.mtimeMs !== previous.mtimeMs || current.size !== previous.size) onChange();
  };
  watchFile(recordFile, { interval: TASK_CARD_FOLLOW_INTERVAL_MILLISECONDS, persistent: false }, onStat);
  return { close: () => unwatchFile(recordFile, onStat) };
}

/**
 * «Preview» of the panel «Task cards» (S68d): the decision for a typed task, the same as `context --task` gives. The
 * text of the task does not go into the record file: the agent did not get the card.
 */
async function previewTaskCard(task: string) {
  const realRepoPath = realpathSync(repoPath);
  const map = readMapFile(realRepoPath);
  if (!map) throw new Error('The repo has no stored map. Run `antatlas-viz build` first.');
  return makeTaskCardDecision(await decideTaskCard({ realRepoPath, map, task }));
}

/** The commands of the hooks of Claude Code: they read the input of the hook on stdin. */
const HOOK_COMMANDS: Readonly<Record<string, (repoFolder: string) => Promise<string | undefined>>> = {
  'edit-hook': runEditHook,
  'search-hook': runSearchHook,
  'session-hook': runSessionHook,
  'prompt-hook': runPromptHook,
  'agent-hook': runAgentHook,
};

// A hook runs before the check of the repo and before `findTarget`: these stop with the exit code 2, and Claude
// Code shows stderr of the exit code 2 to the agent.
const runHook = command === undefined ? undefined : HOOK_COMMANDS[command];
if (runHook !== undefined) {
  let output: string | undefined;
  try {
    output = await runHook(resolve(values.repo));
  } catch {
    // The hook never stops the agent: a broken input, a map that cannot be read or another error gives no output.
    output = undefined;
  }
  if (output !== undefined) process.stdout.write(`${output}\n`);
  await exitAfterOutput(0);
}

const repoPath = resolve(values.repo);
if (!statSync(repoPath, { throwIfNoEntry: false })?.isDirectory()) exitWithUsage(`not a directory: ${repoPath}`);

/**
 * `antatlas-viz setup` (S66): adds the hooks of this tool into `.claude/settings.local.json` of the repo, or removes
 * them with `--remove`. The command of each hook has the absolute path of this file. It needs no map and no entry file.
 */
function runHookSetup(): void {
  const realRepoPath = realpathSync(repoPath);
  const setup = values.remove
    ? uninstallAgentHooks(realRepoPath)
    : installAgentHooks(realRepoPath, fileURLToPath(import.meta.url));
  console.log(formatHookChanges(join(realRepoPath, LOCAL_SETTINGS_FILE_PATH), SHARED_SETTINGS_FILE_PATH, setup));
  if (!values.remove && canGitKeepFile(realRepoPath, LOCAL_SETTINGS_FILE_PATH)) {
    console.log(`Warning: git does not ignore ${LOCAL_SETTINGS_FILE_PATH}: add it to .gitignore.`);
  }
}

if (command === 'setup') {
  let exitCode = 0;
  try {
    runHookSetup();
  } catch (error) {
    // A settings file that is not a JSON object or has a wrong shape, or a file that cannot be written: no write.
    console.error(`antatlas-viz: ${(error as Error).message}`);
    exitCode = 1;
  }
  await exitAfterOutput(exitCode);
}

/** The largest range of `impact --lines`. */
const MAX_IMPACT_LINES = 10_000;

/** `--lines`: `N` or `N-M`, safe integers, 1 ≤ N ≤ M, at most 10,000 lines. `undefined`: another text. */
function parseLineRange(text: string): EditedLineRange | undefined {
  const match = /^(\d+)(?:-(\d+))?$/.exec(text);
  if (!match) return undefined;
  const first = Number(match[1]);
  const last = Number(match[2] ?? match[1]);
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last)) return undefined;
  if (first < 1 || last < first || last - first + 1 > MAX_IMPACT_LINES) return undefined;
  return { first, last };
}

/**
 * The real path, without symbolic links. A path that does not exist (a removed file) gets the real path of its
 * nearest folder that exists: on macOS `/tmp` is `/private/tmp`. `undefined`: a symbolic link without its target is
 * in the path. Its target can be outside the repo (qa of S59).
 */
function findRealPath(path: string): string | undefined {
  if (existsSync(path)) return realpathSync(path);
  if (lstatSync(path, { throwIfNoEntry: false }) !== undefined) return undefined;
  const folder = dirname(path);
  if (folder === path) return path;
  const realFolder = findRealPath(folder);
  return realFolder === undefined ? undefined : join(realFolder, basename(path));
}

/**
 * The path of `file` from the root of the repo, with `/`. `file` is a path from the repo root or an absolute path.
 * `undefined`: the real path is not inside the repo, also through a symbolic link, or it is a folder (qa of S59).
 * A file that does not exist (a removed file) is accepted.
 */
function findFileInRepo(realRepoPath: string, file: string): string | undefined {
  const realPath = findRealPath(resolve(realRepoPath, file));
  if (realPath === undefined || statSync(realPath, { throwIfNoEntry: false })?.isFile() === false) return undefined;
  const pathFromRepo = relative(realRepoPath, realPath);
  return pathFromRepo === '' || isOutsideRepo(pathFromRepo) ? undefined : pathFromRepo.split(sep).join('/');
}

/** True when the path from the root of the repo goes out of the repo. */
function isOutsideRepo(pathFromRepo: string): boolean {
  return pathFromRepo === '..' || pathFromRepo.startsWith(`..${sep}`) || isAbsolute(pathFromRepo);
}

/**
 * True when the real path of the absolute path (a file or a folder, also one that does not exist) is the repo or is
 * inside it, also through a symbolic link (S63a).
 */
function isPathInRepo(realRepoPath: string, path: string): boolean {
  const realPath = findRealPath(resolve(path));
  return realPath !== undefined && !isOutsideRepo(relative(realRepoPath, realPath));
}

/**
 * `antatlas-viz impact` (S59): the report of the edited lines of a file. It needs only the stored map and git, not
 * the entry file. Returns the exit code: 2 without a stored map, 1 when git cannot read the diff, else 0.
 */
function runEditImpact(): number {
  const lines = parseLineRange(values.lines ?? '');
  if (!lines) exitWithUsage(`impact needs --lines N or N-M, 1 ≤ N ≤ M, at most ${MAX_IMPACT_LINES} lines`);
  if (values.file === undefined) exitWithUsage('impact needs --file <file>');
  const realRepoPath = realpathSync(repoPath);
  const file = findFileInRepo(realRepoPath, values.file);
  if (file === undefined) exitWithUsage(`not a file inside the repo: ${values.file}`);
  const map = readMapFile(realRepoPath);
  if (!map) {
    console.error('antatlas-viz: the repo has no stored map. Run `antatlas-viz build` first.');
    return 2;
  }
  const report = reportEditImpact({
    map,
    file,
    lines: [lines],
    readDiffParts: (commit, diffFile) => readWorkingTreeDiff(realRepoPath, commit, diffFile),
    packageFile: readPackageFileForReport(realRepoPath),
  });
  if ('problem' in report) {
    console.error(`antatlas-viz: ${report.problem}`);
    return 1;
  }
  console.log(report.text);
  return 0;
}

if (command === 'impact') {
  let exitCode: number;
  try {
    exitCode = runEditImpact();
  } catch (error) {
    // A map that cannot be read, or a path that cannot be read: as `check`, the exit code 2.
    console.error(`antatlas-viz: ${(error as Error).message}`);
    exitCode = 2;
  }
  await exitAfterOutput(exitCode);
}

/** The largest output of `card`: the card has at most 8,192 bytes in UTF-8 (S62b). */
const MAX_CARD_OUTPUT_BYTES = 8192;

/**
 * An error message with each line through `toOneLineValue`, without a cut. The error of a map that cannot be read
 * can show a value of the map: an id of the schema error, or a part of the bad JSON. A control character, for example
 * an escape sequence of the terminal, and a control of the text direction become a space (qa of S62c).
 */
function replaceControlCharacters(message: string): string {
  return message
    .split('\n')
    .map((line) => toOneLineValue(line, Number.POSITIVE_INFINITY))
    .join('\n');
}

/**
 * `antatlas-viz card` (S62c): the card of a feature for a coding agent, on stdout. `--feature` is the id or the exact
 * name of the feature. It needs only the stored map and git, not the entry file: the card shows the lines of the
 * functions in the working tree. Returns the exit code: 2 without a stored map, 1 when no feature or more than one
 * feature has the name, else 0. Each value of the map and of `--feature` in a message is on one line.
 */
function runFeatureCard(): number {
  const nameOrId = values.feature;
  if (!nameOrId) exitWithUsage('card needs --feature <name or id>');
  const realRepoPath = realpathSync(repoPath);
  const map = readMapFile(realRepoPath);
  if (!map) {
    console.error('antatlas-viz: the repo has no stored map. Run `antatlas-viz build` first.');
    return 2;
  }
  const features = findFeaturesByName(map, nameOrId);
  const [feature] = features;
  if (feature === undefined) {
    console.error(`antatlas-viz: No feature «${toOneLineValue(nameOrId)}» on the stored map.`);
    return 1;
  }
  if (features.length > 1) {
    const name = toOneLineValue(nameOrId);
    const formatFeature = ({ id, path }: FoundFeature) =>
      `  ${path.map((pathName) => toOneLineValue(pathName)).join(' › ')} — id ${toOneLineValue(id)}`;
    console.error(
      [
        `antatlas-viz: ${features.length} features have the name «${name}». Give the id of one with --feature:`,
        ...features.map(formatFeature),
      ].join('\n'),
    );
    return 1;
  }
  const card = makeFeatureCard(map, feature.id, makeFeatureCardReaders(realRepoPath));
  if (card === undefined) throw new Error(`no feature with the id ${toOneLineValue(feature.id)}`);
  // A line end only below the limit: the output has at most 8,192 bytes.
  process.stdout.write(Buffer.byteLength(card, 'utf8') < MAX_CARD_OUTPUT_BYTES ? `${card}\n` : card);
  return 0;
}

if (command === 'card') {
  let exitCode: number;
  try {
    exitCode = runFeatureCard();
  } catch (error) {
    // A map that cannot be read (bad JSON, a failed schema): as `impact`, the exit code 2.
    console.error(`antatlas-viz: ${replaceControlCharacters((error as Error).message)}`);
    exitCode = 2;
  }
  await exitAfterOutput(exitCode);
}

/**
 * `antatlas-viz context` (S68b): the card of a task for a coding agent, on stdout. The features come from a name of
 * the map in `--task`, else from the model. A task without a card prints `No card: <reason>`. Returns the exit code:
 * 2 without a stored map, else 0.
 */
async function runTaskContext(): Promise<number> {
  const task = values.task;
  if (!task) exitWithUsage('context needs --task <text>');
  const realRepoPath = realpathSync(repoPath);
  const map = readMapFile(realRepoPath);
  if (!map) {
    console.error('antatlas-viz: the repo has no stored map. Run `antatlas-viz build` first.');
    return 2;
  }
  const { decision } = await decideTaskCard({ realRepoPath, map, task });
  if ('reason' in decision) {
    process.stdout.write(`No card: ${replaceControlCharacters(decision.reason)}\n`);
    return 0;
  }
  const card = decision.text;
  // A line end only below the limit: the output has at most 8,192 bytes.
  process.stdout.write(Buffer.byteLength(card, 'utf8') < MAX_CARD_OUTPUT_BYTES ? `${card}\n` : card);
  return 0;
}

if (command === 'context') {
  let exitCode: number;
  try {
    exitCode = await runTaskContext();
  } catch (error) {
    // A map that cannot be read (bad JSON, a failed schema): as `card`, the exit code 2.
    console.error(`antatlas-viz: ${replaceControlCharacters((error as Error).message)}`);
    exitCode = 2;
  }
  await exitAfterOutput(exitCode);
}

/**
 * A date of `--since`, `--until` or `--compare`: a value of `Date.parse`, in milliseconds. A wrong date is a usage
 * error.
 */
function parseDateOption(name: string, text: string | undefined): number | undefined {
  if (text === undefined) return undefined;
  const time = Date.parse(text);
  if (Number.isNaN(time)) exitWithUsage(`not a date: --${name} ${text}`);
  return time;
}

/**
 * `antatlas-viz meter` (S61c): the work of Claude Code in the repo, from its session logs, also the logs of the
 * subagents (S61d). It needs no map and no entry file. Claude Code names the log folder of a project by the real path
 * of its folder. `--compare` gives two reports, before the date and from the date, each in the limits of `--since` and
 * `--until` (S61d).
 */
function runWorkMeter(): void {
  console.log(
    measureAgentWork(repoPath, {
      since: parseDateOption('since', values.since),
      until: parseDateOption('until', values.until),
      compare: parseDateOption('compare', values.compare),
    }),
  );
}

/**
 * The report of the meter: the command `meter` prints it, and the panel «Meter» of the board shows it. The times are
 * in milliseconds; an absent time has no limit.
 */
function measureAgentWork(
  repoFolder: string,
  { since, until, compare: compareTime }: { since?: number; until?: number; compare?: number },
): string {
  const period: WorkPeriod = { since, until };
  const logFolder = findAgentLogFolders(process.env, homedir()).find((folder) => folder.agent === 'claude-code');
  if (logFolder === undefined) throw new Error('no log folder of Claude Code');
  const realRepoPath = realpathSync(repoFolder);
  const sessions = readClaudeCodeSessions(logFolder.folder, realRepoPath);
  const promptHookDecisions = readPromptHookDecisions(realRepoPath);
  const formatPeriodReport = (reportPeriod: WorkPeriod) =>
    formatWorkReport(
      sessions.map((session) => ({
        id: session.id,
        ...(session.isSubagent ? { isSubagent: true as const } : {}),
        tasks: session.tasks.map((task) => countTaskWork(task, reportPeriod)),
        repoCards: countRepoCardWork(session, reportPeriod),
      })),
      selectPromptHookDecisions(promptHookDecisions, reportPeriod),
    );
  if (compareTime === undefined) return formatPeriodReport(period);
  const compareDate = new Date(compareTime).toISOString();
  const before: WorkPeriod = { since: period.since, until: Math.min(period.until ?? compareTime, compareTime) };
  const from: WorkPeriod = { since: Math.max(period.since ?? compareTime, compareTime), until: period.until };
  return [
    `Before ${compareDate}:`,
    formatPeriodReport(before),
    '',
    `From ${compareDate}:`,
    formatPeriodReport(from),
  ].join('\n');
}

/**
 * The decisions of `prompt-hook` for the meter (S68e): the records of `<git dir>/antatlas/task-cards.jsonl`, as plain
 * values. A repo without git, or without the file, has no decision. A line that is not JSON or does not fit the
 * schema is skipped.
 */
function readPromptHookDecisions(realRepoPath: string): PromptHookDecision[] {
  const gitFolder = readGitFolder(realRepoPath);
  if (gitFolder === undefined) return [];
  const recordFile = join(gitFolder, TASK_CARD_RECORD_PATH);
  if (!existsSync(recordFile)) return [];
  return readFileSync(recordFile, 'utf8')
    .split('\n')
    .flatMap((line): PromptHookDecision[] => {
      if (line.trim() === '') return [];
      let value: unknown;
      // The handler of one line: the hook can write the last line while the meter reads it.
      try {
        value = JSON.parse(line);
      } catch {
        return [];
      }
      const record = TaskCardRecordSchema.safeParse(value);
      // A record of `agent-hook` (S68f) is not a decision before a prompt of the user.
      if (!record.success || record.data.agentType !== undefined) return [];
      const at = Date.parse(record.data.time);
      if (Number.isNaN(at)) return [];
      const { modelMilliseconds } = record.data;
      return [
        {
          at,
          ...(modelMilliseconds === undefined ? {} : { modelMilliseconds }),
          ...('reason' in record.data ? { reason: record.data.reason } : {}),
        },
      ];
    });
}

if (command === 'meter') {
  let exitCode = 0;
  try {
    runWorkMeter();
  } catch (error) {
    // A log folder or a log file that cannot be read.
    console.error(`antatlas-viz: ${(error as Error).message}`);
    exitCode = 1;
  }
  await exitAfterOutput(exitCode);
}

let target: Target | undefined;
/** Why the working tree has no target: the status of the stored map tells it. */
let targetProblem = '';
try {
  target = findTarget(repoPath, values.entry);
} catch (error) {
  if (!(error instanceof EngineError)) throw error;
  // The server and `check` can read the stored map without the entry file of the working tree: for
  // example, HEAD is on a branch without it. The page then tells why the map cannot be updated.
  const canReadStoredMap = command === undefined || command === 'check';
  if (!canReadStoredMap || !hasStoredMap(repoPath)) exitWithUsage(error.message);
  targetProblem = error.message;
  const reader = command === 'check' ? 'The check reads' : 'The server shows';
  console.error(`antatlas-viz: ${error.message}. ${reader} the stored map.`);
}

/** The output of the commands and of the namer of the server. */
const consoleOutput = { info: console.log, error: console.error };

/** The namer with Claude Code: `build` and the automatic update of the page run it after the update of the map. */
const nameFeatures: FeatureNamer = (namerTarget, isCodeUnchanged) =>
  runNamer(namerTarget, consoleOutput, { isCodeUnchanged });

/** A command needs the target: without it, the start of the CLI already stopped with the usage. */
function findTargetOfCommand(): Target {
  if (!target) throw new Error('no target');
  return target;
}

if (command === 'name') {
  try {
    const { isComplete, describedFeatures } = await runNamer(findTargetOfCommand(), consoleOutput);
    // The new descriptions go into the stored map too, and their marks of old descriptions go away.
    // The update gets no namer: the namer does not run two times.
    const updateExitCode = await runMapUpdate(findTargetOfCommand(), values.branch, consoleOutput, {
      describedFeatures,
    });
    await exitAfterOutput(Math.max(isComplete ? 0 : 1, updateExitCode));
  } catch (error) {
    console.error(`antatlas-viz: ${(error as Error).message}`);
    await exitAfterOutput(1);
  }
}

if (command === 'check') {
  try {
    const mapStatus = target
      ? checkMapUpdate(target, values.branch)
      : checkStoredMapWithoutEntry(repoPath, values.branch, targetProblem);
    const splitExitCode = runSubFeatureCheck(repoPath, mapStatus, consoleOutput);
    const functionExitCode = target ? await runFunctionCheck(target, mapStatus, consoleOutput) : 0;
    await exitAfterOutput(Math.max(splitExitCode, functionExitCode));
  } catch (error) {
    console.error(`antatlas-viz: ${(error as Error).message}`);
    await exitAfterOutput(2);
  }
}

if (command === 'build') {
  try {
    await exitAfterOutput(
      await runMapUpdate(findTargetOfCommand(), values.branch, consoleOutput, { featureNamer: nameFeatures }),
    );
  } catch (error) {
    console.error(`antatlas-viz: ${(error as Error).message}`);
    await exitAfterOutput(1);
  }
}

const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) exitWithUsage(`not a port number: ${values.port}`);

const webFolder = fileURLToPath(new URL('../dist/web', import.meta.url));
const { branch, entry } = values;
/**
 * A new search each time: the working tree can change while the server runs. A commit can rename
 * or remove the entry file of the start. The search reads only a few files.
 */
const findServerTarget = (): Target => findTarget(repoPath, entry);
/** The language of the target at the start: it tells the files that can change the map. */
const startLanguage = target?.language;
const serverGitFolder = readGitFolder(repoPath);
/** The record file of `prompt-hook`: the server shows it on the board (S68d). */
const taskCardRecordFile = serverGitFolder === undefined ? undefined : join(serverGitFolder, TASK_CARD_RECORD_PATH);
const { url } = startServer({
  repoPath,
  findTarget: findServerTarget,
  port,
  webFolder,
  // The status counts the features that wait for a split with the rule of the namer (S36).
  loadMapStatus: () => {
    try {
      return checkMapUpdate(findServerTarget(), branch, countWaitingSplits);
    } catch (error) {
      // Without the entry file, the page shows the stored map: the status tells why the update
      // waits, and the edited files of the features of the map.
      if (!(error instanceof EngineError)) throw error;
      return checkStoredMapWithoutEntry(repoPath, branch, error.message, countWaitingSplits);
    }
  },
  updateMap: () => updateMap(findServerTarget(), branch, { featureNamer: nameFeatures }),
  reviewFeature: (review) => markFeatureReviewed(repoPath, review),
  reviewAllFeatures: (review) => markAllFeaturesReviewed(repoPath, review),
  // Git gives the changed lines of a marked feature (S50).
  readFeatureChanges: (request) =>
    readFeatureChanges(repoPath, request, {
      readChangesBetween: readFileChangesBetween,
      readLastChanges: readLastFileChanges,
    }),
  // The card of a feature of the map that the page shows (S62d): the same text as `card`, with the lines of the
  // working tree. The server does not import the feature that makes the card.
  readFeatureCard: (request) =>
    makeShownFeatureCard({ map: readMapFile(repoPath), ...request, readers: makeFeatureCardReaders(repoPath) }),
  // Without the entry file at the start, the language is not known: each file can be a change.
  watchCodeChanges: (onCodeChange) =>
    watchCodeChanges(repoPath, {
      isProjectFile: startLanguage && ((file) => file === FEATURE_FILE_PATH || startLanguage.canChangeMap(file)),
      mapFile: MAP_FILE_PATH,
      onCodeChange,
    }),
  // The session logs of Claude Code and Codex on this machine tell each search of the agents.
  watchAgentSearches: (onAgentSearch) =>
    watchAgentSearches(repoPath, { logFolders: findAgentLogFolders(process.env, homedir()), onAgentSearch }),
  // The board of the task cards (S68d): the records that `prompt-hook` writes, and the card of a typed task. A repo
  // without git has no record file.
  readTaskCardRecordText: () => (taskCardRecordFile === undefined ? '' : readTaskCardRecordText(taskCardRecordFile)),
  followTaskCardRecords: (onChange) =>
    taskCardRecordFile === undefined ? { close: () => {} } : followTaskCardRecords(taskCardRecordFile, onChange),
  previewTaskCard,
  // The panel «Meter» of the board: the same report as the command `meter`.
  measureAgentWork: (period) => measureAgentWork(repoPath, period),
});
const targetText = target
  ? `${target.language.id}, ${target.entryFiles.length === 1 ? 'entry' : 'entries'} ${target.entryFiles.join(', ')}`
  : 'no entry file';
console.log(`antatlas-viz: ${url} — repo ${repoPath}, ${targetText}, branch ${branch}`);
