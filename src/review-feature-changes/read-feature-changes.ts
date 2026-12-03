import { readMapFile, type StoredCodeMap } from '../analysed-repo/map-file.ts';
import type { ChangedFunction, Feature, TreeNode } from '../code-map-contract/code-map-schema.ts';
import type {
  DiffPart,
  FeatureChangeGroup,
  FeatureChanges,
  FeatureChangesProblem,
  FileChange,
  FunctionChange,
} from '../code-map-contract/feature-changes-schema.ts';
import { findFeaturesBelow } from '../code-map-contract/find-feature-branch.ts';
import {
  findInnermostFunction,
  listFunctionsByFile,
  toFunctionKey,
} from '../code-map-contract/find-function-at-line.ts';
import { type FeatureReview, isReviewedMap, MAP_CHANGED } from './mark-feature-reviewed.ts';

/** The reads of git that the changes need. The entry point gives them. */
export interface FileChangesReader {
  /**
   * The changed lines of the files between two commits, in the order of `files`. `undefined`: git
   * does not know one of the commits.
   */
  readChangesBetween: (
    repoPath: string,
    fromCommit: string,
    toCommit: string,
    files: readonly string[],
  ) => FileChange[] | undefined;
  /**
   * The last commit that changed each file, up to `toCommit`, with its changed lines (fix of S50).
   * `undefined`: git does not know `toCommit`.
   */
  readLastChanges: (repoPath: string, toCommit: string, files: readonly string[]) => FileChange[] | undefined;
}

/**
 * The changes of a feature, or why the server cannot give them. `isMapChanged`: the page shows
 * another map, and must load the stored map again.
 */
export type FeatureChangesResult = { changes: FeatureChanges } | { problem: string; isMapChanged: boolean };

/**
 * The changes of the code of a feature since the last view of the user (S50, S53): the panel «Changes» of the
 * page shows them when the user selects the feature. A group for the feature and for each marked feature below
 * it, in the order of the map. A mark of the rule by function (S52) gives each changed function with only the
 * parts of the changes of its lines. A mark of the rule by file gives each changed file (S50). Without the
 * commit of the last view, or when git does not know it, each file shows its last commit (fix of S50).
 */
export function readFeatureChanges(
  repoPath: string,
  { featureId, ...shownMap }: FeatureReview,
  readFileChanges: FileChangesReader,
): FeatureChangesResult {
  const map = readMapFile(repoPath);
  if (!isReviewedMap(map, shownMap)) return { problem: MAP_CHANGED, isMapChanged: true };
  if (!map.features.some((feature) => feature.id === featureId)) {
    return { problem: `The stored map has no feature with the id ${featureId}.`, isMapChanged: false };
  }
  const belowIds = findFeaturesBelow(map.features, featureId);
  const functionsByFile = listFunctionsByFile(map);
  const groups = map.features
    .filter((feature) => (feature.id === featureId || belowIds.has(feature.id)) && feature.change !== undefined)
    .map((feature) => readGroup(repoPath, map, feature, functionsByFile, readFileChanges));
  return { changes: { featureId, commit: map.commit, groups } };
}

/** The changes of one marked feature. */
function readGroup(
  repoPath: string,
  map: StoredCodeMap,
  feature: Feature,
  functionsByFile: ReadonlyMap<string, readonly TreeNode[]>,
  readFileChanges: FileChangesReader,
): FeatureChangeGroup {
  const { changedSince, changedFunctions } = feature;
  const files = changedFunctions
    ? [...new Set(changedFunctions.map(({ file }) => file))]
    : (feature.changedModules ?? []);
  const between =
    changedSince === undefined
      ? undefined
      : readFileChanges.readChangesBetween(repoPath, changedSince, map.commit, files);
  const problem: FeatureChangesProblem | undefined = between
    ? undefined
    : changedSince === undefined
      ? 'last-view-unknown'
      : 'commit-unknown';
  const fileChanges =
    between ?? addMarkStates(feature, files, readFileChanges.readLastChanges(repoPath, map.commit, files));
  const group = {
    featureId: feature.id,
    featureName: feature.name,
    change: feature.change ?? 'changed',
    ...(changedSince !== undefined && { changedSince }),
    ...(problem && { problem }),
  };
  if (!changedFunctions) return { ...group, functions: [], files: fileChanges };
  const functions = changedFunctions.map((changedFunction) =>
    describeFunctionChange(
      changedFunction,
      fileChanges.find(({ file }) => file === changedFunction.file),
      functionsByFile.get(changedFunction.file) ?? [],
    ),
  );
  return { ...group, functions, files: [] };
}

