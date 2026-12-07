// The lines of the session logs of the agents, for the tests. They have the structure of the real
// records of Claude Code and Codex, without the ids of a person and without the fields that the
// reader does not use.

/** The record of a tool call of Claude Code: it comes before the tool runs. */
export function claudeCodeCall(options: {
  id: string;
  tool: string;
  input: Record<string, unknown>;
  cwd: string;
  at: string;
}): string {
  return JSON.stringify({
    parentUuid: 'parent-1',
    isSidechain: false,
    type: 'assistant',
    message: {
      model: 'claude-test',
      id: 'message-1',
      type: 'message',
      role: 'assistant',
      content: [{ type: 'tool_use', id: options.id, name: options.tool, input: options.input }],
    },
    uuid: 'record-1',
    timestamp: options.at,
    cwd: options.cwd,
    sessionId: 'session-1',
    version: '2.1.0',
  });
}

/** The record of the result of a tool call of Claude Code: it comes after the tool stops. */
export function claudeCodeResult(options: {
  id: string;
  output: string;
  cwd: string;
  at: string;
  isTextList?: boolean;
}): string {
  const content = options.isTextList ? [{ type: 'text', text: options.output }] : options.output;
  return JSON.stringify({
    parentUuid: 'record-1',
    isSidechain: false,
    type: 'user',
    message: { role: 'user', content: [{ tool_use_id: options.id, type: 'tool_result', content, is_error: false }] },
    uuid: 'record-2',
    timestamp: options.at,
    toolUseResult: { stdout: options.output, stderr: '', interrupted: false, isImage: false },
    cwd: options.cwd,
    sessionId: 'session-1',
  });
}

/**
 * The record of a command of Codex: one record after the end, with the times of the start and of the end.
 * A text command runs in the shell; a list of words runs the program without a shell.
 */
export function codexCommand(options: {
  id: string;
  command: string | string[];
  cwd: string;
  output: string;
  startedAt: number;
  endedAt: number;
}): string {
  return JSON.stringify({
    timestamp: new Date(options.endedAt).toISOString(),
    type: 'event_msg',
    payload: {
      type: 'item_completed',
      thread_id: 'thread-1',
      turn_id: 'turn-1',
      item: {
        type: 'CommandExecution',
        id: options.id,
        process_id: '1',
        command: typeof options.command === 'string' ? ['/bin/zsh', '-lc', options.command] : options.command,
        cwd: new URL(`file://${options.cwd}`).href,
        parsed_cmd: [{ type: 'unknown', cmd: [options.command].flat().join(' ') }],
        source: 'unified_exec_startup',
        status: 'completed',
        aggregated_output: options.output,
        exit_code: 0,
        duration: { secs: 0, nanos: (options.endedAt - options.startedAt) * 1_000_000 },
      },
      started_at_ms: options.startedAt,
      completed_at_ms: options.endedAt,
    },
  });
}

/** The token counts of an answer of Claude Code (S61b). */
export interface ClaudeCodeUsage {
  input: number;
  cacheRead: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  output: number;
}

const NO_USAGE: ClaudeCodeUsage = { input: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0, output: 0 };

/**
 * The fields of a record of the log of a subagent (S61d): `<session id>/subagents/agent-<agent id>.jsonl`. Its
 * records have the `sessionId` of the parent session. Without `agentId`: the fields of a session of the user.
 */
function sidechainFields(agentId: string | undefined): Record<string, unknown> {
  return agentId === undefined ? { isSidechain: false } : { isSidechain: true, agentId };
}

/**
 * One line of an answer of the model in the log of Claude Code, with the message id and the usage (S61b). An answer
 * with more than one part has one line for each part, with the same message id and the same usage.
 * `hasCacheTimes: false` gives the usage of an older log: only the sum of the cache writes. `agentId` gives a line of
 * the log of a subagent (S61d).
 */
