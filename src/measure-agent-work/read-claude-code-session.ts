import { z } from 'zod';
import type { AgentSession, AgentTask, ApiCall, RepoCard, TokenUsage, ToolCall } from './agent-session.ts';

// The reader of the session log of Claude Code (`<log folder>/<project>/<session>.jsonl`). The format of the log is
// not a contract of Claude Code: the rules come from the real logs of this repo, and the tests check them on its
// lines (`tests/support/agent-log-lines.ts`).

const TimeSchema = z.iso.datetime({ offset: true });

/** The token counts of an answer. A log without `cache_creation` has only the sum of the cache writes. */
const UsageSchema = z.object({
  input_tokens: z.number(),
  output_tokens: z.number(),
  cache_read_input_tokens: z.number().nullish(),
  cache_creation_input_tokens: z.number().nullish(),
  cache_creation: z.object({ ephemeral_5m_input_tokens: z.number(), ephemeral_1h_input_tokens: z.number() }).nullish(),
});

/** One line of an answer of the model. An answer with more than one part has one line for each part. */
const AssistantRecordSchema = z.object({
  type: z.literal('assistant'),
  sessionId: z.string(),
  timestamp: TimeSchema,
  cwd: z.string(),
  message: z.object({ id: z.string(), model: z.string(), content: z.array(z.unknown()), usage: UsageSchema }),
});

/** A record of the user side: a prompt, a tool result, or a message of the harness. */
const UserRecordSchema = z.object({
  type: z.literal('user'),
  sessionId: z.string(),
  timestamp: TimeSchema,
  isMeta: z.boolean().optional(),
  isCompactSummary: z.boolean().optional(),
  message: z.object({ content: z.union([z.string(), z.array(z.unknown())]) }),
});

/**
 * The additional context of a hook (S61d). The hook `edit-hook` (S60a) of an edit writes it after the result of the
 * tool call: `toolUseID` is the id of the tool call. Another attachment (for example `hook_success`) is not one. The
 * hook `session-hook` (S67a) writes the repo card at the start of a session (S67c).
 */
const HookContextRecordSchema = z.object({
  type: z.literal('attachment'),
  timestamp: TimeSchema,
  attachment: z.object({
    type: z.literal('hook_additional_context'),
    hookName: z.string(),
    toolUseID: z.string(),
    content: z.array(z.string()),
  }),
});

const RecordSchema = z.discriminatedUnion('type', [AssistantRecordSchema, UserRecordSchema, HookContextRecordSchema]);

/** The start of the name of a hook after a tool call: `PostToolUse:Edit`. */
const POST_TOOL_USE_HOOK_START = 'PostToolUse:';

/** The start of a report of `edit-hook`: the first line of the format of S59. */
const IMPACT_REPORT_START = 'The impact of the edit of ';

/** The start of a report of `search-hook`: the first line of the format of S63a (S63b). */
const SEARCH_REPORT_START = 'The functions of the map with the searched name ';

/**
 * The name of the hook at the start of a session (S67c). The real record of the additional context has the name
 * `SessionStart`; the record `hook_success` before it has `SessionStart:<source>`. The two names count.
 */
const SESSION_START_HOOK_NAME = 'SessionStart';

/** The start of a repo card: `REPO_CARD_MARK` of `make-repo-card` (S67a). The meter keeps its own copy of the mark. */
const REPO_CARD_START = 'AntAtlas card of the repo\n';

/** The name of the hook before a prompt of the user (S68e): it gives the card of the task after the prompt record. */
const PROMPT_HOOK_NAME = 'UserPromptSubmit';

/**
 * The start of a task card: the first line of `makeTaskCard` of `make-task-card` (S68b). The meter keeps its own copy
 * of the mark, as for the card of a feature (S62e).
 */
const TASK_CARD_START = 'AntAtlas card of the task\n';

const ToolUseSchema = z.object({
  type: z.literal('tool_use'),
  id: z.string(),
  name: z.string(),
  input: z.record(z.string(), z.unknown()),
});

/** A prompt in a list: only text parts. A list with a tool result is not a prompt. */
const TextPartsSchema = z.array(z.object({ type: z.literal('text'), text: z.string() })).min(1);

/** The model of a message that the harness writes itself, without an API call (for example an API error). */
const SYNTHETIC_MODEL = '<synthetic>';

/** The starts of a text that the harness writes as a user record: the text is not a prompt. */
const HARNESS_TEXT_STARTS = [
  '<task-notification>',
  '<local-command-stdout>',
  '<local-command-caveat>',
  '[Request interrupted by user',
];

/**
 * The tasks of one session log, in the order of the lines. A task starts at a prompt, and has the API calls up to the
 * next prompt. A prompt without an API call (for example `/clear`) gives no task. An API call before the first prompt
 * is in no task. The id of the session is the `sessionId` of its records. A report of the hook `edit-hook` belongs
 * to the API call with its tool call (S61d). A card of the hook `prompt-hook` belongs to the task of its prompt (S68e).
 */
