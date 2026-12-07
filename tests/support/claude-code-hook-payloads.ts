// biome-ignore-all lint/suspicious/noTemplateCurlyInString: the recorded texts are code of the files, not templates.
// The real inputs of the hook `PostToolUse` of Claude Code 2.1.332 (S60a). `claude -p --model haiku` made the edits
// in a temporary folder, and the hook wrote its stdin into a file. The folder of the project, the session and the ids
// are neutral values. The order is the order of the record.

/** The folder of the project of the record. */
export const RECORDED_PROJECT_FOLDER = '/work/project';

/** An `Edit` of the lines 40-41 of `findChangedFunctions` in `src/update-code-map/find-changed-functions.ts`. */
export const EDIT_PAYLOAD = {
  session_id: '00000000-0000-4000-8000-000000000001',
  transcript_path: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000001.jsonl',
  cwd: '/work/project',
  prompt_id: '00000000-0000-4000-8000-000000000002',
  permission_mode: 'acceptEdits',
  effort: {
    level: 'medium',
  },
  hook_event_name: 'PostToolUse',
  tool_name: 'Edit',
  tool_input: {
    file_path: '/work/project/src/update-code-map/find-changed-functions.ts',
    old_string: '  const functionsByFile = listFunctionsByFile(map);\n  const functionKeys = new Set<string>();',
    new_string:
      '  const functionsByFile = listFunctionsByFile(map); // each file\n  const functionKeys = new Set<string>(); // the changed functions',
    replace_all: false,
  },
  tool_response: {
    filePath: 'src/update-code-map/find-changed-functions.ts',
    oldString: '  const functionsByFile = listFunctionsByFile(map);\n  const functionKeys = new Set<string>();',
    newString:
      '  const functionsByFile = listFunctionsByFile(map); // each file\n  const functionKeys = new Set<string>(); // the changed functions',
    originalFile:
      "import type { CodeMap, TreeNode } from '../code-map-contract/code-map-schema.ts';\nimport {\n  findInnermostFunctions,\n  listFunctionsByFile,\n  toFunctionKey,\n} from '../code-map-contract/find-function-at-line.ts';\nimport type { FileLineChanges } from './parse-file-diff.ts';\n\n/**\n * The changed code between a commit and the commit of the map (S52). A changed line belongs to the\n * innermost function whose lines hold it. A changed line outside each function is a change of the\n * top-level code of its file: an import, a constant or a type.\n */\nexport interface ChangedCode {\n  /** The changed functions, as `toFunctionKey` of their node in the map. */\n  functionKeys: ReadonlySet<string>;\n  /** The files with a changed or a removed line outside each function. */\n  topLevelFiles: ReadonlySet<string>;\n  /**\n   * The files with an added or a changed top-level line and no changed function: a change of a constant or of a\n   * type. The engine does not know which functions use it: each function of the file counts.\n   */\n  topLevelOnlyFiles: ReadonlySet<string>;\n  /** The changed files that did not exist at the earlier commit. */\n  addedFiles: ReadonlySet<string>;\n}\n\n/**\n * The changed functions of the map from the changed lines of each file (S52). The functions come from the\n * nodes of the tree and of `unreached` with `endLine`. A removed place belongs to the innermost function that\n * holds the line before it and the line after it: else the removed lines were outside each function. Such a\n * removal changes the top-level code of the file, but not each function of the file (qa of S53): a removed\n * function, constant or type changes only the code that used it, and that code changed too.\n */\nexport function findChangedFunctions(\n  map: Pick<CodeMap, 'root' | 'unreached'>,\n  linesByFile: ReadonlyMap<string, FileLineChanges>,\n  addedFiles: ReadonlySet<string>,\n): ChangedCode {\n  const functionsByFile = listFunctionsByFile(map);\n  const functionKeys = new Set<string>();\n  const topLevelFiles = new Set<string>();\n  const topLevelOnlyFiles = new Set<string>();\n  for (const [file, { addedLines, removalPoints }] of linesByFile) {\n    const functions = functionsByFile.get(file) ?? [];\n    let hasChangedFunction = false;\n    let hasAddedTopLevelLine = false;\n    const addChange = (holders: readonly TreeNode[], isAddedLine: boolean): void => {\n      for (const holder of holders) functionKeys.add(toFunctionKey(holder));\n      if (holders.length > 0) {\n        hasChangedFunction = true;\n        return;\n      }\n      topLevelFiles.add(file);\n      if (isAddedLine) hasAddedTopLevelLine = true;\n    };\n    for (const line of addedLines) addChange(findInnermostFunctions(functions, line, line), true);\n    for (const line of removalPoints) addChange(findInnermostFunctions(functions, line, line + 1), false);\n    if (hasAddedTopLevelLine && !hasChangedFunction) topLevelOnlyFiles.add(file);\n  }\n  return { functionKeys, topLevelFiles, topLevelOnlyFiles, addedFiles };\n}\n",
    structuredPatch: [
      {
        oldStart: 37,
        oldLines: 8,
        newStart: 37,
        newLines: 8,
        lines: [
          '   linesByFile: ReadonlyMap<string, FileLineChanges>,',
          '   addedFiles: ReadonlySet<string>,',
          ' ): ChangedCode {',
          '-  const functionsByFile = listFunctionsByFile(map);',
          '-  const functionKeys = new Set<string>();',
          '+  const functionsByFile = listFunctionsByFile(map); // each file',
          '+  const functionKeys = new Set<string>(); // the changed functions',
          '   const topLevelFiles = new Set<string>();',
          '   const topLevelOnlyFiles = new Set<string>();',
          '   for (const [file, { addedLines, removalPoints }] of linesByFile) {',
        ],
      },
    ],
    userModified: false,
    replaceAll: false,
  },
  tool_use_id: 'toolu_00000000000000000000000001',
  duration_ms: 9,
};

