import {
  type AgentHookSettings,
  formatSettingsText,
  type HookGroup,
  parseSettingsText,
} from './agent-hook-settings-schema.ts';
import {
  AGENT_HOOK_KINDS,
  type AgentHookKind,
  findAgentHookKind,
  HOOK_EVENTS,
  type HookChange,
  listAgentHookKinds,
  makeAgentHookGroup,
} from './make-agent-hook.ts';

/** The new text of a settings file and its changes. */
export interface SettingsEdit {
  /** The new text. `undefined`: the file goes away. The same text as before: no change. */
  text: string | undefined;
  changes: HookChange[];
}

export interface AgentHooksRequest {
  /** The text of `.claude/settings.local.json`. `undefined`: the repo has no such file. */
  settingsText: string | undefined;
  /** The name of the file in an error. */
  settingsName: string;
  /** The text of `.claude/settings.json`, which git keeps. `undefined`: the repo has no such file. */
  sharedSettingsText: string | undefined;
  sharedSettingsName: string;
  /** The absolute path of `bin/antatlas-viz.ts`. */
  toolPath: string;
}

/**
 * Adds the hooks of antatlas into the local settings (S66), and gives the new text and the changes. A hook of antatlas
 * of the same kind with another command (an old path of the tool) gets the current command. The other keys and hooks
 * keep their order. The shared settings with a hook of the same kind: the hook is not added again, else it runs two
 * times. An error: a text is not a JSON object, or its `hooks.PostToolUse` or `hooks.SessionStart` has a wrong shape.
 */
export function addAgentHooks(request: AgentHooksRequest): SettingsEdit {
  const { settingsText, sharedSettingsText, toolPath } = request;
  const settings = settingsText === undefined ? {} : parseSettingsText(settingsText, request.settingsName);
  const sharedKinds =
    sharedSettingsText === undefined
      ? new Set<AgentHookKind>()
      : listAgentHookKinds(parseSettingsText(sharedSettingsText, request.sharedSettingsName));
  const changes: HookChange[] = [];
  for (const kind of AGENT_HOOK_KINDS) {
    if (sharedKinds.has(kind)) {
      changes.push({ action: 'in-shared-settings', kind });
      continue;
    }
    const change = putAgentHook(settings, kind, toolPath);
    if (change !== undefined) changes.push(change);
  }
  if (changes.every((change) => change.action === 'in-shared-settings')) return { text: settingsText, changes };
  return { text: formatSettingsText(settings, settingsText), changes };
}

/** True when the two values have the same JSON, with their keys in the same order. */
function isSameJson(first: unknown, second: unknown): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

/**
 * Puts the current group of the hook of this kind into `settings`. `undefined`: the settings already have exactly
 * this hook. Else the hooks of this kind go away, and the current group goes at the place of the first one, or at the
 * end of the list of its event (`PostToolUse` or `SessionStart`).
 */
function putAgentHook(settings: AgentHookSettings, kind: AgentHookKind, toolPath: string): HookChange | undefined {
  const currentGroup = makeAgentHookGroup(kind, toolPath);
  const event = HOOK_EVENTS[kind];
  const groups = settings.hooks?.[event] ?? [];
  const groupsWithKind = groups.filter((group) => group.hooks.some((hook) => findAgentHookKind(hook) === kind));
  const hookCount = groupsWithKind.flatMap((group) =>
    group.hooks.filter((hook) => findAgentHookKind(hook) === kind),
  ).length;
  const [firstGroup] = groupsWithKind;
  if (
    hookCount === 1 &&
    firstGroup !== undefined &&
    firstGroup.matcher === currentGroup.matcher &&
    firstGroup.hooks.some((hook) => isSameJson(hook, currentGroup.hooks[0]))
  ) {
    return undefined;
  }
  const newGroups: HookGroup[] = [];
  for (const group of groups) {
    if (group === firstGroup) newGroups.push(currentGroup);
    const otherHooks = group.hooks.filter((hook) => findAgentHookKind(hook) !== kind);
    if (otherHooks.length === group.hooks.length) newGroups.push(group);
    else if (otherHooks.length > 0) newGroups.push({ ...group, hooks: otherHooks });
  }
  if (firstGroup === undefined) newGroups.push(currentGroup);
  settings.hooks ??= {};
  settings.hooks[event] = newGroups;
  return {
    action: firstGroup === undefined ? 'added' : 'replaced',
    kind,
    event,
    ...(currentGroup.matcher !== undefined && { matcher: currentGroup.matcher }),
    ...(currentGroup.hooks[0]?.command !== undefined && { command: currentGroup.hooks[0].command }),
  };
}
