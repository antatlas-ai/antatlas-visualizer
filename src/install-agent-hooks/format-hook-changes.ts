import { HOOK_EVENTS, type HookChange } from './make-agent-hook.ts';

/** A control character, a control of the text direction and a line or paragraph separator of a command become a space. */
const UNSAFE_CHARACTERS = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/gu;

/** The value on one line, without a character that can change the output of the terminal (qa of S66). */
function toSafeText(value: string): string {
  return value.replace(UNSAFE_CHARACTERS, ' ');
}

/** One line for each change of the settings. */
function formatHookChange(change: HookChange, sharedSettingsFile: string): string {
  if (change.action === 'in-shared-settings') {
    return `  ${change.kind}: ${toSafeText(sharedSettingsFile)} already has it, not added again`;
  }
  const matcher = change.matcher === undefined ? '(none)' : toSafeText(change.matcher);
  const event = change.event ?? HOOK_EVENTS[change.kind];
  return `  ${change.action} ${change.kind} (${event}, matcher ${matcher}): ${toSafeText(change.command ?? '')}`;
}

/**
 * The output of `setup` (S66): the path of the settings file, then one line for each added, replaced or removed hook,
 * and for each hook that the shared settings already have. «No change» when the file did not change.
 */
export function formatHookChanges(
  settingsFile: string,
  sharedSettingsFile: string,
  { changes, isChanged }: { changes: readonly HookChange[]; isChanged: boolean },
): string {
  return [
    `${toSafeText(settingsFile)}:`,
    ...changes.map((change) => formatHookChange(change, sharedSettingsFile)),
    ...(isChanged ? [] : ['No change']),
  ].join('\n');
}
