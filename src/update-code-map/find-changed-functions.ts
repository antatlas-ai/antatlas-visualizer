import type { CodeMap, TreeNode } from '../code-map-contract/code-map-schema.ts';
import {
  findInnermostFunctions,
  listFunctionsByFile,
  toFunctionKey,
} from '../code-map-contract/find-function-at-line.ts';
import type { FileLineChanges } from './parse-file-diff.ts';

/**
 * The changed code between a commit and the commit of the map (S52). A changed line belongs to the
 * innermost function whose lines hold it. A changed line outside each function is a change of the
 * top-level code of its file: an import, a constant or a type.
 */
export interface ChangedCode {
  /** The changed functions, as `toFunctionKey` of their node in the map. */
  functionKeys: ReadonlySet<string>;
  /** The files with a changed or a removed line outside each function. */
  topLevelFiles: ReadonlySet<string>;
  /**
   * The files with an added or a changed top-level line and no changed function: a change of a constant or of a
   * type. The engine does not know which functions use it: each function of the file counts.
   */
  topLevelOnlyFiles: ReadonlySet<string>;
  /** The changed files that did not exist at the earlier commit. */
  addedFiles: ReadonlySet<string>;
}

/**
 * The changed functions of the map from the changed lines of each file (S52). The functions come from the
 * nodes of the tree and of `unreached` with `endLine`. A removed place belongs to the innermost function that
 * holds the line before it and the line after it: else the removed lines were outside each function. Such a
 * removal changes the top-level code of the file, but not each function of the file (qa of S53): a removed
 * function, constant or type changes only the code that used it, and that code changed too.
 */
export function findChangedFunctions(
  map: Pick<CodeMap, 'root' | 'unreached'>,
  linesByFile: ReadonlyMap<string, FileLineChanges>,
  addedFiles: ReadonlySet<string>,
): ChangedCode {
  const functionsByFile = listFunctionsByFile(map);
  const functionKeys = new Set<string>();
  const topLevelFiles = new Set<string>();
  const topLevelOnlyFiles = new Set<string>();
  for (const [file, { addedLines, removalPoints }] of linesByFile) {
    const functions = functionsByFile.get(file) ?? [];
    let hasChangedFunction = false;
    let hasAddedTopLevelLine = false;
    const addChange = (holders: readonly TreeNode[], isAddedLine: boolean): void => {
      for (const holder of holders) functionKeys.add(toFunctionKey(holder));
      if (holders.length > 0) {
        hasChangedFunction = true;
        return;
      }
      topLevelFiles.add(file);
      if (isAddedLine) hasAddedTopLevelLine = true;
    };
    for (const line of addedLines) addChange(findInnermostFunctions(functions, line, line), true);
    for (const line of removalPoints) addChange(findInnermostFunctions(functions, line, line + 1), false);
    if (hasAddedTopLevelLine && !hasChangedFunction) topLevelOnlyFiles.add(file);
  }
  return { functionKeys, topLevelFiles, topLevelOnlyFiles, addedFiles };
}
