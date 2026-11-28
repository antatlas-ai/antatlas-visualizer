import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  ClaudeCodeLanguageModel,
  type CommandResult,
  type RunCommand,
} from '../src/name-and-describe-features/claude-code-language-model.ts';

const schema = z.object({ n1: z.string().min(1) });
const request = { system: 'Give names.', prompt: 'The code.', schema };

/** A fake `claude` command: it records the call and gives `result`. */
function fakeRun(result: CommandResult | Error) {
  const calls: { command: string; args: readonly string[]; input: string }[] = [];
  const run: RunCommand = async (command, args, input) => {
    calls.push({ command, args, input });
    if (result instanceof Error) throw result;
    return result;
  };
  return { run, calls };
}

const claudeOutput = (value: object) => JSON.stringify({ type: 'result', is_error: false, result: '', ...value });

describe('the Claude Code adapter', () => {
  it('runs `claude -p` with the schema, the system prompt and no tools, and gives the prompt on stdin', async () => {
    const { run, calls } = fakeRun({
      code: 0,
      stdout: claudeOutput({ structured_output: { n1: 'Log in' } }),
      stderr: '',
    });
    const answer = await new ClaudeCodeLanguageModel({ run }).ask(request);
    expect(answer).toEqual({ n1: 'Log in' });
    const [call] = calls;
    expect(call?.command).toBe('claude');
    expect(call?.input).toBe('The code.');
    const args = call?.args ?? [];
    const value = (flag: string) => args[args.indexOf(flag) + 1];
    expect(args[0]).toBe('-p');
    expect(value('--model')).toBe('claude-opus-5-5');
    expect(value('--system-prompt')).toBe('Give names.');
    expect(value('--tools')).toBe('');
    expect(args).toContain('--strict-mcp-config');
    expect(args).not.toContain('--mcp-config');
    expect(value('--setting-sources')).toBe('');
    expect(args).toContain('--no-session-persistence');
    const json = JSON.parse(value('--json-schema') ?? '');
    expect(json).toMatchObject({ type: 'object', required: ['n1'] });
    expect(json).not.toHaveProperty('$schema');
  });

  it('uses the model of the options', async () => {
    const { run, calls } = fakeRun({ code: 0, stdout: claudeOutput({ structured_output: { n1: 'x' } }), stderr: '' });
    const languageModel = new ClaudeCodeLanguageModel({ run, model: 'claude-sonnet-5-5' });
    await languageModel.ask(request);
    expect(languageModel.modelName).toBe('claude-sonnet-5-5');
    expect(calls[0]?.args).toContain('claude-sonnet-5-5');
  });

  it('tells the error of claude', async () => {
    const stdout = claudeOutput({ is_error: true, result: 'Not logged in' });
    const { run } = fakeRun({ code: 1, stdout, stderr: '' });
    await expect(new ClaudeCodeLanguageModel({ run }).ask(request)).rejects.toThrow('claude: Not logged in');
  });

  it('tells the exit code and stderr when the output is not JSON', async () => {
    const { run } = fakeRun({ code: 2, stdout: '', stderr: 'unknown option\n' });
    await expect(new ClaudeCodeLanguageModel({ run }).ask(request)).rejects.toThrow(
      'claude stopped with the code 2: unknown option',
    );
  });

  it('refuses an answer of a wrong shape', async () => {
    const { run } = fakeRun({ code: 0, stdout: claudeOutput({ structured_output: { n2: 'x' } }), stderr: '' });
    await expect(new ClaudeCodeLanguageModel({ run }).ask(request)).rejects.toThrow(
      /claude gave an answer of a wrong shape/,
    );
  });

  it('tells how to install Claude Code when the command is not found', async () => {
    const missing = Object.assign(new Error('spawn claude ENOENT'), { code: 'ENOENT' });
    const { run } = fakeRun(missing);
    await expect(new ClaudeCodeLanguageModel({ run }).ask(request)).rejects.toThrow(/install Claude Code/);
  });
});
