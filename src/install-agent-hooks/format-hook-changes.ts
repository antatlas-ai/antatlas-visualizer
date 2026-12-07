import type { HookChange } from './make-agent-hook.ts';

/** A control character, a control of the text direction and a line or paragraph separator of a command become a space. */
const UNSAFE_CHARACTERS = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/gu;

/** One line for each change of the settings. */
function formatHookChange(change: HookChange, sharedSettingsFile: string): string {
  if (change.action === 'in-shared-settings') {
    return `  ${change.kind}: ${sharedSettingsFile} already has it, not added again`;
  }
  const command = (change.command ?? '').replace(UNSAFE_CHARACTERS, ' ');
  return `  ${change.action} ${change.kind} (PostToolUse, matcher ${change.matcher ?? '(none)'}): ${command}`;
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
    `${settingsFile}:`,
    ...changes.map((change) => formatHookChange(change, sharedSettingsFile)),
    ...(isChanged ? [] : ['No change']),
  ].join('\n');
}