export function claudeCodeAnswer(options: {
  messageId: string;
  at: string;
  cwd?: string;
  model?: string;
  usage?: Partial<ClaudeCodeUsage>;
  hasCacheTimes?: boolean;
  parts?: unknown[];
  sessionId?: string;
  agentId?: string;
}): string {
  const usage = { ...NO_USAGE, ...options.usage };
  const cacheCreation = {
    ephemeral_5m_input_tokens: usage.cacheWrite5m,
    ephemeral_1h_input_tokens: usage.cacheWrite1h,
  };
  return JSON.stringify({
    parentUuid: 'parent-1',
    ...sidechainFields(options.agentId),
    message: {
      model: options.model ?? 'claude-test',
      id: options.messageId,
      type: 'message',
      role: 'assistant',
      content: options.parts ?? [{ type: 'text', text: 'An answer.' }],
      stop_reason: 'end_turn',
      usage: {
        input_tokens: usage.input,
        cache_creation_input_tokens: usage.cacheWrite5m + usage.cacheWrite1h,
        cache_read_input_tokens: usage.cacheRead,
        output_tokens: usage.output,
        ...(options.hasCacheTimes === false ? {} : { cache_creation: cacheCreation }),
        service_tier: 'standard',
      },
    },
    type: 'assistant',
    uuid: `record-${options.messageId}`,
    timestamp: options.at,
    cwd: options.cwd ?? '/work/repo',
    sessionId: options.sessionId ?? 'session-1',
    version: '2.1.0',
  });
}

/** A tool call of an answer of Claude Code: one part of its content. */
export function claudeCodeToolUse(id: string, tool: string, input: Record<string, unknown>): unknown {
  return { type: 'tool_use', id, name: tool, input };
}

/**
 * A user record of Claude Code with a text: a prompt of the user, or a message of the harness (S61b). A list of texts
 * gives a list of text parts. `isMeta` and `isCompactSummary` mark the messages of the harness. `agentId` gives a
 * record of the log of a subagent: its first prompt is the prompt of the agent (S61d).
 */
export function claudeCodeUserText(options: {
  text: string | string[];
  at: string;
  isMeta?: boolean;
  isCompactSummary?: boolean;
  sessionId?: string;
  agentId?: string;
}): string {
  const content = Array.isArray(options.text) ? options.text.map((text) => ({ type: 'text', text })) : options.text;
  return JSON.stringify({
    parentUuid: 'parent-1',
    ...sidechainFields(options.agentId),
    type: 'user',
    message: { role: 'user', content },
    ...(options.isMeta ? { isMeta: true } : {}),
    ...(options.isCompactSummary ? { isCompactSummary: true } : {}),
    uuid: 'record-user',
    timestamp: options.at,
    cwd: '/work/repo',
    sessionId: options.sessionId ?? 'session-1',
    version: '2.1.0',
  });
}

/** A prompt of the user: the text that the user typed. With `agentId`: the prompt of a subagent (S61d). */
export function claudeCodePrompt(options: {
  text: string | string[];
  at: string;
  sessionId?: string;
  agentId?: string;
}): string {
  return claudeCodeUserText(options);
}

/**
 * The record of the additional context of a hook of Claude Code, after the result of the tool call `toolUseId`
 * (S61d). The hook `edit-hook` of an `Edit` gives `hookName: 'PostToolUse:Edit'` (the default) and its report as the
 * text. Claude Code writes the record of the hook `hook_success` with the output of the hook before it.
 */
export function claudeCodeHookContext(options: {
  toolUseId: string;
  text: string;
  at: string;
  hookName?: string;
  sessionId?: string;
  agentId?: string;
}): string {
  const hookName = options.hookName ?? 'PostToolUse:Edit';
  return JSON.stringify({
    parentUuid: 'record-hook-success',
    ...sidechainFields(options.agentId),
    attachment: {
      type: 'hook_additional_context',
      content: [options.text],
      hookName,
      toolUseID: options.toolUseId,
      hookEvent: hookName.split(':')[0],
      hookKinds: ['ProjectHookText'],
    },
    type: 'attachment',
    uuid: 'record-hook-context',
    timestamp: options.at,
    cwd: '/work/repo',
    sessionId: options.sessionId ?? 'session-1',
    version: '2.1.0',
  });
}

