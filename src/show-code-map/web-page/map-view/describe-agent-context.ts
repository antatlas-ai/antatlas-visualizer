import type {
  AgentContext,
  AgentHookKind,
  InstalledAgentHook,
} from '../../../code-map-contract/agent-context-schema.ts';

// The words of the panel «Agent context» (S67b): when each hook of antatlas runs, from the matcher of its group in the
// settings of Claude Code; whether the hook is on; and the size of a text that goes to the agent.

/** The kinds in the order of the blocks of the panel. */
export const AGENT_HOOK_KINDS: readonly AgentHookKind[] = ['session-hook', 'edit-hook', 'search-hook'];

/**
 * The matcher that `setup` writes for each kind (`makeAgentHookGroup` of `install-agent-hooks`). The panel tells when
 * a hook that is off would run. A test compares the two lists.
 */
export const SETUP_MATCHERS: Readonly<Record<AgentHookKind, string>> = {
  'session-hook': 'startup|clear|compact',
  'edit-hook': 'Edit|MultiEdit|Write',
  'search-hook': 'Bash|Grep',
};

/** The sources of the start of a session in a matcher of `SessionStart`. */
const SESSION_SOURCE_WORDS: Readonly<Record<string, string>> = {
  startup: 'at the start of a session',
  clear: 'after /clear',
  compact: 'after a compaction',
  resume: 'on resume',
};

/** The tools in a matcher of `PostToolUse`, with the condition of the report of each kind. */
const KNOWN_TOOLS: readonly string[] = ['Edit', 'MultiEdit', 'Write', 'Bash', 'Grep'];
const REPORT_CONDITIONS: Readonly<Record<AgentHookKind, string>> = {
  'session-hook': '',
  'edit-hook': 'when the edit changes a function of the map',
  'search-hook': 'when the agent searches for the name of a function of the map',
};

/** The settings files of Claude Code, with where they apply. */
const SETTINGS_FILE_WORDS: Readonly<Record<string, string>> = {
  '.claude/settings.json': '.claude/settings.json (shared through git)',
  '.claude/settings.local.json': '.claude/settings.local.json (only on this computer)',
};

/** «a», «a or b», «a, b or c». */
function joinWords(words: readonly string[], lastJoin: string): string {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} ${lastJoin} ${words.at(-1)}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * When Claude Code runs the hook of this kind with this matcher. An absent or empty matcher, or `*`, matches each
 * source or each tool. A matcher with another part (a regular expression, an unknown tool) gets a general text.
 */
export function describeHookTime(kind: AgentHookKind, matcher: string | undefined): string {
  const isAll = matcher === undefined || matcher === '' || matcher === '*';
  const parts = isAll ? [] : matcher.split('|');
  if (kind === 'session-hook') {
    if (isAll) return 'At each start of a session, also on resume.';
    if (!parts.every((part) => part in SESSION_SOURCE_WORDS)) {
      return `At a start of a session that matches "${matcher}".`;
    }
    const sources = Object.keys(SESSION_SOURCE_WORDS).filter((source) => parts.includes(source));
    const text = capitalize(
      joinWords(
        sources.map((source) => SESSION_SOURCE_WORDS[source] ?? source),
        'and',
      ),
    );
    return parts.includes('resume') ? `${text}.` : `${text}. Not on resume.`;
  }
  const condition = REPORT_CONDITIONS[kind];
  if (isAll) return `After each tool call, ${condition}.`;
  if (!parts.every((part) => KNOWN_TOOLS.includes(part))) return `After a tool call that matches "${matcher}".`;
  const tools = KNOWN_TOOLS.filter((tool) => parts.includes(tool));
  return `After ${joinWords(tools, 'or')}, ${condition}.`;
}

/** The status of the hook of one kind in the settings of the repo. */
export type HookStatus =
  | { state: 'on'; hooks: InstalledAgentHook[] }
  | { state: 'unknown'; problems: AgentContext['settingsProblems'] }
  | { state: 'off' };

/**
 * On: a settings file has the hook. Unknown: no file that the server read has it, and a file cannot be read. Off: no
 * settings file has it.
 */
export function findHookStatus(context: AgentContext, kind: AgentHookKind): HookStatus {
  const hooks = context.hooks.filter((hook) => hook.kind === kind);
  if (hooks.length > 0) return { state: 'on', hooks };
  if (context.settingsProblems.length > 0) return { state: 'unknown', problems: context.settingsProblems };
  return { state: 'off' };
}

/**
 * Whether a new session gets the card of the repo now (qa of S67b): only the hook `session-hook` sends it. With the
 * hook off, or with a settings file that the server cannot read, the panel shows the text as a preview.
 */
export function describeRepoCardDelivery(state: HookStatus['state']): string {
  if (state === 'on') return 'A new session gets this text now. A running session keeps the card of its start.';
  if (state === 'off') return 'A preview: the hook is off, so a new session does not get this text.';
  return 'A preview: AntAtlas does not know if the hook is on, so it does not know if a new session gets this text.';
}

/** The number of the kinds with a hook that is on. */
export function countHooksOn(context: AgentContext): number {
  return AGENT_HOOK_KINDS.filter((kind) => findHookStatus(context, kind).state === 'on').length;
}

/** The settings file with where it applies: «.claude/settings.json (shared through git)». */
export function describeSettingsFile(settingsFile: string): string {
  return SETTINGS_FILE_WORDS[settingsFile] ?? settingsFile;
}

/** The size of the text in UTF-8: the limits of the cards and of the reports are in bytes. */
export function measureTextBytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** About 4 bytes for each token of the model: the panel tells an estimate. */
const BYTES_PER_TOKEN = 4;

function formatNumber(value: number): string {
  return value.toLocaleString('en-US');
}

/** «1,108 of 4,096 bytes · ≈ 277 tokens». */
export function describeTextSize(byteCount: number, byteLimit: number): string {
  const tokenCount = Math.round(byteCount / BYTES_PER_TOKEN);
  return `${formatNumber(byteCount)} of ${formatNumber(byteLimit)} bytes · ≈ ${formatNumber(tokenCount)} tokens`;
}

/** «at most 2,048 bytes · ≈ 512 tokens». */
export function describeTextLimit(byteLimit: number): string {
  return `at most ${formatNumber(byteLimit)} bytes · ≈ ${formatNumber(Math.round(byteLimit / BYTES_PER_TOKEN))} tokens`;
}