/** An `Edit` with `replace_all` in `src/greeting.ts`: one line of `greet` and one line of `farewell`, two parts. */
export const REPLACE_ALL_EDIT_PAYLOAD = {
  session_id: '00000000-0000-4000-8000-000000000001',
  transcript_path: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000001.jsonl',
  cwd: '/work/project',
  prompt_id: '00000000-0000-4000-8000-000000000002',
  permission_mode: 'acceptEdits',
  effort: {
    level: 'medium',
  },
  hook_event_name: 'PostToolUse',
  tool_name: 'Edit',
  tool_input: {
    file_path: '/work/project/src/greeting.ts',
    old_string: '  return text;',
    new_string: '  return text.trim();',
    replace_all: true,
  },
  tool_response: {
    filePath: 'src/greeting.ts',
    oldString: '  return text;',
    newString: '  return text.trim();',
    originalFile:
      '// The texts of a greeting.\n\nexport function greet(name: string): string {\n  const text = `Hello, ${name}`;\n  return text;\n}\n\n// A short pause in the file.\n// It keeps the two functions apart.\n// The diff then has two parts.\n// One part for each function.\n\nexport function farewell(name: string): string {\n  const text = `Goodbye, ${name}`;\n  return text;\n}\n',
    structuredPatch: [
      {
        oldStart: 2,
        oldLines: 7,
        newStart: 2,
        newLines: 7,
        lines: [
          ' ',
          ' export function greet(name: string): string {',
          '   const text = `Hello, ${name}`;',
          '-  return text;',
          '+  return text.trim();',
          ' }',
          ' ',
          ' // A short pause in the file.',
        ],
      },
      {
        oldStart: 12,
        oldLines: 5,
        newStart: 12,
        newLines: 5,
        lines: [
          ' ',
          ' export function farewell(name: string): string {',
          '   const text = `Goodbye, ${name}`;',
          '-  return text;',
          '+  return text.trim();',
          ' }',
        ],
      },
    ],
    userModified: false,
    replaceAll: true,
  },
  tool_use_id: 'toolu_00000000000000000000000002',
  duration_ms: 5,
};

