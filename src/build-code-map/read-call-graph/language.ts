// The contract between the engine and one programming language.
// The walk of the tree, the map schema and the page know only this contract.
// To add a language, write a new adapter in `languages/<language>/` and add it to `languages/index.ts`.

import type { TreeNodeKind } from '../../code-map-contract/code-map-schema.ts';

/** The kinds of a function of the repo. The node `repo` is not a function: the walk makes it. */
export type CodeFunctionKind = Exclude<TreeNodeKind, 'repo'>;

/** A function of the repo, or the top-level code of a file. The shape does not depend on the language. */
export interface CodeFunction {
  /** Stable for one function in one run. Two calls of the same function give the same id. */
  id: string;
  /**
   * The name that the map shows. The `function` field of an entry in `.antatlas/features.json`
   * matches it, thus the format is a part of the contract for each language:
   * - a file: the path from the repo root, the same as `file`;
   * - a function: its name, for example `login`;
   * - a method: the class and the method, for example `UserController.login`.
   */
  name: string;
  kind: CodeFunctionKind;
  /** The path from the repo root, with `/` as the separator. */
  file: string;
  /** 1-based. */
  line: number;
  /**
   * True when the function has no code: a member of an interface or an abstract method. The code
   * that runs is a function that the caller gives. `findCallees` gives no callees for it.
   */
  isAbstract?: boolean;
}

export interface CallGraph {
  /** The top-level code of each entry file, in the order of the entry files. */
  readonly roots: readonly CodeFunction[];
  /**
   * The functions of the repo that `caller` calls or gives to a call as an argument, in source order.
   * Functions from dependencies and from the runtime are not included.
   * Async, so that an adapter can ask an external process (for example, a language server).
   */
  findCallees(caller: CodeFunction): Promise<CodeFunction[]>;
  close(): void;
}

export interface Language {
  /** For example, `typescript`. The map shows it. */
  id: string;
  /** True when the file is a source file of the language, for example `app.ts`, but not `app.d.ts`. */
  isSourceFile(file: string): boolean;
  /**
   * True when a change of the file can change the map: a file that the call graph reads (also the
   * code of another language that the adapter reads) or a file of the configuration of the project.
   * The tool stores the map at a commit only when these files have no uncommitted changes.
   */
  canChangeMap(file: string): boolean;
  /**
   * The entry files from the repo root, the main entry file first. An empty list when the repo has no
   * entry point for this language. A file comes one time only.
   */
  findEntryFiles(repoPath: string): string[];
  /** The call graph from one or more entry files. A function of two entry files has one id. */
  openCallGraph(repoPath: string, entryFiles: readonly string[]): Promise<CallGraph>;
}
