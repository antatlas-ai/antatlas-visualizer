import type { AgentHookSettings, Hook, HookGroup } from './agent-hook-settings-schema.ts';

/**
 * The hooks of antatlas for Claude Code: the report of an edit (S60a), the report of a search (S63a), the card of the
 * repo at the start of a session (S67a), the card of the task before each prompt (S68c) and the card of the task of
 * each subagent (S68f).
 */
export type AgentHookKind = 'edit-hook' | 'search-hook' | 'session-hook' | 'prompt-hook' | 'agent-hook';

/** The kinds in the order of the settings. */
export const AGENT_HOOK_KINDS: readonly AgentHookKind[] = [
  'edit-hook',
  'search-hook',
  'session-hook',
  'prompt-hook',
  'agent-hook',
];

/** The events of Claude Code with a hook of antatlas. */
export type AgentHookEvent = 'PostToolUse' | 'SessionStart' | 'UserPromptSubmit' | 'PreToolUse';

export const AGENT_HOOK_EVENTS: readonly AgentHookEvent[] = [
  'PostToolUse',
  'SessionStart',
  'UserPromptSubmit',
  'PreToolUse',
];

/** The event of each hook. */
export const HOOK_EVENTS: Readonly<Record<AgentHookKind, AgentHookEvent>> = {
  'edit-hook': 'PostToolUse',
  'search-hook': 'PostToolUse',
  'session-hook': 'SessionStart',
  'prompt-hook': 'UserPromptSubmit',
  'agent-hook': 'PreToolUse',
};

/**
 * The tools after which Claude Code runs each hook, or the sources of the start of a session. `undefined`: the event
 * has no matcher.
 */
const HOOK_MATCHERS: Readonly<Record<AgentHookKind, string | undefined>> = {
  'edit-hook': 'Edit|MultiEdit|Write',
  'search-hook': 'Bash|Grep',
  // `resume` gets no card: the session already has it.
  'session-hook': 'startup|clear|compact',
  'prompt-hook': undefined,
  'agent-hook': 'Agent',
};

/**
 * The time limit of each hook, in seconds: Claude Code stops the hook at the limit. The hooks before a prompt and
 * before a subagent can wait 15 s for the model.
 */
const HOOK_TIMEOUT_SECONDS: Readonly<Record<AgentHookKind, number>> = {
  'edit-hook': 10,
  'search-hook': 10,
  'session-hook': 10,
  'prompt-hook': 30,
  'agent-hook': 30,
};

/**
 * The group of the hook of this kind. `toolPath` is the absolute path of `bin/antatlas-viz.ts`, in single quotes: a
 * space in the path does not break the command. The repo is `$CLAUDE_PROJECT_DIR`: the hook still works when the
 * folder of the repo moves.
 */
export function makeAgentHookGroup(kind: AgentHookKind, toolPath: string): HookGroup {
  const quotedToolPath = `'${toolPath.replaceAll("'", `'\\''`)}'`;
  const matcher = HOOK_MATCHERS[kind];
  return {
    ...(matcher !== undefined && { matcher }),
    hooks: [
      {
        type: 'command',
        command: `node ${quotedToolPath} ${kind} --repo "$CLAUDE_PROJECT_DIR"`,
        timeout: HOOK_TIMEOUT_SECONDS[kind],
      },
    ],
  };
}

/**
 * The kind of a hook of antatlas: a command with `antatlas-viz.ts` and with the word `edit-hook`, `search-hook`,
 * `session-hook`, `prompt-hook` or `agent-hook`. `undefined`: another hook.
 */
export function findAgentHookKind(hook: Hook): AgentHookKind | undefined {
  const command = hook.command;
  if (command === undefined || !command.includes('antatlas-viz.ts')) return undefined;
  return AGENT_HOOK_KINDS.find((kind) => new RegExp(`(?:^|\\s)${kind}(?:\\s|$)`).test(command));
}

/** The kinds of the hooks of antatlas in the lists of the events of `AGENT_HOOK_EVENTS` in the settings. */
export function listAgentHookKinds(settings: AgentHookSettings): Set<AgentHookKind> {
  const kinds = new Set<AgentHookKind>();
  for (const event of AGENT_HOOK_EVENTS) {
    for (const group of settings.hooks?.[event] ?? []) {
      for (const hook of group.hooks) {
        const kind = findAgentHookKind(hook);
        if (kind !== undefined) kinds.add(kind);
      }
    }
  }
  return kinds;
}

/** A change of the settings, or a hook that `setup` did not add, for the output of the command. */
export interface HookChange {
  action: 'added' | 'replaced' | 'removed' | 'in-shared-settings';
  kind: AgentHookKind;
  /** The event of the group. Absent for `in-shared-settings`. */
  event?: AgentHookEvent;
  /** The matcher of the group. Absent: the group has no matcher. */
  matcher?: string;
  /** The command of the hook: the new one, or the removed one. Absent for `in-shared-settings`. */
  command?: string;
}