/** A `Write` of the existing file `src/greeting.ts` (`type: 'update'`): one changed line of `farewell`. */
export const UPDATE_WRITE_PAYLOAD = {
  session_id: '00000000-0000-4000-8000-000000000001',
  transcript_path: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000001.jsonl',
  cwd: '/work/project',
  prompt_id: '00000000-0000-4000-8000-000000000002',
  permission_mode: 'acceptEdits',
  effort: {
    level: 'medium',
  },
  hook_event_name: 'PostToolUse',
  tool_name: 'Write',
  tool_input: {
    file_path: '/work/project/src/greeting.ts',
    content:
      '// The texts of a greeting.\n\nexport function greet(name: string): string {\n  const text = `Hello, ${name}`;\n  return text.trim();\n}\n\n// A short pause in the file.\n// It keeps the two functions apart.\n// The diff then has two parts.\n// One part for each function.\n\nexport function farewell(name: string): string {\n  const text = `Bye, ${name}`;\n  return text.trim();\n}\n',
  },
  tool_response: {
    type: 'update',
    filePath: 'src/greeting.ts',
    content:
      '// The texts of a greeting.\n\nexport function greet(name: string): string {\n  const text = `Hello, ${name}`;\n  return text.trim();\n}\n\n// A short pause in the file.\n// It keeps the two functions apart.\n// The diff then has two parts.\n// One part for each function.\n\nexport function farewell(name: string): string {\n  const text = `Bye, ${name}`;\n  return text.trim();\n}\n',
    structuredPatch: [
      {
        oldStart: 11,
        oldLines: 6,
        newStart: 11,
        newLines: 6,
        lines: [
          ' // One part for each function.',
          ' ',
          ' export function farewell(name: string): string {',
          '-  const text = `Goodbye, ${name}`;',
          '+  const text = `Bye, ${name}`;',
          '   return text.trim();',
          ' }',
        ],
      },
    ],
    originalFile:
      '// The texts of a greeting.\n\nexport function greet(name: string): string {\n  const text = `Hello, ${name}`;\n  return text.trim();\n}\n\n// A short pause in the file.\n// It keeps the two functions apart.\n// The diff then has two parts.\n// One part for each function.\n\nexport function farewell(name: string): string {\n  const text = `Goodbye, ${name}`;\n  return text.trim();\n}\n',
    userModified: false,
  },
  tool_use_id: 'toolu_00000000000000000000000003',
  duration_ms: 2,
};

/** A `Write` of a new file (`type: 'create'`): the patch is empty. */
export const CREATE_WRITE_PAYLOAD = {
  session_id: '00000000-0000-4000-8000-000000000001',
  transcript_path: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000001.jsonl',
  cwd: '/work/project',
  prompt_id: '00000000-0000-4000-8000-000000000002',
  permission_mode: 'acceptEdits',
  effort: {
    level: 'medium',
  },
  hook_event_name: 'PostToolUse',
  tool_name: 'Write',
  tool_input: {
    file_path: '/work/project/src/new-file.ts',
    content: 'export const newValue = 1;\n',
  },
  tool_response: {
    type: 'create',
    filePath: 'src/new-file.ts',
    content: 'export const newValue = 1;\n',
    structuredPatch: [],
    originalFile: null,
    userModified: false,
  },
  tool_use_id: 'toolu_00000000000000000000000004',
  duration_ms: 1,
};

// The real inputs of the hook `PostToolUse` after the searches of Claude Code 2.1.332 (S63a). `claude -p --model
// haiku` made the calls in a temporary folder with `src/a.ts`, and the hook wrote its stdin into a file. The folder of
// the project, the session and the ids are neutral values.

/** A `Bash` call of `grep -rn findChangedFunctions src`. */
export const BASH_GREP_SEARCH_PAYLOAD = {
  session_id: '00000000-0000-4000-8000-000000000003',
  transcript_path: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000003.jsonl',
  cwd: '/work/project',
  prompt_id: '00000000-0000-4000-8000-000000000004',
  permission_mode: 'default',
  effort: {
    level: 'medium',
  },
  hook_event_name: 'PostToolUse',
  tool_name: 'Bash',
  tool_input: {
    command: 'grep -rn findChangedFunctions src',
    description: 'Search src for findChangedFunctions',
  },
  tool_response: {
    stdout: 'src/a.ts:1:export function findChangedFunctions() {',
    stderr: '',
    interrupted: false,
    isImage: false,
    noOutputExpected: false,
  },
  tool_use_id: 'toolu_00000000000000000000000005',
  duration_ms: 156,
};

