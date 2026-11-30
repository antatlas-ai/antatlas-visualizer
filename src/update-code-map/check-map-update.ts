import { FEATURE_FILE_PATH } from '../analysed-repo/feature-file-schema.ts';
import { MAP_FILE_PATH, readMapFile, type StoredCodeMap } from '../analysed-repo/map-file.ts';
import { readModifiedTime } from '../analysed-repo/repo-files.ts';
import type { Target } from '../build-code-map/index.ts';
import type { MapUpdateStatus } from '../code-map-contract/map-update-status-schema.ts';
import { readGitState } from './read-git-state.ts';

/** The length of a commit id in a message, as `git log --oneline` shows it. */
const SHORT_COMMIT_LENGTH = 7;
/** The number of the changed files that a message names. */
const NAMED_FILE_COUNT = 5;

/**
 * Compares the stored map with the target branch and with the working tree. The map needs an
 * update when it is not stored, when it is not at the last commit of the branch, when it is for
 * another entry file, when the feature file changed after it, or when a file that can change the map
 * has uncommitted changes. The update can start only when HEAD is at the last commit of the branch
 * and these files have no uncommitted changes: then the commit in the map tells the truth.
 */
export function checkMapUpdate(target: Target, branch: string): MapUpdateStatus {
  const reasons: string[] = [];
  const blockers: string[] = [];
  let storedMap: ReturnType<typeof readMapFile>;
  try {
    storedMap = readMapFile(target.repoPath);
    if (!storedMap) reasons.push(`The map is not stored in ${MAP_FILE_PATH}.`);
  } catch (error) {
    reasons.push(`The stored map cannot be read: ${(error as Error).message}`);
  }

  const git = readGitState(target.repoPath, branch, storedMap?.commit);
  if (git.problem) blockers.push(git.problem);
  else if (!git.branchCommit) blockers.push(`The repo has no branch "${branch}" with a commit.`);
  else if (git.headCommit !== git.branchCommit) {
    blockers.push(`HEAD is not at the last commit of "${branch}". Switch to "${branch}" first.`);
  }

  if (storedMap && storedMap.branch !== branch) {
    reasons.push(`The map is for the branch "${storedMap.branch}", not for "${branch}".`);
  } else if (storedMap && (git.problem || !git.branchCommit)) {
    reasons.push(`The map cannot be compared with "${branch}".`);
  } else if (storedMap && git.branchCommit && storedMap.commit !== git.branchCommit) {
    const newCommits = git.newCommitCount ? ` (${formatCount(git.newCommitCount, 'new commit')})` : '';
    reasons.push(
      `The map is at ${shortenCommit(storedMap.commit)}, and "${branch}" is at ${shortenCommit(git.branchCommit)}${newCommits}.`,
    );
  }
  if (storedMap && storedMap.entry !== target.entryFile) {
    reasons.push(`The map is for the entry file ${storedMap.entry}, not for ${target.entryFile}.`);
  }
  if (storedMap) {
    const featureFileChange = findFeatureFileChange(target.repoPath, storedMap);
    if (featureFileChange) reasons.push(featureFileChange);
  }

  const changedProjectFiles = git.changedFiles.filter((file) => target.language.canChangeMap(file));
  if (changedProjectFiles.length > 0) {
    const namedFiles = changedProjectFiles.slice(0, NAMED_FILE_COUNT).join(', ');
    const otherFileCount = changedProjectFiles.length - NAMED_FILE_COUNT;
    const otherFiles = otherFileCount > 0 ? ` and ${otherFileCount} more` : '';
    reasons.push(
      `${formatCount(changedProjectFiles.length, 'project file')} with uncommitted changes: ${namedFiles}${otherFiles}.`,
    );
    blockers.push('Commit the changes in the project files first.');
  }

  return {
    branch,
    ...(storedMap && { mapCommit: storedMap.commit }),
    ...(git.branchCommit && { branchCommit: git.branchCommit }),
    reasons,
    blockers,
  };
}

/**
 * Why the names and the descriptions of the stored map are not the ones of the feature file: the
 * file changed after the map, or the file is gone and the map has names from it.
 */
function findFeatureFileChange(repoPath: string, storedMap: StoredCodeMap): string | undefined {
  const featureFileTime = readModifiedTime(repoPath, FEATURE_FILE_PATH);
  if (featureFileTime === undefined) {
    const hasNamesFromFile = storedMap.features.some((feature) => feature.source === 'file');
    return hasNamesFromFile ? `${FEATURE_FILE_PATH} is gone, but the map has names from it.` : undefined;
  }
  const mapFileTime = readModifiedTime(repoPath, MAP_FILE_PATH);
  if (mapFileTime !== undefined && featureFileTime > mapFileTime) {
    return `${FEATURE_FILE_PATH} changed after the map was stored.`;
  }
  return undefined;
}

export function shortenCommit(commit: string): string {
  return commit.slice(0, SHORT_COMMIT_LENGTH);
}

function formatCount(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
