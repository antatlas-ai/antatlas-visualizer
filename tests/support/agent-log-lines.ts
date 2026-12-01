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
