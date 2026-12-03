// The contract between the engine and one programming language.
// The walk of the tree, the map schema and the page know only this contract.
// To add a language, write a new adapter in `languages/<language>/` and add it to `languages/index.ts`.

import type { TestType, TreeNodeKind } from '../../code-map-contract/code-map-schema.ts';

export type { TestType };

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
  /** The last line of the function (1-based, S52). Absent: the language does not tell it, or the top-level code of a file. */
  endLine?: number;
  /**
   * True when the function has no code: a member of an interface or an abstract method. The code
   * that runs is a function that the caller gives. `findCallees` gives no callees for it.
   */
  isAbstract?: boolean;
}

/** A test file of the repo: its code is not on the map (S41), the map has the list of the test files (S42a). */
export interface TestCode {
  /** The top-level code of the test file. `findCallees` gives the calls of the test, also in its callbacks. */
  code: CodeFunction;
  type: TestType;
}

export interface CallGraph {
  /** The top-level code of each entry file, in the order of the entry files. */
  readonly roots: readonly CodeFunction[];
  /**
   * The functions of the repo that `caller` calls or gives to a call as an argument, in source order.
   * Functions from dependencies and from the runtime are not included.
   * The code of the product has no callees in the tests (S41). The code of a test has both.
   * Async, so that an adapter can ask an external process (for example, a language server).
   */
  findCallees(caller: CodeFunction): Promise<CodeFunction[]>;
  /**
   * The functions of the repo that the code of `caller` names without a call, in source order: in an
   * object or a table, in a condition, and the functions of a class that it creates or names. A
   * function without code is not in the list. A function of `findCallees` can be in the list too.
   */
  findNamedFunctions(caller: CodeFunction): Promise<CodeFunction[]>;
  /**
   * All of the functions with a name and with code in the repo, in the order of the files and of the
   * source: also the functions that no code reaches, for example dead code. The code of the
   * tests is not in the list (S41).
   */
  listFunctions(): Promise<CodeFunction[]>;
  /** The test files of the repo, in the order of their paths, without the helpers of the tests (S42a). */
  listTests(): Promise<TestCode[]>;
  close(): void;
}

/**
 * The entry files of a repo for one language. The main program comes first: the tool selects the
 * language by it. The other entry files (for example, the scripts of the web pages) come after it.
 */
export interface EntryFiles {
  /** The main program, for example `bin` or `main` of `package.json`; `undefined` when the repo has none. */
  mainEntryFile: string | undefined;
  /** The other entry files, without the main entry file. A file comes one time only. */
  otherEntryFiles: string[];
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
  /** True for a file of the tests, also for a helper of the tests. The path is from the repo root. */
  isTestFile(file: string): boolean;
  /** The entry files of the repo for this language, from the repo root. */
  findEntryFiles(repoPath: string): EntryFiles;
  /** The call graph from one or more entry files. A function of two entry files has one id. */
  openCallGraph(repoPath: string, entryFiles: readonly string[]): Promise<CallGraph>;
}