/**
 * The real reports of `edit-hook` on this repo (S61d), at the commit 292dc9b of the map: the additional context of
 * the hook after an `Edit` of the build of S61d, and the output of `impact` for a function with many callers.
 */
export const EDIT_HOOK_REPORTS = {
  /** Two functions; a function with a test file and a function without one. */
  twoFunctions: [
    'The impact of the edit of src/measure-agent-work/format-work-report.ts 32-32, 43-46, removal after 36 (the map at 292dc9b):',
    'formatWorkReport — src/measure-agent-work/format-work-report.ts:20 · «Write the agent work report»',
    '  called by 1:',
    '    runWorkMeter — bin/antatlas-viz.ts:291 · «Agent work meter»',
    '  other features 1: «Agent work meter»',
    '  tests 1:',
    '    tests/format-work-report.test.ts (unit)',
    'tokenCost — src/measure-agent-work/format-work-report.ts:29 · «Write the agent work report»',
    '  called by 1:',
    '    formatWorkReport — src/measure-agent-work/format-work-report.ts:20 · «Write the agent work report»',
    '  tests: none',
  ].join('\n'),
  /** A caller that is the top-level code of a file, no test, and the lines of new code. */
  topLevelCaller: [
    'The impact of the edit of bin/antatlas-viz.ts 282-282, 291-294, 301-301, 305-324 (the map at 292dc9b):',
    'runWorkMeter — bin/antatlas-viz.ts:291 · «Agent work meter»',
    '  called by 1:',
    '    top-level code — bin/antatlas-viz.ts · in no feature',
    '  tests: none',
    'lines 282-282 of bin/antatlas-viz.ts are in no function of the map: new code or top-level code',
    'lines 291-294 of bin/antatlas-viz.ts are in no function of the map: new code or top-level code',
  ].join('\n'),
  /** The methods of a class as the callers of a method. */
  classMethods: [
    'The impact of the edit of src/build-code-map/read-call-graph/languages/typescript/open-call-graph.ts 367-368 (the map at 292dc9b):',
    'TypeScriptCallGraph.toCodeFunction — src/build-code-map/read-call-graph/languages/typescript/open-call-graph.ts:367 · «Create the map entry of a function»',
    '  called by 4:',
    '    TypeScriptCallGraph.findReferencedFunction — src/build-code-map/read-call-graph/languages/typescript/open-call-graph.ts:282 · «Find the function behind a reference»',
    '    TypeScriptCallGraph.findNamedFunctions — src/build-code-map/read-call-graph/languages/typescript/open-call-graph.ts:197 · «Find functions named without a call»',
    '    TypeScriptCallGraph.findFunctionsOfName — src/build-code-map/read-call-graph/languages/typescript/open-call-graph.ts:265 · «Match a name to its functions»',
    '    TypeScriptCallGraph.listFunctions — src/build-code-map/read-call-graph/languages/typescript/open-call-graph.ts:218 · «List all functions of the repository»',
    '  other features 4: «Find the function behind a reference», «Find functions named without a call», «Match a name to its functions», «List all functions of the repository»',
    '  tests: none',
  ].join('\n'),
  /** More than 5 callers: the list shows 5, then «and 2 more». */
  manyCallers: [
    'The impact of the edit of src/analysed-repo/repo-files.ts 37-37 (the map at 292dc9b):',
    'readRepoFile — src/analysed-repo/repo-files.ts:36 · «Read entry files from package settings»',
    '  called by 7:',
    '    readPackageEntryFiles — src/build-code-map/read-call-graph/languages/typescript/find-entry-files.ts:68 · «Read entry files from package settings»',
    '    findPageEntryFiles — src/build-code-map/read-call-graph/languages/typescript/find-page-entry-files.ts:27 · «Find web page entry scripts»',
    '    readMapFile — src/analysed-repo/map-file.ts:15 · «Read the stored map file»',
    '    runEditHook — bin/antatlas-viz.ts:156 · «Claude Code edit hook»',
    '    readFeatureFile — src/analysed-repo/feature-file.ts:10 · «Read the feature file»',
    '    and 2 more',
    '  other features 6: «Find web page entry scripts», «Read the stored map file», «Claude Code edit hook», «Read the feature file», «Automatic feature texts», and 1 more',
    '  tests: none',
  ].join('\n'),
};

