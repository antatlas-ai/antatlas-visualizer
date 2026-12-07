import { isFileInRepo, readRepoFile } from '../analysed-repo/repo-files.ts';
import { parseSettingsText } from './agent-hook-settings-schema.ts';
import { AGENT_HOOK_EVENTS, type AgentHookEvent, type AgentHookKind, findAgentHookKind } from './make-agent-hook.ts';

// The hooks of antatlas that the settings of Claude Code in a repo have now (S67b): the panel «Agent context» of the
// page tells for each hook if it is on, in which settings file, and when it runs.

/** A hook of antatlas in a settings file of the repo. */
export interface InstalledAgentHook {
  kind: AgentHookKind;
  event: AgentHookEvent;
  /** The settings file from the repo root: `.claude/settings.json` or `.claude/settings.local.json`. */
  settingsFile: string;
  /** The matcher of the group of the hook. Absent: the group has no matcher. */
  matcher?: string;
}

/** A settings file that exists, but that the tool cannot read or parse. */
export interface SettingsFileProblem {
  settingsFile: string;
  problem: string;
}

export interface InstalledAgentHooks {
  /** The hooks in the order of the files (the shared settings first), of the events and of the groups. */
  hooks: InstalledAgentHook[];
  problems: SettingsFileProblem[];
}

/**
 * The hooks of antatlas in the settings files of the repo, in this order. A file that does not exist has no hook. A
 * file that exists, but that the tool cannot read or that is not a JSON object with the correct shape of the hooks,
 * gives a problem: the tool does not know its hooks.
 */
export function findHooksInSettingsFiles(repoPath: string, settingsFiles: readonly string[]): InstalledAgentHooks {
  const hooks: InstalledAgentHook[] = [];
  const problems: SettingsFileProblem[] = [];
  for (const settingsFile of settingsFiles) {
    const text = readRepoFile(repoPath, settingsFile);
    if (text === undefined) {
      if (isFileInRepo(repoPath, settingsFile)) problems.push({ settingsFile, problem: 'the file cannot be read' });
      continue;
    }
    let settings: ReturnType<typeof parseSettingsText>;
    try {
      settings = parseSettingsText(text, settingsFile);
    } catch (error) {
      problems.push({ settingsFile, problem: (error as Error).message });
      continue;
    }
    for (const event of AGENT_HOOK_EVENTS) {
      for (const group of settings.hooks?.[event] ?? []) {
        for (const hook of group.hooks) {
          const kind = findAgentHookKind(hook);
          if (kind === undefined) continue;
          hooks.push({ kind, event, settingsFile, ...(group.matcher === undefined ? {} : { matcher: group.matcher }) });
        }
      }
    }
  }
  return { hooks, problems };
}
