import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { findSearchCommands } from '../agent-tool-calls/find-search-commands.ts';
import type { LogSearchStep } from './agent-log-reader.ts';

// The reader of the session log of Codex (`~/.codex/sessions/<year>/<month>/<day>/rollout-*.jsonl`).
// Codex writes one record for a command, after its end: the record has the times of the start and
// of the end. Thus the start and the end of the search come at the same time.

const RecordSchema = z.object({
  type: z.literal('event_msg'),
  timestamp: z.string().optional(),
  payload: z.object({
    type: z.literal('item_completed'),
    started_at_ms: z.number().optional(),
    completed_at_ms: z.number().optional(),
    item: z.object({
      type: z.literal('CommandExecution'),
      id: z.string(),
      /** The shell and the command: `["/bin/zsh", "-lc", "rg -n foo src"]`. */
      command: z.union([z.array(z.string()), z.string()]),
      /** A `file://` URL or a path. */
      cwd: z.string(),
      aggregated_output: z.string().optional(),
    }),
  }),
});

/** The options of a shell that run the next word as a command. */
const SHELL_COMMAND_OPTIONS = new Set(['-c', '-lc', '-ic']);

export function readCodexSearches(line: string): LogSearchStep[] {
  if (!line.includes('"item_completed"') || !line.includes('"CommandExecution"')) return [];
  const record = RecordSchema.safeParse(JSON.parse(line));
  if (!record.success) return [];
  const { payload, timestamp } = record.data;
  const recordTime = timestamp === undefined ? Number.NaN : Date.parse(timestamp);
  const endedAt = payload.completed_at_ms ?? recordTime;
  const startedAt = payload.started_at_ms ?? endedAt;
  if (Number.isNaN(startedAt) || Number.isNaN(endedAt)) return [];
  const commands = findSearchCommands(readShellCommand(payload.item.command), readFolder(payload.item.cwd));
  if (commands.length === 0) return [];
  const { id } = payload.item;
  return [
    { phase: 'start', id, at: startedAt, commands },
    { phase: 'end', id, at: endedAt, output: payload.item.aggregated_output ?? '' },
  ];
}

/**
 * The command that the shell runs: the word after `-lc`. Without a shell, the words of the program,
 * each in quotes: a word with a space stays one word.
 */
function readShellCommand(command: string | readonly string[]): string {
  if (typeof command === 'string') return command;
  const optionIndex = command.findIndex((word) => SHELL_COMMAND_OPTIONS.has(word));
  const shellCommand = optionIndex >= 0 ? command[optionIndex + 1] : undefined;
  return shellCommand ?? command.map(quoteShellWord).join(' ');
}

/** The word in single quotes: the reader of the shell command reads it again as one word. */
function quoteShellWord(word: string): string {
  return `'${word.replaceAll("'", "'\\''")}'`;
}

/** The folder of the command, from a `file://` URL or a path. */
function readFolder(cwd: string): string {
  return cwd.startsWith('file:') ? fileURLToPath(cwd) : cwd;
}