/** A `Grep` call with the pattern `findChangedFunctions` and no path: the search is in `cwd`. */
export const GREP_TOOL_SEARCH_PAYLOAD = {
  session_id: '00000000-0000-4000-8000-000000000003',
  transcript_path: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000003.jsonl',
  cwd: '/work/project',
  prompt_id: '00000000-0000-4000-8000-000000000004',
  permission_mode: 'default',
  effort: {
    level: 'medium',
  },
  hook_event_name: 'PostToolUse',
  tool_name: 'Grep',
  tool_input: {
    pattern: 'findChangedFunctions',
    output_mode: 'content',
  },
  tool_response: {
    mode: 'content',
    numFiles: 0,
    filenames: [],
    content: 'src/a.ts:1:export function findChangedFunctions() {',
    numLines: 1,
    totalLines: 1,
  },
  tool_use_id: 'toolu_00000000000000000000000006',
  duration_ms: 21,
};

/** A `Bash` call of `git log --oneline -3`: not a search. */
export const BASH_GIT_LOG_PAYLOAD = {
  session_id: '00000000-0000-4000-8000-000000000003',
  transcript_path: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000003.jsonl',
  cwd: '/work/project',
  prompt_id: '00000000-0000-4000-8000-000000000004',
  permission_mode: 'default',
  effort: {
    level: 'medium',
  },
  hook_event_name: 'PostToolUse',
  tool_name: 'Bash',
  tool_input: {
    command: 'git log --oneline -3',
    description: 'Show last three commits',
  },
  tool_response: {
    stdout: '84d9cfd init',
    stderr: '',
    interrupted: false,
    isImage: false,
    noOutputExpected: false,
  },
  tool_use_id: 'toolu_00000000000000000000000007',
  duration_ms: 29,
};

/**
 * The real input of the hook `SessionStart` of Claude Code 2.1.332 at the start of `claude -p --model haiku "Say OK"`
 * (S67a). The hook wrote its stdin into a file. The folder of the project and the session are neutral values.
 */
export const SESSION_START_PAYLOAD = {
  session_id: '00000000-0000-4000-8000-000000000005',
  transcript_path: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000005.jsonl',
  cwd: '/work/project',
  hook_event_name: 'SessionStart',
  source: 'startup',
};

/**
 * The real input of the hook `UserPromptSubmit` of Claude Code 2.1.332 for a task in Russian in `claude -p --model haiku`
 * (S68c). The hook wrote its stdin into a file. The folder of the project and the session are neutral values.
 */
export const PROMPT_SUBMIT_PAYLOAD = {
  session_id: '00000000-0000-4000-8000-000000000006',
  transcript_path: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000006.jsonl',
  cwd: '/work/project',
  prompt_id: '00000000-0000-4000-8000-000000000007',
  permission_mode: 'default',
  hook_event_name: 'UserPromptSubmit',
  prompt: 'Измени отображение карточки функции на странице карты: покажи файлы функции. Ответь только словом OK.',
};

/**
 * The real input of the hook `PreToolUse` on the tool `Agent` of Claude Code 2.1.332 in `claude -p --model haiku`,
 * when the main agent starts a subagent (S68f). The hook wrote its stdin into a file. The folder of the project, the
 * session and the ids are neutral values.
 */
export const AGENT_START_PAYLOAD = {
  session_id: '00000000-0000-4000-8000-000000000008',
  transcript_path: '/home/user/.claude/projects/-work-project/00000000-0000-4000-8000-000000000008.jsonl',
  cwd: '/work/project',
  prompt_id: '00000000-0000-4000-8000-000000000009',
  permission_mode: 'default',
  effort: { level: 'medium' },
  hook_event_name: 'PreToolUse',
  tool_name: 'Agent',
  tool_input: {
    description: 'Echo task prompt (run 1)',
    prompt: 'Repeat back the full text of your task prompt exactly, then stop. Use no tools.',
    subagent_type: 'general-purpose',
    run_in_background: false,
  },
  tool_use_id: 'toolu_00000000000000000000000a',
};