export function readClaudeCodeSession(lines: Iterable<string>): AgentSession {
  let id = '';
  const tasks: AgentTask[] = [];
  const apiCalls = new Map<string, ApiCall>();
  const apiCallsByToolCall = new Map<string, ApiCall>();
  const repoCards: RepoCard[] = [];
  let currentTask: AgentTask | undefined;
  for (const line of lines) {
    let value: unknown;
    // The handler of one line: a line that is not JSON (for example the last line while the agent writes it) gives
    // nothing, and the next lines still count.
    try {
      value = JSON.parse(line);
    } catch {
      continue;
    }
    const record = RecordSchema.safeParse(value);
    if (!record.success) continue;
    if (record.data.type === 'attachment') {
      addHookReports(record.data.attachment, apiCallsByToolCall);
      repoCards.push(...readRepoCards(record.data));
      if (currentTask !== undefined) addTaskCard(record.data.attachment, currentTask);
      continue;
    }
    id ||= record.data.sessionId;
    if (record.data.type === 'user') {
      const prompt = readPrompt(record.data);
      if (prompt === undefined) continue;
      currentTask = { prompt, startedAt: Date.parse(record.data.timestamp), apiCalls: [] };
      tasks.push(currentTask);
      continue;
    }
    const { message } = record.data;
    if (message.model === SYNTHETIC_MODEL) continue;
    const toolCalls = readToolCalls(message.content);
    let apiCall = apiCalls.get(message.id);
    if (apiCall) {
      apiCall.toolCalls.push(...toolCalls);
    } else {
      apiCall = {
        messageId: message.id,
        model: message.model,
        at: Date.parse(record.data.timestamp),
        folder: record.data.cwd,
        usage: readTokenUsage(message.usage),
        toolCalls,
      };
      apiCalls.set(message.id, apiCall);
      currentTask?.apiCalls.push(apiCall);
    }
    for (const toolCall of toolCalls) apiCallsByToolCall.set(toolCall.id, apiCall);
  }
  const session: AgentSession = { id, tasks: tasks.filter((task) => task.apiCalls.length > 0) };
  return repoCards.length > 0 ? { ...session, repoCards } : session;
}

/**
 * The repo cards in the additional context of the hook at the start of a session (S67c): each text that starts with
 * the mark of a repo card. Another hook, and another text of the same hook, give no card.
 */
function readRepoCards(record: z.infer<typeof HookContextRecordSchema>): RepoCard[] {
  const { hookName, content } = record.attachment;
  if (hookName !== SESSION_START_HOOK_NAME && !hookName.startsWith(`${SESSION_START_HOOK_NAME}:`)) return [];
  const at = Date.parse(record.timestamp);
  return content
    .filter((text) => text.startsWith(REPO_CARD_START))
    .map((text) => ({ at, byteCount: Buffer.byteLength(text, 'utf8') }));
}

/**
 * Adds the card of the task in the additional context of the hook before a prompt (S68e) to the task of the prompt:
 * Claude Code writes the record after the prompt, before the first API call. Each text that starts with the mark of a
 * task card counts. Another hook, and another text of the same hook, give no card.
 */
function addTaskCard(context: z.infer<typeof HookContextRecordSchema>['attachment'], task: AgentTask): void {
  if (context.hookName !== PROMPT_HOOK_NAME && !context.hookName.startsWith(`${PROMPT_HOOK_NAME}:`)) return;
  for (const text of context.content) {
    if (!text.startsWith(TASK_CARD_START)) continue;
    task.taskCard = { byteCount: (task.taskCard?.byteCount ?? 0) + Buffer.byteLength(text, 'utf8') };
  }
}

/**
 * Adds the reports of `edit-hook` and of `search-hook` (S63b) in the additional context of a hook to the API call of
 * its tool call. Only a hook after a tool call, and only a text that starts as a report: another hook can add another
 * context.
 */
function addHookReports(
  context: z.infer<typeof HookContextRecordSchema>['attachment'],
  apiCallsByToolCall: ReadonlyMap<string, ApiCall>,
): void {
  if (!context.hookName.startsWith(POST_TOOL_USE_HOOK_START)) return;
  const apiCall = apiCallsByToolCall.get(context.toolUseID);
  if (apiCall === undefined) return;
  const editReports = context.content.filter((text) => text.startsWith(IMPACT_REPORT_START));
  const searchReports = context.content.filter((text) => text.startsWith(SEARCH_REPORT_START));
  if (editReports.length > 0) apiCall.hookReports = [...(apiCall.hookReports ?? []), ...editReports];
  if (searchReports.length > 0) {
    apiCall.searchHookReports = [...(apiCall.searchHookReports ?? []), ...searchReports];
  }
}

/** The text of a prompt of the user; `undefined` for a tool result and for a message of the harness. */
function readPrompt(record: z.infer<typeof UserRecordSchema>): string | undefined {
  if (record.isMeta || record.isCompactSummary) return undefined;
  const text = readText(record.message.content);
  if (text === undefined || HARNESS_TEXT_STARTS.some((start) => text.startsWith(start))) return undefined;
  return text;
}

/** The text of a user record: a string, or a list of text parts only; `undefined` for other content. */
function readText(content: string | readonly unknown[]): string | undefined {
  if (typeof content === 'string') return content;
  const textParts = TextPartsSchema.safeParse(content);
  return textParts.success ? textParts.data.map((part) => part.text).join('\n') : undefined;
}

function readToolCalls(content: readonly unknown[]): ToolCall[] {
  return content.flatMap((part) => {
    const toolUse = ToolUseSchema.safeParse(part);
    return toolUse.success ? [{ id: toolUse.data.id, tool: toolUse.data.name, input: toolUse.data.input }] : [];
  });
}

/** Without `cache_creation`, each cache write counts as a write for 5 minutes: the default time of the API. */
function readTokenUsage(usage: z.infer<typeof UsageSchema>): TokenUsage {
  const cacheWrites = usage.cache_creation_input_tokens ?? 0;
  return {
    input: usage.input_tokens,
    cacheRead: usage.cache_read_input_tokens ?? 0,
    cacheWrite5m: usage.cache_creation?.ephemeral_5m_input_tokens ?? cacheWrites,
    cacheWrite1h: usage.cache_creation?.ephemeral_1h_input_tokens ?? 0,
    output: usage.output_tokens,
  };
}
