import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  ClaudeCodeLanguageModel,
  type CommandResult,
  type RunCommand,
  runCommand,
} from '../src/language-model/claude-code-language-model.ts';

const schema = z.object({ n1: z.string().min(1) });
const request = { system: 'Give names.', prompt: 'The code.', schema };

/** A fake `claude` command: it records the call and gives `result`. */
function fakeRun(result: CommandResult | Error) {
  const calls: { command: string; args: readonly string[]; input: string; timeoutMs: number }[] = [];
  const run: RunCommand = async (command, args, input, timeoutMs) => {
    calls.push({ command, args, input, timeoutMs });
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

  it('gives the time limit of the options to the command, 10 minutes by default', async () => {
    const output = { code: 0, stdout: claudeOutput({ structured_output: { n1: 'x' } }), stderr: '' };
    const withDefault = fakeRun(output);
    await new ClaudeCodeLanguageModel({ run: withDefault.run }).ask(request);
    expect(withDefault.calls[0]?.timeoutMs).toBe(600_000);
    const withLimit = fakeRun(output);
    await new ClaudeCodeLanguageModel({ run: withLimit.run, timeoutMs: 15_000 }).ask(request);
    expect(withLimit.calls[0]?.timeoutMs).toBe(15_000);
  });

  it('stops a command that gives no answer in the time limit, and gives an error', async () => {
    const started = Date.now();
    await expect(runCommand(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], '', 300)).rejects.toThrow(
      /gave no answer in 300 ms/,
    );
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it('gives the output of a command that ends in the time limit', async () => {
    const result = await runCommand(process.execPath, ['-e', 'process.stdin.pipe(process.stdout)'], 'abc', 10_000);
    expect(result).toEqual({ code: 0, stdout: 'abc', stderr: '' });
  });

  it('tells how to install Claude Code when the command is not found', async () => {
    const missing = Object.assign(new Error('spawn claude ENOENT'), { code: 'ENOENT' });
    const { run } = fakeRun(missing);
    await expect(new ClaudeCodeLanguageModel({ run }).ask(request)).rejects.toThrow(/install Claude Code/);
  });
});
