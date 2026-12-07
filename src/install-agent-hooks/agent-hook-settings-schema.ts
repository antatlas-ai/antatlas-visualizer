import { z } from 'zod';

// The part of the settings of Claude Code that `setup` changes (S66, S67a, S68c): `hooks.PostToolUse`,
// `hooks.SessionStart`, `hooks.UserPromptSubmit` and `hooks.PreToolUse` (S68f). The other keys and the other events
// stay as they are, and the schema does not check them. The schema only checks the value: the code changes the value
// of `JSON.parse`, so the keys keep their order.

const HookSchema = z.looseObject({ command: z.string().optional() });

const HookGroupSchema = z.looseObject({ matcher: z.string().optional(), hooks: z.array(HookSchema) });

const AgentHookSettingsSchema = z.looseObject({
  hooks: z
    .looseObject({
      PostToolUse: z.array(HookGroupSchema).optional(),
      SessionStart: z.array(HookGroupSchema).optional(),
      UserPromptSubmit: z.array(HookGroupSchema).optional(),
      PreToolUse: z.array(HookGroupSchema).optional(),
    })
    .optional(),
});

/** One hook of a group. */
export type Hook = z.infer<typeof HookSchema>;

/** A group of the hooks with its matcher of the tools. */
export type HookGroup = z.infer<typeof HookGroupSchema>;

/** The settings of Claude Code, with the part that `setup` changes. */
export type AgentHookSettings = z.infer<typeof AgentHookSettingsSchema>;

/**
 * The settings in `text`. `name` is the name of the file in the error. An error: the text is not a JSON object, or
 * `hooks`, `hooks.PostToolUse` or `hooks.SessionStart` has a wrong shape.
 */
export function parseSettingsText(text: string, name: string): AgentHookSettings {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(`${name} is not a JSON object`);
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${name} is not a JSON object`);
  }
  const result = AgentHookSettingsSchema.safeParse(value);
  if (!result.success) {
    const [, event] = result.error.issues[0]?.path ?? [];
    const isCheckedEvent =
      event === 'PostToolUse' || event === 'SessionStart' || event === 'UserPromptSubmit' || event === 'PreToolUse';
    const part = isCheckedEvent ? `hooks.${event}` : 'hooks';
    throw new Error(`${name} has a wrong shape of ${part}`);
  }
  return value as AgentHookSettings;
}

/** The indentation of a line of the text: a tab or the spaces. 2 spaces when no line has an indentation. */
function findIndentation(text: string): string {
  const indentation = /^([ \t]+)\S/m.exec(text)?.[1];
  if (indentation === undefined) return '  ';
  return indentation.startsWith('\t') ? '\t' : indentation;
}

/**
 * The text of the settings with the indentation and the line ends of `oldText`. The line end at the end of the file
 * stays as in `oldText`. A new file (`oldText` is `undefined`) has 2 spaces and a line end at its end.
 */
export function formatSettingsText(settings: AgentHookSettings, oldText: string | undefined): string {
  const lineEnd = oldText?.includes('\r\n') ? '\r\n' : '\n';
  // A line end in a value of JSON is `\n` in quotes: each line end of the output is a line end of the format.
  const text = JSON.stringify(settings, null, findIndentation(oldText ?? '')).replaceAll('\n', lineEnd);
  const finalLineEnd = oldText === undefined ? lineEnd : (/\r?\n$/.exec(oldText)?.[0] ?? '');
  return `${text}${finalLineEnd}`;
}
