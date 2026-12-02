import { FEATURE_FILE_PATH } from '../analysed-repo/feature-file-schema.ts';
import { MAP_FILE_PATH, readMapFile, type StoredCodeMap } from '../analysed-repo/map-file.ts';
import { readModifiedTime } from '../analysed-repo/repo-files.ts';
import type { Target } from '../build-code-map/index.ts';
import { isSameFileList, listMapEntries } from '../code-map-contract/code-map-schema.ts';
import type { MapUpdateStatus } from '../code-map-contract/map-update-status-schema.ts';
import { readGitState } from './read-git-state.ts';

/** The length of a commit id in a message, as `git log --oneline` shows it. */
const SHORT_COMMIT_LENGTH = 7;
/** The number of the changed files that a message names. */
const NAMED_FILE_COUNT = 5;

/**
 * Compares the stored map with the target branch and with the working tree. The map needs an
 * update when it is not stored, when it is not at the last commit of the branch, when it is for
 * other entry files, when the feature file changed after it, or when a file that can change the map
 * has uncommitted changes. The update can start only when HEAD is at the last commit of the branch
 * and these files have no uncommitted changes: then the commit in the map tells the truth.
 */
export function checkMapUpdate(
  target: Target,
  branch: string,
  countWaitingSplits?: WaitingSplitCounter,
): MapUpdateStatus {
  const { entryFiles, language } = target;
  // The map has the list of the tests (S42a), but not their code (S41): a change of a test stops the
  // update, and no feature shows it. An entry file is on the map, also when it is a file of the tests.
  const isShownFile = (file: string) => entryFiles.includes(file) || !language.isTestFile(file);
  const workingTree = { entryFiles, canChangeMap: language.canChangeMap, isShownFile };
  return checkStoredMap(target.repoPath, branch, workingTree, countWaitingSplits);
}

/**
 * The number of the features of the stored map that the namer splits (S36). The entry point gives
 * the rule of the namer: this feature does not import the namer.
 */
export type WaitingSplitCounter = (map: StoredCodeMap) => number;

/**
 * The status of the stored map when the working tree has no entry file: the server shows the stored
 * map (S19). `problem` tells why the tool finds no entry file. The update cannot start until the
 * entry file is there. The changed files are the changed files of the modules of the stored map:
 * without the language, the tool knows no other project files.
 */
export function checkStoredMapWithoutEntry(
  repoPath: string,
  branch: string,
  problem: string,
  countWaitingSplits?: WaitingSplitCounter,
): MapUpdateStatus {
  return checkStoredMap(repoPath, branch, { problem }, countWaitingSplits);
}

/** The working tree of the check: its entry files and its project files, or why it has no entry file. */
type CheckedWorkingTree =
  | {
      entryFiles: readonly string[];
      canChangeMap: (file: string) => boolean;
      /** False for a file that changes the map, and whose code is not on the map: a test. */
      isShownFile: (file: string) => boolean;
    }
  | { problem: string };

function checkStoredMap(
  repoPath: string,
  branch: string,
  workingTree: CheckedWorkingTree,
  countWaitingSplits: WaitingSplitCounter | undefined,
): MapUpdateStatus {
  const reasons: string[] = [];
  const blockers: string[] = [];
  let storedMap: ReturnType<typeof readMapFile>;
  try {
    storedMap = readMapFile(repoPath);
    if (!storedMap) reasons.push(`The map is not stored in ${MAP_FILE_PATH}.`);
  } catch (error) {
    reasons.push(`The stored map cannot be read: ${(error as Error).message}`);
  }

  const git = readGitState(repoPath, branch, storedMap?.commit);
  if ('problem' in workingTree) blockers.push(`The working tree has no entry file: ${workingTree.problem}.`);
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
  const mapEntryFiles = storedMap && listMapEntries(storedMap);
  if (mapEntryFiles && 'entryFiles' in workingTree && !isSameFileList(mapEntryFiles, workingTree.entryFiles)) {
    const entryFileText = mapEntryFiles.length === 1 ? 'the entry file' : 'the entry files';
    reasons.push(
      `The map is for ${entryFileText} ${mapEntryFiles.join(', ')}, not for ${workingTree.entryFiles.join(', ')}.`,
    );
  }
  if (storedMap) {
    const featureFileChange = findFeatureFileChange(repoPath, storedMap);
    if (featureFileChange) reasons.push(featureFileChange);
  }

  const changedFiles = findChangedProjectFiles(git.changedFiles, workingTree, storedMap);
  if (changedFiles.length > 0) {
    const namedFiles = changedFiles.slice(0, NAMED_FILE_COUNT).join(', ');
    const otherFileCount = changedFiles.length - NAMED_FILE_COUNT;
    const otherFiles = otherFileCount > 0 ? ` and ${otherFileCount} more` : '';
    reasons.push(
      `${formatCount(changedFiles.length, 'project file')} with uncommitted changes: ${namedFiles}${otherFiles}.`,
    );
    blockers.push('Commit the changes in the project files first.');
  }
  const shownFiles = 'isShownFile' in workingTree ? changedFiles.filter(workingTree.isShownFile) : changedFiles;

  return {
    branch,
    ...(storedMap && { mapCommit: storedMap.commit }),
    ...(git.branchCommit && { branchCommit: git.branchCommit }),
    reasons,
    blockers,
    ...(shownFiles.length > 0 && { changedFiles: shownFiles }),
    ...(storedMap && countWaitingSplits && { waitingSplitCount: countWaitingSplits(storedMap) }),
  };
}

/**
 * The changed files that can change the map. Without the entry file, the language is not known:
 * then they are the changed files of the modules of the stored map.
 */
function findChangedProjectFiles(
  changedFiles: readonly string[],
  workingTree: CheckedWorkingTree,
  storedMap: StoredCodeMap | undefined,
): string[] {
  if ('canChangeMap' in workingTree) return changedFiles.filter((file) => workingTree.canChangeMap(file));
  const mapModules = new Set(storedMap?.features.flatMap((feature) => feature.modules));
  return changedFiles.filter((file) => mapModules.has(file));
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
