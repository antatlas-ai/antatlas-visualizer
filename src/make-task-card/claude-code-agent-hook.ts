import { z } from 'zod';

// The adapter on the hook `PreToolUse` of Claude Code for the tool `Agent` (S68f): the prompt of each subagent gets
// the card of its task. A subagent starts from zero, so it does not have the card of the prompt of the user. The hook
// `SubagentStart` cannot do this work: its input has no prompt. The format of the input is not a contract of this
// feature: the schema checks it, and the tests use a real input (`tests/support/claude-code-hook-payloads.ts`).

/** The type of the agent when the input has no `subagent_type`: Claude Code then starts this agent. */
const DEFAULT_AGENT_TYPE = 'general-purpose';

/** The start of a subagent that the hook reads. */
export interface ClaudeCodeAgentStart {
  prompt: string;
  /** The `subagent_type` of the input, for example `solo-developer`. */
  agentType: string;
  /** The session of the main agent. */
  sessionId: string;
  /** All the fields of the input of the tool: the output keeps them. */
  toolInput: Record<string, unknown>;
}

/** The fields of the input that the hook uses. The other fields of `tool_input` stay in the output. */
const AgentStartInputSchema = z.object({
  hook_event_name: z.literal('PreToolUse'),
  tool_name: z.literal('Agent'),
  session_id: z.string(),
  tool_input: z.looseObject({ prompt: z.string(), subagent_type: z.string().optional() }),
});

/** The first line of a task card: a prompt with it already has its card. */
const TASK_CARD_HEAD = 'AntAtlas card of the task\n';

/**
 * The start of a subagent in the input of the hook `PreToolUse`. `undefined`: another event, tool or a wrong input,
 * or a prompt that already has a task card. Auto mode of Claude Code asks the agent to send the changed input again:
 * the second call must get no second card, else its input changes again and auto mode refuses it.
 */
export function readClaudeCodeAgentStart(payload: unknown): ClaudeCodeAgentStart | undefined {
  const parsed = AgentStartInputSchema.safeParse(payload);
  if (!parsed.success) return undefined;
  const toolInput = parsed.data.tool_input;
  if (toolInput.prompt.includes(`\n\n${TASK_CARD_HEAD}`) || toolInput.prompt.startsWith(TASK_CARD_HEAD)) {
    return undefined;
  }
  return {
    prompt: toolInput.prompt,
    agentType: toolInput.subagent_type ?? DEFAULT_AGENT_TYPE,
    sessionId: parsed.data.session_id,
    toolInput,
  };
}

/**
 * The JSON of the output of the hook `PreToolUse`: `updatedInput` is the input of the tool with the card after the
 * prompt. The other fields stay the same. The output has no `permissionDecision`: the probe of S68f showed that
 * Claude Code uses `updatedInput` without it, and the usual permission check of the tool stays.
 */
export function writeAgentStartOutput(agentStart: ClaudeCodeAgentStart, card: string): string {
  return JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      updatedInput: { ...agentStart.toolInput, prompt: `${agentStart.prompt}\n\n${card}` },
    },
  });
}
