import type { SettingsEdit } from './add-agent-hooks.ts';
import { formatSettingsText, type HookGroup, parseSettingsText } from './agent-hook-settings-schema.ts';
import { AGENT_HOOK_EVENTS, type AgentHookEvent, findAgentHookKind, type HookChange } from './make-agent-hook.ts';

/**
 * Removes the hooks of antatlas from the text of the local settings (S66, S67a), and gives the new text and the
 * changes. A group, the list of an event (`PostToolUse`, `SessionStart`) and the object `hooks` go away only when the
 * removal made them empty. Settings that become `{}`: the text is `undefined`, the file goes away. Without a hook of
 * antatlas, the text stays. An error: the text is not a JSON object, or the list of an event has a wrong shape.
 */
export function removeAgentHooks(settingsText: string, settingsName: string): SettingsEdit {
  const settings = parseSettingsText(settingsText, settingsName);
  const hooks = settings.hooks;
  if (hooks === undefined) return { text: settingsText, changes: [] };
  const changes: HookChange[] = [];
  for (const event of AGENT_HOOK_EVENTS) {
    const groups = hooks[event];
    if (groups === undefined) continue;
    const newGroups = removeEventHooks(groups, event, changes);
    if (newGroups.length === groups.length && newGroups.every((group, index) => group === groups[index])) continue;
    hooks[event] = newGroups;
    if (newGroups.length === 0) delete hooks[event];
  }
  if (changes.length === 0) return { text: settingsText, changes };
  if (Object.keys(hooks).length === 0) delete settings.hooks;
  if (Object.keys(settings).length === 0) return { text: undefined, changes };
  return { text: formatSettingsText(settings, settingsText), changes };
}

/** The groups of one event without the hooks of antatlas. Each removed hook adds a change. */
function removeEventHooks(groups: readonly HookGroup[], event: AgentHookEvent, changes: HookChange[]): HookGroup[] {
  const newGroups: HookGroup[] = [];
  for (const group of groups) {
    const otherHooks = group.hooks.filter((hook) => {
      const kind = findAgentHookKind(hook);
      if (kind === undefined) return true;
      changes.push({
        action: 'removed',
        kind,
        event,
        ...(group.matcher !== undefined && { matcher: group.matcher }),
        ...(hook.command !== undefined && { command: hook.command }),
      });
      return false;
    });
    if (otherHooks.length === group.hooks.length) newGroups.push(group);
    else if (otherHooks.length > 0) newGroups.push({ ...group, hooks: otherHooks });
  }
  return newGroups;
}
