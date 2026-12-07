import { z } from 'zod';

// The answer of `GET /api/agent-context` (S67b): what AntAtlas sends to a coding agent in this repo. The panel «Agent
// context» of the page shows it: the card of the repo that the hook `SessionStart` gives, the hooks of antatlas in the
// settings of Claude Code, and the commands that install the hooks and store the map.

/** The hooks of antatlas for Claude Code. */
export const AgentHookKindSchema = z.enum(['session-hook', 'edit-hook', 'search-hook']);
export type AgentHookKind = z.infer<typeof AgentHookKindSchema>;

/** A hook of antatlas in a settings file of the repo. */
const InstalledAgentHookSchema = z.object({
  kind: AgentHookKindSchema,
  event: z.enum(['SessionStart', 'PostToolUse']),
  /** The settings file from the repo root: `.claude/settings.json` or `.claude/settings.local.json`. */
  settingsFile: z.string(),
  /** The matcher of the group of the hook. Absent: the group has no matcher. */
  matcher: z.string().optional(),
});
export type InstalledAgentHook = z.infer<typeof InstalledAgentHookSchema>;

/**
 * The card of the repo that a new session gets now: the same text as `additionalContext` of `session-hook`. Or why
 * the agent gets no card: `no-map` (the repo has no stored map), `git-error` (git cannot list the uncommitted files).
 */
const RepoCardStateSchema = z.union([
  z.object({ text: z.string() }),
  z.object({ problem: z.enum(['no-map', 'git-error']) }),
]);
export type RepoCardState = z.infer<typeof RepoCardStateSchema>;

export const AgentContextSchema = z.object({
  repoCard: RepoCardStateSchema,
  /** The hooks of antatlas in the shared settings, then in the local settings. */
  hooks: z.array(InstalledAgentHookSchema),
  /** A settings file that exists, but that the server cannot read or parse: its hooks are not known. */
  settingsProblems: z.array(z.object({ settingsFile: z.string(), problem: z.string() })),
  /** The command `setup` of this repo: it adds the hooks into `.claude/settings.local.json`. */
  setupCommand: z.string(),
  /** The command `build` of this repo: it stores the map. */
  buildCommand: z.string(),
});
export type AgentContext = z.infer<typeof AgentContextSchema>;
