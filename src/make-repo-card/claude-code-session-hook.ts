import { z } from 'zod';

// The adapter on the hook `SessionStart` of Claude Code (S67a): the start of a session gets the card of the repo. The
// format of the input is not a contract of this feature: the schema checks it, and the tests use a real input
// (`tests/support/claude-code-hook-payloads.ts`).

/** Why Claude Code starts the session. */
export type SessionStartSource = 'startup' | 'clear' | 'compact';

/** A start of a session that gets the card. */
export interface ClaudeCodeSessionStart {
  source: SessionStartSource;
}

/** The fields of the input that the hook uses. */
const SessionStartInputSchema = z.object({
  hook_event_name: z.literal('SessionStart'),
  source: z.string(),
});

/** The sources that get the card. `resume` gets none: the session already has the card. */
const CARD_SOURCES: readonly string[] = ['startup', 'clear', 'compact'] satisfies SessionStartSource[];

/**
 * The start of the session in the input of the hook `SessionStart`. `undefined`: another event, the source `resume`
 * or another source, or a wrong input.
 */
export function readClaudeCodeSessionStart(payload: unknown): ClaudeCodeSessionStart | undefined {
  const parsed = SessionStartInputSchema.safeParse(payload);
  if (!parsed.success || !CARD_SOURCES.includes(parsed.data.source)) return undefined;
  return { source: parsed.data.source as SessionStartSource };
}

/** The JSON of the output of the hook `SessionStart`: Claude Code gives `additionalContext` to the agent. */
export function writeSessionStartOutput(text: string): string {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } });
}