/**
 * The change of one function: only the lines of the parts of its file whose innermost function is this function
 * (as `findChangedFunctions`): not the lines of a function inside it. The top-level code of a file (the name of
 * the file) gets the lines outside each function. A part keeps a line only when it keeps a changed line. A function that changed only by the
 * top-level code of its file (a constant or a type, S52) gets the lines of the top-level code.
 */
function describeFunctionChange(
  changedFunction: ChangedFunction,
  fileChange: FileChange | undefined,
  functions: readonly TreeNode[],
): FunctionChange {
  const allParts = fileChange?.diff?.parts ?? [];
  const holderKey = (first: number, last: number) => {
    const holder = findInnermostFunction(functions, first, last);
    return holder && toFunctionKey(holder);
  };
  const isTopLevel = (first: number, last: number) => holderKey(first, last) === undefined;
  // A line of a function inside this function belongs to the inner function.
  const isOwnLine =
    changedFunction.name === changedFunction.file
      ? isTopLevel
      : (first: number, last: number) => holderKey(first, last) === toFunctionKey(changedFunction);
  const ownParts = keepPartLines(allParts, isOwnLine);
  const parts = ownParts.length > 0 ? ownParts : keepPartLines(allParts, isTopLevel);
  const countLines = (kind: 'added' | 'removed') =>
    parts.reduce((count, part) => count + part.lines.filter((line) => line.kind === kind).length, 0);
  return {
    ...changedFunction,
    state: fileChange?.state ?? 'modified',
    addedLineCount: countLines('added'),
    removedLineCount: countLines('removed'),
    parts,
    ...(fileChange?.lastChange && { lastChange: fileChange.lastChange }),
  };
}

/**
 * The parts with only the lines whose place at the new commit passes `isKept`: an added or a context line is at
 * its own line; a removed line is between the line before it and the line after it. A part without a changed
 * line goes away. The first lines of a part are the lines of its first kept line.
 */
function keepPartLines(parts: readonly DiffPart[], isKept: (first: number, last: number) => boolean): DiffPart[] {
  const keptParts: DiffPart[] = [];
  for (const part of parts) {
    let oldNumber = part.oldLine;
    let newNumber = part.newLine;
    let first: { oldLine: number; newLine: number } | undefined;
    const lines: DiffPart['lines'] = [];
    for (const line of part.lines) {
      const place: [number, number] = line.kind === 'removed' ? [newNumber - 1, newNumber] : [newNumber, newNumber];
      if (isKept(...place)) {
        first ??= { oldLine: oldNumber, newLine: newNumber };
        lines.push(line);
      }
      if (line.kind !== 'added') oldNumber += 1;
      if (line.kind !== 'removed') newNumber += 1;
    }
    if (first && lines.some((line) => line.kind !== 'context')) {
      keptParts.push({ ...first, ...(part.heading && { heading: part.heading }), lines });
    }
  }
  return keptParts;
}

/**
 * The last changes of the files of a group. A file without a commit in git, or each file when git does not know
 * the commit of the map, gets the state that the marks of the map tell: new or changed.
 */
function addMarkStates(
  feature: Feature,
  files: readonly string[],
  fileChanges: readonly FileChange[] | undefined,
): FileChange[] {
  const newFiles = new Set(feature.newModules);
  return files.map((file, index) => {
    const fileChange = fileChanges?.[index];
    if (fileChange?.lastChange) return fileChange;
    return { file, state: newFiles.has(file) ? 'added' : 'modified' };
  });
}
