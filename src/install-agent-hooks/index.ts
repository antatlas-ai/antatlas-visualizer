// ◆ Install the hooks of antatlas for Claude Code in a repo (S66): `setup` adds the hooks of the reports of an edit and
// of a search, and the hook of the card of the repo at the start of a session (S67a), into
// `.claude/settings.local.json`, and `setup --remove` removes them. This file is the only entrance of
// the feature. It reads and writes the files of the repo only through `repo-files.ts`.

import {
  isFileInRepo,
  readRepoFile,
  removeEmptyRepoFolder,
  removeRepoFile,
  writeRepoFile,
} from '../analysed-repo/repo-files.ts';
import { addAgentHooks } from './add-agent-hooks.ts';
import { findHooksInSettingsFiles, type InstalledAgentHooks } from './find-hooks-in-settings-files.ts';
import type { HookChange } from './make-agent-hook.ts';
import { removeAgentHooks } from './remove-agent-hooks.ts';

export { type AgentHooksRequest, addAgentHooks, type SettingsEdit } from './add-agent-hooks.ts';
export type {
  InstalledAgentHook,
  InstalledAgentHooks,
  SettingsFileProblem,
} from './find-hooks-in-settings-files.ts';
export { formatHookChanges } from './format-hook-changes.ts';
export { type AgentHookKind, type HookChange, makeAgentHookGroup } from './make-agent-hook.ts';
export { removeAgentHooks } from './remove-agent-hooks.ts';

/** The folder of the settings of Claude Code in a repo. */
const SETTINGS_FOLDER = '.claude';

/** The local settings of Claude Code in a repo: git usually does not keep this file. */
export const LOCAL_SETTINGS_FILE_PATH = `${SETTINGS_FOLDER}/settings.local.json`;

/** The settings of Claude Code that git keeps. */
export const SHARED_SETTINGS_FILE_PATH = '.claude/settings.json';

/**
 * The text of the local settings. `undefined`: the repo has no such file. A file that exists but cannot be read (for
 * example, no permission) stops the setup with an error: a write would erase its contents (qa of S66).
 */
function readLocalSettings(repoPath: string): string | undefined {
  const settingsText = readRepoFile(repoPath, LOCAL_SETTINGS_FILE_PATH);
  if (settingsText === undefined && isFileInRepo(repoPath, LOCAL_SETTINGS_FILE_PATH)) {
    throw new Error(`cannot read ${LOCAL_SETTINGS_FILE_PATH}`);
  }
  return settingsText;
}

/**
 * The hooks of antatlas in the shared and in the local settings of the repo (S67b): the panel «Agent context» of the
 * page shows them. A settings file that exists but cannot be read or parsed gives a problem, not an error.
 */
export function findInstalledAgentHooks(repoPath: string): InstalledAgentHooks {
  return findHooksInSettingsFiles(repoPath, [SHARED_SETTINGS_FILE_PATH, LOCAL_SETTINGS_FILE_PATH]);
}

/** What `setup` did. */
export interface HookSetup {
  changes: HookChange[];
  /** True when the command wrote or removed the local settings file. */
  isChanged: boolean;
}

/**
 * Adds the hooks of antatlas into the local settings of the repo. `toolPath` is the absolute path of
 * `bin/antatlas-viz.ts`. When the hooks are the same, it writes nothing. An error: a settings file is not a JSON
 * object, or has a wrong shape of `hooks.PostToolUse`, and no write.
 */
export function installAgentHooks(repoPath: string, toolPath: string): HookSetup {
  const settingsText = readLocalSettings(repoPath);
  const { text, changes } = addAgentHooks({
    settingsText,
    settingsName: LOCAL_SETTINGS_FILE_PATH,
    sharedSettingsText: readRepoFile(repoPath, SHARED_SETTINGS_FILE_PATH),
    sharedSettingsName: SHARED_SETTINGS_FILE_PATH,
    toolPath,
  });
  if (text === undefined || text === settingsText) return { changes, isChanged: false };
  writeRepoFile(repoPath, LOCAL_SETTINGS_FILE_PATH, text);
  return { changes, isChanged: true };
}

/**
 * Removes the hooks of antatlas from the local settings of the repo. A file that becomes `{}` goes away, then the
 * folder `.claude/` when it is empty. An error: the file is not a JSON object, or has a wrong shape of
 * `hooks.PostToolUse`, and no write.
 */
export function uninstallAgentHooks(repoPath: string): HookSetup {
  const settingsText = readLocalSettings(repoPath);
  if (settingsText === undefined) return { changes: [], isChanged: false };
  const { text, changes } = removeAgentHooks(settingsText, LOCAL_SETTINGS_FILE_PATH);
  if (text === settingsText) return { changes, isChanged: false };
  if (text !== undefined) {
    writeRepoFile(repoPath, LOCAL_SETTINGS_FILE_PATH, text);
    return { changes, isChanged: true };
  }
  removeRepoFile(repoPath, LOCAL_SETTINGS_FILE_PATH);
  removeEmptyRepoFolder(repoPath, SETTINGS_FOLDER);
  return { changes, isChanged: true };
}