/** The text of the real repo card of `REPO_CARD_RECORD` (S67c), with the path `/work/repo`: 1,474 bytes in UTF-8. */
export const REPO_CARD_TEXT = [
  'AntAtlas card of the repo',
  'Map: aab2761 of main, 2026-12-07T13:36:15Z',
  'Top features 28:',
  ...[
    'Stored map file',
    'Code map engine',
    'Agent card for the map page',
    'Feature naming with AI',
    'Feature change review',
    'Code map web viewer',
    'Stored map updates',
    'Claude Code hook setup',
    'Edit impact report',
    'Feature card for agents',
    'Agent work meter',
    'Repository target detection',
    'Automatic feature texts',
    'Command project target',
    'Map build command',
    'Feature split check',
    'Map completeness check',
    'Live project target search',
    'Feature change details',
    'Live code changes',
    'Live agent searches',
    'Agent log search readers',
    'Claude Code edit hook',
    'Claude Code search hook',
    'Changed lines of a feature',
    'Project change filter',
    'Agent search feed',
    'Interactive map page',
  ].map((name) => `  ${name}`),
  'Uncommitted files on the map 11:',
  ...[
    'bin/antatlas-viz.ts',
    'src/install-agent-hooks/add-agent-hooks.ts',
    'src/install-agent-hooks/agent-hook-settings-schema.ts',
    'src/install-agent-hooks/format-hook-changes.ts',
    'src/install-agent-hooks/index.ts',
    'src/install-agent-hooks/make-agent-hook.ts',
    'src/install-agent-hooks/remove-agent-hooks.ts',
    'src/show-code-map/web-page/map-view/MetroMapList.tsx',
    'src/show-code-map/web-page/map-view/list-feature-tags.ts',
    'src/update-code-map/index.ts',
    'and 1 more',
  ].map((file) => `  ${file}`),
  'After each edit and each search for a function name, a hook tells the callers, their features and the tests of the function.',
  "The card of one feature: node '/work/repo/bin/antatlas-viz.ts' card --repo '/work/repo' --feature '<name>'",
].join('\n');

/**
 * The real record of the repo card of `session-hook` in the log of a session of this repo (S67c): the session of the
 * «Done when» of S67a. The path of the repo is `/work/repo`, and the field `rendered` (the same text in a system
 * reminder) is not in it. The record `hook_success` before it has the name `SessionStart:startup` and the output of
 * the hook as JSON: the meter does not read it.
 */
export const REPO_CARD_RECORD = JSON.stringify({
  parentUuid: '22546763-92e8-4117-9e19-108188cefa27',
  isSidechain: false,
  attachment: {
    type: 'hook_additional_context',
    content: [REPO_CARD_TEXT],
    hookName: 'SessionStart',
    toolUseID: 'SessionStart',
    hookEvent: 'SessionStart',
    hookKinds: ['ProjectHookText'],
  },
  type: 'attachment',
  uuid: '1e5a6ac8-c4b9-4c12-8013-2024f338d5ed',
  timestamp: '2026-12-07T13:46:38.615Z',
  renderedRole: 'system',
  userType: 'external',
  entrypoint: 'sdk-cli',
  cwd: '/work/repo',
  sessionId: '655d0eb5-16f5-46f2-8a77-04491bc03988',
  version: '2.1.332',
  gitBranch: 'main',
  dataFlowOn: true,
});

