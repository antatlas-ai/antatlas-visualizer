import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

/**
 * The folders of git for a working tree. `gitFolder` holds `HEAD` of this working tree.
 * `commonGitFolder` holds the refs of the branches and `packed-refs`. They are different in a
 * linked worktree (`git worktree add`).
 */
export interface GitFolders {
  gitFolder: string;
  commonGitFolder: string;
}

/**
 * The git folders of the repo, also when the repo is a folder inside a git repo or a linked
 * worktree. `undefined` when the folder is not in a git repo, or git is not installed.
 */
export function findGitFolders(repoPath: string): GitFolders | undefined {
  try {
    const output = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir'], {
      cwd: repoPath,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      // A read does not lock the index of the user.
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    });
    const [gitFolder, commonGitFolder] = output.split('\n');
    if (!gitFolder || !commonGitFolder) return undefined;
    return { gitFolder: resolve(gitFolder), commonGitFolder: resolve(commonGitFolder) };
  } catch {
    return undefined;
  }
}
