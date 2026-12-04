import { z } from 'zod';
import { findSearchCommands, type SearchCommand } from '../agent-tool-calls/find-search-commands.ts';
import type { LogSearchStep } from './agent-log-reader.ts';

// The reader of the session log of Claude Code (`~/.claude/projects/<project>/<session>.jsonl`, and
// `subagents/*.jsonl` for its agents). Claude Code writes the record of a tool call before the tool
// runs, and the record of the result after it: the times of the two records are the start and the
// end of the search.

const RecordSchema = z.object({
  type: z.string(),
  timestamp: z.string(),
  /** The folder of the session when the record was written. */
  cwd: z.string().optional(),
  message: z.object({ content: z.union([z.string(), z.array(z.unknown())]) }).optional(),
});

const ToolCallSchema = z.object({
  type: z.literal('tool_use'),
  id: z.string(),
  name: z.string(),
  input: z.record(z.string(), z.unknown()),
});

const ToolResultSchema = z.object({
  type: z.literal('tool_result'),
  tool_use_id: z.string(),
  content: z.union([z.string(), z.array(z.object({ type: z.string(), text: z.string().optional() }))]).optional(),
});

/** The search tools of Claude Code. `Bash` is a search only when its command runs a search program, or a read. */
const SEARCH_TOOLS = new Set(['Grep', 'Glob']);

export function readClaudeCodeSearches(line: string): LogSearchStep[] {
  // Most records are not tool calls: a quick check before the parse.
  if (!line.includes('"tool_use"') && !line.includes('"tool_result"')) return [];
  const record = RecordSchema.safeParse(JSON.parse(line));
  if (!record.success || !Array.isArray(record.data.message?.content)) return [];
  const at = Date.parse(record.data.timestamp);
  if (Number.isNaN(at)) return [];
  const { type, cwd } = record.data;
  const steps: LogSearchStep[] = [];
  for (const part of record.data.message.content) {
    if (type === 'assistant' && cwd !== undefined) {
      const call = ToolCallSchema.safeParse(part);
      if (!call.success) continue;
      const commands = findToolSearchCommands(call.data.name, call.data.input, cwd);
      if (commands.length > 0) steps.push({ phase: 'start', id: call.data.id, at, commands });
    } else if (type === 'user') {
      const result = ToolResultSchema.safeParse(part);
      if (result.success)
        steps.push({ phase: 'end', id: result.data.tool_use_id, at, output: readOutput(result.data.content) });
    }
  }
  return steps;
}

/** The searches and the reads (S39b) of a tool call. `folder` is the folder of the session. */
function findToolSearchCommands(tool: string, input: Record<string, unknown>, folder: string): SearchCommand[] {
  if (tool === 'Bash') return typeof input.command === 'string' ? findSearchCommands(input.command, folder) : [];
  if (tool === 'Read') {
    return typeof input.file_path === 'string'
      ? [{ program: tool, paths: [input.file_path], folder, isRead: true }]
      : [];
  }
  if (!SEARCH_TOOLS.has(tool) || typeof input.pattern !== 'string') return [];
  const paths = typeof input.path === 'string' ? [input.path] : [];
  return [{ program: tool, pattern: input.pattern, paths, folder }];
}

/** The text of a tool result: a string, or a list of parts. */
function readOutput(content: z.infer<typeof ToolResultSchema>['content']): string {
  if (content === undefined) return '';
  if (typeof content === 'string') return content;
  return content.map((part) => part.text ?? '').join('\n');
}
