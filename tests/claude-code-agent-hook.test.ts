import { describe, expect, it } from 'vitest';
import { readClaudeCodeAgentStart, writeAgentStartOutput } from '../src/make-task-card/index.ts';
import { AGENT_START_PAYLOAD, EDIT_PAYLOAD, PROMPT_SUBMIT_PAYLOAD } from './support/claude-code-hook-payloads.ts';

// The adapter on the hook `PreToolUse` of Claude Code for the tool `Agent` (S68f), with a real input.

describe('readClaudeCodeAgentStart (S68f)', () => {
  it('reads the prompt, the type of the agent and the session of the real input', () => {
    expect(readClaudeCodeAgentStart(AGENT_START_PAYLOAD)).toEqual({
      prompt: AGENT_START_PAYLOAD.tool_input.prompt,
      agentType: 'general-purpose',
      sessionId: '00000000-0000-4000-8000-000000000008',
      toolInput: AGENT_START_PAYLOAD.tool_input,
    });
  });

  it('gives nothing for a prompt that already has its card: the second call of auto mode keeps its input', () => {
    const agentStart = readClaudeCodeAgentStart(AGENT_START_PAYLOAD);
    if (agentStart === undefined) throw new Error('the real input gives no start of a subagent');
    const output = writeAgentStartOutput(agentStart, 'AntAtlas card of the task\nMap: abc of main');
    const updatedInput = JSON.parse(output).hookSpecificOutput.updatedInput;
    expect(readClaudeCodeAgentStart({ ...AGENT_START_PAYLOAD, tool_input: updatedInput })).toBeUndefined();
  });

  it('gives general-purpose when the input has no type of the agent', () => {
    const { subagent_type: _type, ...toolInput } = AGENT_START_PAYLOAD.tool_input;
    expect(readClaudeCodeAgentStart({ ...AGENT_START_PAYLOAD, tool_input: toolInput })?.agentType).toBe(
      'general-purpose',
    );
  });

  it('gives nothing for another event, another tool or a wrong input', () => {
    expect(readClaudeCodeAgentStart(PROMPT_SUBMIT_PAYLOAD)).toBeUndefined();
    expect(readClaudeCodeAgentStart(EDIT_PAYLOAD)).toBeUndefined();
    expect(readClaudeCodeAgentStart({ ...AGENT_START_PAYLOAD, tool_name: 'Bash' })).toBeUndefined();
    const numberPrompt = { ...AGENT_START_PAYLOAD.tool_input, prompt: 7 };
    expect(readClaudeCodeAgentStart({ ...AGENT_START_PAYLOAD, tool_input: numberPrompt })).toBeUndefined();
    const { session_id: _session, ...withoutSession } = AGENT_START_PAYLOAD;
    expect(readClaudeCodeAgentStart(withoutSession)).toBeUndefined();
    expect(readClaudeCodeAgentStart(null)).toBeUndefined();
  });
});

describe('writeAgentStartOutput (S68f)', () => {
  it('gives the input of the tool with the card after the prompt, and keeps the other fields', () => {
    const agentStart = readClaudeCodeAgentStart(AGENT_START_PAYLOAD);
    if (agentStart === undefined) throw new Error('the real input is not read');
    expect(JSON.parse(writeAgentStartOutput(agentStart, 'AntAtlas card of the task\nMap: x'))).toEqual({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        updatedInput: {
          description: 'Echo task prompt (run 1)',
          prompt: `${AGENT_START_PAYLOAD.tool_input.prompt}\n\nAntAtlas card of the task\nMap: x`,
          subagent_type: 'general-purpose',
          run_in_background: false,
        },
      },
    });
  });
});