/**
 * The record of the card of a task of `prompt-hook` (S68e), in the shape of a real record of a session of this repo
 * (Claude Code 2.1.332): the session of the check of S68g. The path of the repo is `/work/repo`, and the field
 * `rendered` (the same text in a system reminder) is not in it. Claude Code writes it after the prompt record, before
 * the first API call of the task.
 */
export function claudeCodeTaskCardRecord(text: string, at: string): string {
  return JSON.stringify({
    parentUuid: '4bbf8636-4f04-493e-8434-a4659596e880',
    isSidechain: false,
    attachment: {
      type: 'hook_additional_context',
      content: [text],
      hookName: 'UserPromptSubmit',
      toolUseID: 'hook-b77e7b09-7191-4c14-bde0-96c919c5c4f4',
      hookEvent: 'UserPromptSubmit',
      hookKinds: ['ProjectHookText'],
    },
    type: 'attachment',
    uuid: '4d13f221-cfbd-48cd-8a81-8cfd54a8ad57',
    timestamp: at,
    renderedRole: 'system',
    userType: 'external',
    entrypoint: 'sdk-cli',
    cwd: '/work/repo',
    sessionId: 'session-1',
    version: '2.1.332',
    gitBranch: 'main',
    dataFlowOn: true,
  });
}

/**
 * A real report of `search-hook` on this repo (S63b), at the commit 47364da of the map: the additional context of the
 * hook after a `Grep` for `readImpactReport`.
 */
export const SEARCH_HOOK_REPORT = [
  'The functions of the map with the searched name readImpactReport (the map at 47364da):',
  'readImpactReport — src/measure-agent-work/read-impact-report.ts:34 · «Read names from edit reports»',
  '  called by 1:',
  '    countTaskWork — src/measure-agent-work/count-task-work.ts:105 · «Agent work meter»',
  '  other features 1: «Agent work meter»',
  '  tests 1:',
  '    tests/read-impact-report.test.ts (unit)',
].join('\n');

/** A slash command of the user, as Claude Code writes it:`/clear` gives `claudeCodeSlashCommand('clear', '', at)`. */
export function claudeCodeSlashCommand(name: string, args: string, at: string, sessionId?: string): string {
  const text = `<command-message>${name}</command-message>\n<command-name>/${name}</command-name>\n<command-args>${args}</command-args>`;
  return claudeCodeUserText({ text, at, sessionId });
}

/** A message of the harness with `isMeta`, for example the text of a skill. */
export function claudeCodeMetaRecord(text: string, at: string): string {
  return claudeCodeUserText({ text, at, isMeta: true });
}

/** The notification of a background task that stopped: the harness writes it as a user record. */
export function claudeCodeTaskNotification(at: string): string {
  const text =
    '<task-notification>\n<task-id>task-1</task-id>\n<status>completed</status>\n' +
    '<summary>Background command "Run the tests" completed (exit code 0)</summary>\n</task-notification>';
  return claudeCodeUserText({ text, at });
}

/** The summary of the earlier conversation after a compaction of the context. */
export function claudeCodeCompactSummary(at: string): string {
  const text = 'This session is being continued from a previous conversation that ran out of context. The summary…';
  return claudeCodeUserText({ text, at, isCompactSummary: true });
}

/** The mark of a compaction of the context in the session log of Claude Code 2.1.332 (S68c). */
export function claudeCodeCompactBoundary(at: string): string {
  return JSON.stringify({
    parentUuid: null,
    logicalParentUuid: 'record-before-compaction',
    isSidechain: false,
    type: 'system',
    subtype: 'compact_boundary',
    content: 'Conversation compacted',
    isMeta: false,
    timestamp: at,
    uuid: 'record-compact-boundary',
    level: 'info',
    compactMetadata: { trigger: 'auto', preTokens: 207492 },
    userType: 'external',
    entrypoint: 'cli',
    cwd: '/work/repo',
    sessionId: 'session-1',
    version: '2.1.332',
  });
}
