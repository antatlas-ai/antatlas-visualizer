import type { CodeMap, TreeNode } from '../code-map-contract/code-map-schema.ts';
import type { FileLineChanges } from './parse-file-diff.ts';

/**
 * The changed code between a commit and the commit of the map (S52). A changed line belongs to the
 * innermost function whose lines hold it. A changed line outside each function is a change of the
 * top-level code of its file: an import, a constant or a type.
 */
export interface ChangedCode {
  /** The changed functions, as `${file}:${line}` of their node in the map. */
  functionKeys: ReadonlySet<string>;
  /** The files with a changed line outside each function. */
  topLevelFiles: ReadonlySet<string>;
  /**
   * The files with a changed top-level line and no changed function: a change of a constant or of a type. The
   * engine does not know which functions use it: each function of the file counts.
   */
  topLevelOnlyFiles: ReadonlySet<string>;
  /** The changed files that did not exist at the earlier commit. */
  addedFiles: ReadonlySet<string>;
}

/** The key of a function node in `ChangedCode.functionKeys`. */
export function toFunctionKey(node: Pick<TreeNode, 'file' | 'line'>): string {
  return `${node.file}:${node.line}`;
}

/**
 * The changed functions of the map from the changed lines of each file (S52). The functions come from the
 * nodes of the tree and of `unreached` with `endLine`. A removed place belongs to the innermost function that
 * holds the line before it and the line after it: else the removed lines were outside each function.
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
    const addChange = (holder: TreeNode | undefined): void => {
      if (holder) {
        functionKeys.add(toFunctionKey(holder));
        hasChangedFunction = true;
      } else topLevelFiles.add(file);
    };
    for (const line of addedLines) addChange(findInnermostFunction(functions, line, line));
    for (const line of removalPoints) addChange(findInnermostFunction(functions, line, line + 1));
    if (topLevelFiles.has(file) && !hasChangedFunction) topLevelOnlyFiles.add(file);
  }
  return { functionKeys, topLevelFiles, topLevelOnlyFiles, addedFiles };
}

/** The function nodes of each file with their last line, one node for each first line. */
function listFunctionsByFile({ root, unreached = [] }: Pick<CodeMap, 'root' | 'unreached'>): Map<string, TreeNode[]> {
  const byFile = new Map<string, Map<number, TreeNode>>();
  const visit = (node: TreeNode): void => {
    if (node.mark === undefined && node.kind !== 'file' && node.endLine !== undefined) {
      const functions = byFile.get(node.file) ?? new Map<number, TreeNode>();
      functions.set(node.line, node);
      byFile.set(node.file, functions);
    }
    node.children.forEach(visit);
  };
  visit(root);
  for (const file of unreached) file.nodes.forEach(visit);
  return new Map([...byFile].map(([file, functions]) => [file, [...functions.values()]]));
}

/** The innermost function whose lines hold the lines from `first` to `last`: the latest first line, then the earliest last line. */
function findInnermostFunction(functions: readonly TreeNode[], first: number, last: number): TreeNode | undefined {
  let innermost: TreeNode | undefined;
  for (const node of functions) {
    const endLine = node.endLine ?? node.line;
    if (node.line > first || endLine < last) continue;
    const isInner =
      !innermost || node.line > innermost.line || (node.line === innermost.line && endLine < (innermost.endLine ?? 0));
    if (isInner) innermost = node;
  }
  return innermost;
}
