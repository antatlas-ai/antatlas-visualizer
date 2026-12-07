import { z } from 'zod';

// The adapter on the hook `UserPromptSubmit` of Claude Code (S68c): each prompt of the user gets the card of its task.
// The format of the input and of the session log is not a contract of this feature: the schemas check them, and the
// tests use a real input (`tests/support/claude-code-hook-payloads.ts`) and real lines of a session log.

/** A prompt of the user that the hook reads. */
export interface ClaudeCodePromptSubmit {
  prompt: string;
  sessionId: string;
  /** The session log of Claude Code: a JSON Lines file. */
  transcriptPath: string;
}

/** The fields of the input that the hook uses. */
const PromptSubmitInputSchema = z.object({
  hook_event_name: z.literal('UserPromptSubmit'),
  prompt: z.string(),
  session_id: z.string(),
  transcript_path: z.string(),
});

/** The prompt in the input of the hook `UserPromptSubmit`. `undefined`: another event or a wrong input. */
export function readClaudeCodePromptSubmit(payload: unknown): ClaudeCodePromptSubmit | undefined {
  const parsed = PromptSubmitInputSchema.safeParse(payload);
  if (!parsed.success) return undefined;
  return {
    prompt: parsed.data.prompt,
    sessionId: parsed.data.session_id,
    transcriptPath: parsed.data.transcript_path,
  };
}

/** The JSON of the output of the hook `UserPromptSubmit`: Claude Code gives `additionalContext` to the agent. */
export function writePromptSubmitOutput(text: string): string {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: text } });
}

/** A line of the session log with the mark of a compaction. */
const CompactBoundarySchema = z.object({ type: z.literal('system'), subtype: z.literal('compact_boundary') });

/** A line of the session log with the additional context of a hook `UserPromptSubmit`. */
const PromptContextSchema = z.object({
  type: z.literal('attachment'),
  attachment: z.object({
    type: z.literal('hook_additional_context'),
    hookEvent: z.literal('UserPromptSubmit'),
    content: z.array(z.string()),
  }),
});

/**
 * The texts that the hooks `UserPromptSubmit` gave to the agent in the current context: the lines of the session log
 * after the last compaction. After `/clear`, the session has a new log, so the list is empty. A line that is not JSON
 * or has another shape is skipped.
 */
export function readEarlierPromptContexts(transcriptText: string): string[] {
  let texts: string[] = [];
  for (const line of transcriptText.split('\n')) {
    // A fast check before the parse: the session log can have thousands of long lines.
    if (!line.includes('compact_boundary') && !line.includes('UserPromptSubmit')) continue;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      continue;
    }
    if (CompactBoundarySchema.safeParse(value).success) {
      texts = [];
      continue;
    }
    const context = PromptContextSchema.safeParse(value);
    if (context.success) texts.push(...context.data.attachment.content);
  }
  return texts;
}
