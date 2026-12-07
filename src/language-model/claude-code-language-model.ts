import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { z } from 'zod';
import type { LanguageModel, LanguageModelRequest } from './language-model.ts';

/** The result of a command: the exit code (`null` when a signal stopped it) and its output. */
export interface CommandResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

/**
 * Runs a command and gives `input` on its stdin. At `timeoutMs` milliseconds, it stops the command and gives an
 * error.
 */
export type RunCommand = (
  command: string,
  args: readonly string[],
  input: string,
  timeoutMs: number,
) => Promise<CommandResult>;

/** A request with a large repo can take minutes. */
const DEFAULT_TIMEOUT_MILLISECONDS = 10 * 60 * 1000;

/** The command runs in a temporary folder: it must not read the `CLAUDE.md` of a project. */
export const runCommand: RunCommand = (command, args, input, timeoutMs) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let isTimedOut = false;
    const timer = setTimeout(() => {
      isTimedOut = true;
      child.kill();
      reject(new Error(`${command} gave no answer in ${timeoutMs} ms: the command is stopped`));
    }, timeoutMs);
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (!isTimedOut) resolve({ code, stdout, stderr });
    });
    child.stdin.on('error', () => {
      // The command stopped before it read all of the input: `close` tells the result.
    });
    child.stdin.end(input);
  });

// The part of the output of `claude -p --output-format json` that the adapter uses.
const ClaudeOutputSchema = z.object({
  is_error: z.boolean(),
  result: z.string().optional(),
  structured_output: z.unknown().optional(),
});

/**
 * The model through the Claude Code CLI (`claude -p`). It uses the login of Claude Code on this
 * computer, thus it needs no API key. The request has no tools, no session on the disk and no
 * settings: the hooks and the plugins of the user do not change the prompt.
 */
export class ClaudeCodeLanguageModel implements LanguageModel {
  readonly modelName: string;
  readonly #runCommand: RunCommand;
  readonly #timeoutMs: number;

  /** `timeoutMs`: at this limit, the adapter stops the `claude` process and gives an error (default 10 minutes). */
  constructor(options: { model?: string; run?: RunCommand; timeoutMs?: number } = {}) {
    this.modelName = options.model ?? 'claude-opus-5-5';
    this.#runCommand = options.run ?? runCommand;
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MILLISECONDS;
  }

  async ask<T>({ system, prompt, schema }: LanguageModelRequest<T>): Promise<T> {
    const args = [
      '-p',
      '--model',
      this.modelName,
      '--output-format',
      'json',
      '--json-schema',
      JSON.stringify(toCliJsonSchema(schema)),
      '--system-prompt',
      system,
      // No tools: the prompt has the code of another repo, and the code can have instructions.
      // `--tools ""` removes the built-in tools; `--strict-mcp-config` removes the MCP servers.
      '--tools',
      '',
      '--strict-mcp-config',
      '--setting-sources',
      '',
      '--no-session-persistence',
    ];
    let result: CommandResult;
    try {
      result = await this.#runCommand('claude', args, prompt, this.#timeoutMs);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new Error('the `claude` command is not found: install Claude Code and log in (`claude`)');
      }
      throw error;
    }
    const output = parseClaudeOutput(result.stdout);
    if (output?.is_error) throw new Error(`claude: ${output.result ?? 'the request failed'}`);
    if (result.code !== 0 || !output) {
      const text = (result.stderr.trim() || result.stdout.trim()).slice(0, 2000);
      throw new Error(`claude stopped with the code ${result.code}${text ? `: ${text}` : ''}`);
    }
    const answer = schema.safeParse(output.structured_output);
    if (!answer.success) throw new Error(`claude gave an answer of a wrong shape:\n${z.prettifyError(answer.error)}`);
    return answer.data;
  }
}

/** The JSON Schema without `$schema`: the CLI does not know the URL of draft 2020-12 and refuses it. */
function toCliJsonSchema(schema: z.ZodType): object {
  const { $schema: _, ...rest } = z.toJSONSchema(schema);
  return rest;
}

function parseClaudeOutput(stdout: string): z.infer<typeof ClaudeOutputSchema> | undefined {
  try {
    const parsed = ClaudeOutputSchema.safeParse(JSON.parse(stdout));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}
