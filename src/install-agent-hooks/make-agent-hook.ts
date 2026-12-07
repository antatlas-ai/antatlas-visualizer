import type { AgentHookSettings, Hook, HookGroup } from './agent-hook-settings-schema.ts';

/** The hooks of antatlas for Claude Code: the report of an edit (S60a) and the report of a search (S63a). */
export type AgentHookKind = 'edit-hook' | 'search-hook';

/** The kinds in the order of the settings. */
export const AGENT_HOOK_KINDS: readonly AgentHookKind[] = ['edit-hook', 'search-hook'];

/** The tools after which Claude Code runs each hook. */
const HOOK_MATCHERS: Readonly<Record<AgentHookKind, string>> = {
  'edit-hook': 'Edit|MultiEdit|Write',
  'search-hook': 'Bash|Grep',
};

/** The time limit of a hook, in seconds: Claude Code stops the hook at the limit. */
const HOOK_TIMEOUT_SECONDS = 10;

/**
 * The group of the hook of this kind. `toolPath` is the absolute path of `bin/antatlas-viz.ts`, in single quotes: a
 * space in the path does not break the command. The repo is `$CLAUDE_PROJECT_DIR`: the hook still works when the
 * folder of the repo moves.
 */
export function makeAgentHookGroup(kind: AgentHookKind, toolPath: string): HookGroup {
  const quotedToolPath = `'${toolPath.replaceAll("'", `'\\''`)}'`;
  return {
    matcher: HOOK_MATCHERS[kind],
    hooks: [
      {
        type: 'command',
        command: `node ${quotedToolPath} ${kind} --repo "$CLAUDE_PROJECT_DIR"`,
        timeout: HOOK_TIMEOUT_SECONDS,
      },
    ],
  };
}

/**
 * The kind of a hook of antatlas: a command with `antatlas-viz.ts` and with the word `edit-hook` or `search-hook`.
 * `undefined`: another hook.
 */
export function findAgentHookKind(hook: Hook): AgentHookKind | undefined {
  const command = hook.command;
  if (command === undefined || !command.includes('antatlas-viz.ts')) return undefined;
  return AGENT_HOOK_KINDS.find((kind) => new RegExp(`(?:^|\\s)${kind}(?:\\s|$)`).test(command));
}

/** The kinds of the hooks of antatlas in `hooks.PostToolUse` of the settings. */
export function listAgentHookKinds(settings: AgentHookSettings): Set<AgentHookKind> {
  const kinds = new Set<AgentHookKind>();
  for (const group of settings.hooks?.PostToolUse ?? []) {
    for (const hook of group.hooks) {
      const kind = findAgentHookKind(hook);
      if (kind !== undefined) kinds.add(kind);
    }
  }
  return kinds;
}

/** A change of the settings, or a hook that `setup` did not add, for the output of the command. */
export interface HookChange {
  action: 'added' | 'replaced' | 'removed' | 'in-shared-settings';
  kind: AgentHookKind;
  /** The matcher of the group. Absent: the group has no matcher. */
  matcher?: string;
  /** The command of the hook: the new one, or the removed one. Absent for `in-shared-settings`. */
  command?: string;
}
