import { basename, extname, isAbsolute, join, relative } from 'node:path';
import { InternalSymbolName, isTypeNode, type Node, type SourceFile, SyntaxKind } from 'typescript/unstable/ast';
import { API, type Project, SymbolFlags, type Symbol as TsSymbol } from 'typescript/unstable/sync';
import { listRepoFiles, toRepoPath } from '../../../../analysed-repo/repo-files.ts';
import type { CallGraph, CodeFunction, TestCode } from '../../language.ts';
import { isFolderWithoutSource, isSkippedFolder, isTestFile, isTestFileName } from './excluded-code.ts';
import { isCodeFile } from './find-entry-files.ts';
import { findTestType, hasTests, type TestTraits } from './find-test-type.ts';

// The call graph of a TypeScript or JavaScript repo, from the checker of TypeScript 7
// (`typescript/unstable/sync`). The checker finds the true declaration behind each call, also across
// files, through imports and through CommonJS `require`.
// The API is unstable: keep the `typescript` version pinned in `package.json`.
//
// The branches of a function or a file:
// - a call or `new` of a function of the repo;
// - a function of the repo that a call gets as an argument (`router.get('/x', controller.login)`);
// - the load of a file of the repo (`import`, `require`): its top-level code runs at this point;
// - a JSX tag of a component of the repo (`<App />`): React calls the function of the component.
//   A function in a JSX attribute (`onSave={saveTask}`) is an argument of this call.
// The functions that the code names without a call are not branches (S40a): the walk asks for them
// after all of the branches, and adds only a function that no branch has. Then it asks for all of the
// functions of the repo, and keeps the ones that no code reaches (S40b).
// The code of the tests is not on the map (S41): for the code of the product, it is as the code of a
// dependency. The code of a test has its calls: they tell what the test tests (S42a).

// `node.name` and other fields differ for each kind of node. This file reads them through this
// loose type and checks `kind` first.
type LooseNode = Node & {
  name?: Node;
  body?: Node;
  initializer?: Node;
  expression?: Node;
  arguments?: readonly Node[];
  left?: Node;
  right?: Node;
  operatorToken?: Node;
  argumentExpression?: Node;
  moduleSpecifier?: Node;
  importClause?: Node & { phaseModifier?: SyntaxKind; name?: Node; namedBindings?: LooseNode };
  exportClause?: LooseNode;
  elements?: readonly LooseNode[];
  isTypeOnly?: boolean;
  modifiers?: readonly Node[];
  members?: readonly LooseNode[];
  heritageClauses?: readonly Node[];
  tagName?: Node;
  attributes?: LooseNode;
  properties?: readonly LooseNode[];
  parameters?: readonly LooseNode[];
  token?: SyntaxKind;
};

interface SymbolReference {
  /** The node to ask the checker about: the name of the callee, of the argument, or of the module. */
  node: Node;
  /**
   * - `call`: the callee of a call;
   * - `new`: `new X()`, the callee is the constructor of the class;
   * - `argument`: an argument of a call; only a function with a body counts;
   * - `module`: the module of an `import` or a `require`;
   * - `name`: a name without a call (`findNamedFunctions`); only a function with a body counts, also
   *   an accessor.
   */
  kind: 'call' | 'new' | 'argument' | 'module' | 'name';
}

const FUNCTION_EXPRESSION_KINDS = new Set([SyntaxKind.ArrowFunction, SyntaxKind.FunctionExpression]);

// The parentheses and the types around a value: `(() => {}) as Handler` is the function in it.
const VALUE_WRAPPER_KINDS = new Set([
  SyntaxKind.ParenthesizedExpression,
  SyntaxKind.AsExpression,
  SyntaxKind.SatisfiesExpression,
  SyntaxKind.TypeAssertionExpression,
  SyntaxKind.NonNullExpression,
]);

// The walk of a body does not go into these nodes: each one is a separate function, or has no code
// that runs at this point.
const SEPARATE_SCOPE_KINDS = new Set([
  SyntaxKind.FunctionDeclaration,
  SyntaxKind.MethodDeclaration,
  SyntaxKind.Constructor,
  SyntaxKind.GetAccessor,
  SyntaxKind.SetAccessor,
  SyntaxKind.InterfaceDeclaration,
  SyntaxKind.TypeAliasDeclaration,
]);

const STRING_LITERAL_KINDS = new Set([SyntaxKind.StringLiteral, SyntaxKind.NoSubstitutionTemplateLiteral]);

export async function openTypeScriptCallGraph(repoPath: string, entryFiles: readonly string[]): Promise<CallGraph> {
  if (entryFiles.length === 0) throw new Error('TypeScript got no entry file');
  const api = new API({ cwd: repoPath });
  try {
    const entryPaths = entryFiles.map((entryFile) => join(repoPath, entryFile));
    const isSearchedFile = (name: string) => isCodeFile(name) && !isTestFile(name);
    const codeFiles = listRepoFiles(repoPath, isSearchedFile, isSkippedFolder);
    const testFiles = listRepoFiles(repoPath, isCodeFile, isFolderWithoutSource).filter(isTestFile);
    const searchedPaths = [...codeFiles, ...testFiles].map((file) => join(repoPath, file));
    const openFiles = [...new Set([...entryPaths, ...searchedPaths])];
    const snapshot = api.updateSnapshot({ openFiles });
    // Each entry file has its own project of the checker: for example, the server and the web page
    // have different `tsconfig` files, or the page is in no `tsconfig`.
    const entries = entryFiles.map((entryFile, index): OpenedEntry => {
      const entryPath = entryPaths[index] ?? '';
      const project = snapshot.getDefaultProjectForFile(entryPath);
      const source = project?.program.getSourceFile(entryPath);
      if (!project || !source) throw new Error(`TypeScript cannot open the entry file: ${entryFile}`);
      return { entryFile, project, source };
    });
    const findOpenedFile = (file: string): OpenedFile[] => {
      const project = snapshot.getDefaultProjectForFile(join(repoPath, file));
      const source = project?.program.getSourceFile(join(repoPath, file));
      return project && source ? [{ project, source }] : [];
    };
    return new TypeScriptCallGraph(api, repoPath, entries, {
      openCodeFiles: () => codeFiles.flatMap(findOpenedFile),
      openTestFiles: () => testFiles.flatMap(findOpenedFile),
    });
  } catch (error) {
    api.close();
    throw error;
  }
}

/** A file, its source in the checker and the project of the checker that reads it. */
interface OpenedFile {
  project: Project;
  source: SourceFile;
}

/** The files of the repo, without a file that the checker cannot open. */
interface RepoFiles {
  /** All of the code files of the product. */
  openCodeFiles: () => OpenedFile[];
  /** All of the code files of the tests, with the helpers of the tests. */
  openTestFiles: () => OpenedFile[];
}

interface OpenedEntry extends OpenedFile {
  entryFile: string;
}

/**
 * The node to walk for a function, and the project of the checker that found it: the checker can
 * read a node only in its own project. `body` is `undefined` when the function has no body (an
 * interface member).
 */
interface FunctionBody {
  body: Node | undefined;
  project: Project;
}

class TypeScriptCallGraph implements CallGraph {
  readonly roots: CodeFunction[];
  /**
   * The body of each function id. The first project that finds a function keeps it: the code of two
   * entry files (for example, the shared contract of the server and the page) has one id.
   */
  private readonly bodyByFunctionId = new Map<string, FunctionBody>();
  private readonly api: API;
  private readonly repoPath: string;
  /** An entry file is on the map, also when it is a file of the tests. */
  private readonly entryFiles: ReadonlySet<string>;
  private readonly repoFiles: RepoFiles;

  constructor(api: API, repoPath: string, entries: readonly OpenedEntry[], repoFiles: RepoFiles) {
    this.api = api;
    this.repoPath = repoPath;
    this.entryFiles = new Set(entries.map(({ entryFile }) => entryFile));
    this.repoFiles = repoFiles;
    this.roots = entries.map(({ entryFile, project, source }) => {
      const root: CodeFunction = { id: `${entryFile}#file`, name: entryFile, kind: 'file', file: entryFile, line: 1 };
      this.rememberBody(root.id, source, project);
      return root;
    });
  }

  async findCallees(caller: CodeFunction): Promise<CodeFunction[]> {
    const found = this.bodyByFunctionId.get(caller.id);
    if (!found?.body) return [];
    const { body, project } = found;
    const references = collectReferences(body, isTestFile(caller.file));
    if (references.length === 0) return [];
    const symbols = project.checker.getSymbolAtLocation(references.map((reference) => reference.node));
    const callees: CodeFunction[] = [];
    references.forEach((reference, index) => {
      const symbol = symbols[index];
      const callee = symbol && this.findReferencedFunction(project, symbol, reference.kind);
      if (callee && this.isVisibleFrom(caller, callee)) callees.push(callee);
    });
    return callees;
  }

  async findNamedFunctions(caller: CodeFunction): Promise<CodeFunction[]> {
    const found = this.bodyByFunctionId.get(caller.id);
    if (!found?.body) return [];
    const { body, project } = found;
    const references = collectNamedFunctions(body);
    const names = references.flatMap((reference) => ('name' in reference ? [reference.name] : []));
    const symbols = names.length === 0 ? [] : project.checker.getSymbolAtLocation(names);
    const symbolByName = new Map(names.map((name, index) => [name, symbols[index]]));
    const namedFunctions = references.flatMap((reference) => {
      if ('declaration' in reference) return this.toCodeFunction(project, reference.declaration) ?? [];
      const { name } = reference;
      // `{ save }`: the symbol of the name is the property. The function is the value of the property.
      const symbol =
        name.parent.kind === SyntaxKind.ShorthandPropertyAssignment
          ? project.checker.getShorthandAssignmentValueSymbol(name.parent)
          : symbolByName.get(name);
      return symbol ? this.findFunctionsOfName(project, symbol) : [];
    });
    return namedFunctions.filter((namedFunction) => this.isVisibleFrom(caller, namedFunction));
  }

  async listFunctions(): Promise<CodeFunction[]> {
    return this.repoFiles
      .openCodeFiles()
      .flatMap(({ source, project }) =>
        findFunctionDeclarations(source).flatMap((declaration) => this.toCodeFunction(project, declaration) ?? []),
      );
  }

  async listTests(): Promise<TestCode[]> {
    const tests: TestCode[] = [];
    for (const { source, project } of this.repoFiles.openTestFiles()) {
      const code = this.toFileCode(source, project);
      if (!code || !(isTestFileName(code.file) || hasTests(collectTestTraits([source])))) continue;
      const traits = collectTestTraits(await this.findLoadedTestSources(code));
      tests.push({ code, type: findTestType(code.file, traits) });
    }
    return tests;
  }

  close(): void {
    this.api.close();
  }

  /** The code of a test file and of the test code that it loads, also through other test code. */
  private async findLoadedTestSources(code: CodeFunction): Promise<Node[]> {
    const loaded = new Map([[code.id, code]]);
    // The map grows during the loop.
    for (const file of loaded.values()) {
      for (const callee of await this.findCallees(file))
        if (callee.kind === 'file' && isTestFile(callee.file)) loaded.set(callee.id, callee);
    }
    return [...loaded.keys()].flatMap((id) => this.bodyByFunctionId.get(id)?.body ?? []);
  }

  /** The code of the product does not see the tests (S41), only an entry file. The code of a test sees all of the code. */
  private isVisibleFrom(caller: CodeFunction, callee: CodeFunction): boolean {
    return isTestFile(caller.file) || !isTestFile(callee.file) || this.entryFiles.has(callee.file);
  }

  private rememberBody(id: string, body: Node | undefined, project: Project): void {
    if (!this.bodyByFunctionId.has(id)) this.bodyByFunctionId.set(id, { body, project });
  }

  /**
   * The function of a name, or the functions of a class: an object of the class can run each of
   * them, for example through an interface.
   */
  private findFunctionsOfName(project: Project, foundSymbol: TsSymbol): CodeFunction[] {
    const symbol = this.followAlias(project, foundSymbol);
    const declarations = this.findRepoDeclarations(project, symbol);
    const classes = symbol.flags & SymbolFlags.Class ? declarations : declarations.flatMap(findHeldClass);
    if (classes.length === 0) {
      const namedFunction = this.findReferencedFunction(project, symbol, 'name');
      return namedFunction ? [namedFunction] : [];
    }
    return classes
      .flatMap(findClassFunctions)
      .flatMap((declaration) => this.toCodeFunction(project, declaration) ?? []);
  }

  private followAlias(project: Project, symbol: TsSymbol): TsSymbol {
    return symbol.flags & SymbolFlags.Alias ? project.checker.getAliasedSymbol(symbol) : symbol;
  }

  private findReferencedFunction(
    project: Project,
    foundSymbol: TsSymbol,
    kind: SymbolReference['kind'],
  ): CodeFunction | undefined {
    let symbol = this.followAlias(project, foundSymbol);
    if (kind === 'module') return this.toFileFunction(project, symbol);
    // A variable or a property that holds a function or a class from another place, for example
    // `const { listen } = require('./server')` with `module.exports = { listen }`: the type of the
    // value leads to the declaration.
    const holderFlags = SymbolFlags.Variable | SymbolFlags.Property;
    if (
      symbol.flags & holderFlags &&
      !this.findRepoDeclarations(project, symbol).some((node) => findFunctionShape(node))
    ) {
      symbol = project.checker.getTypeOfSymbol(symbol)?.getSymbol() ?? symbol;
    }
    if (kind === 'new') {
      const constructorSymbol = symbol.flags & SymbolFlags.Class ? this.findConstructor(project, symbol) : undefined;
      if (!constructorSymbol) return undefined;
      symbol = constructorSymbol;
    }
    // The read of a property is not a call: an accessor is only a name.
    const declarations = this.findRepoDeclarations(project, symbol).filter(
      (node) => kind === 'name' || !isAccessor(node),
    );
    // An overloaded function has more than one declaration. Take the one with a body.
    const declaration = declarations.find((node) => findFunctionBody(node) !== undefined) ?? declarations[0];
    const needsBody = kind === 'argument' || kind === 'name';
    if (!declaration || (needsBody && !findFunctionBody(declaration))) return undefined;
    return this.toCodeFunction(project, declaration);
  }

  /**
   * The constructor that `new` runs: the own constructor of the class, else the nearest one of its
   * base classes (`class Admin extends User {}`).
   */
  private findConstructor(project: Project, classSymbol: TsSymbol): TsSymbol | undefined {
    let current: TsSymbol | undefined = classSymbol;
    // The limit stops a loop in a broken class hierarchy.
    for (let depth = 0; current && depth < 50; depth++) {
      const constructorSymbol = current.getMembers().get(InternalSymbolName.Constructor);
      if (constructorSymbol) return constructorSymbol;
      current = project.checker.getDeclaredTypeOfSymbol(current).getBaseTypes()?.[0]?.getSymbol();
    }
    return undefined;
  }

  /** The declarations of a symbol in the code of the repo. */
  private findRepoDeclarations(project: Project, symbol: TsSymbol): LooseNode[] {
    // Do not fetch the files of dependencies and of the runtime: they are not in the tree, and they are large.
    return symbol.declarations
      .filter((handle) => isRepoCode(handle.path))
      .map((handle) => handle.resolve(project) as LooseNode | undefined)
      .filter((node): node is LooseNode => node !== undefined);
  }

  /** The top-level code of a file of the repo, as a `file` node. */
  private toFileFunction(project: Project, symbol: TsSymbol): CodeFunction | undefined {
    if (!(symbol.flags & SymbolFlags.ValueModule)) return undefined;
    const handle = symbol.declarations.find((candidate) => isRepoCode(candidate.path));
    const source = handle?.resolve(project);
    if (source?.kind !== SyntaxKind.SourceFile) return undefined;
    return this.toFileCode(source as SourceFile, project);
  }

  /** The top-level code of a source file of the repo, or `undefined` when the file is not code of the repo. */
  private toFileCode(source: SourceFile, project: Project): CodeFunction | undefined {
    const file = this.findRepoPath(source);
    if (!file) return undefined;
    const id = `${file}#file`;
    this.rememberBody(id, source, project);
    return { id, name: file, kind: 'file', file, line: 1 };
  }

  /** The path of a source file from the repo root, or `undefined` when the file is not code of the repo. */
  private findRepoPath(source: SourceFile): string | undefined {
    if (source.isDeclarationFile) return undefined;
    const path = relative(this.repoPath, source.fileName);
    if (path === '' || path.startsWith('..') || isAbsolute(path)) return undefined;
    const file = toRepoPath(path);
    return isRepoCode(file) ? file : undefined;
  }

  /** A `CodeFunction` for a declaration of the repo, or `undefined` when it is not a function of the repo. */
  private toCodeFunction(project: Project, declaration: LooseNode): CodeFunction | undefined {
    const shape = findFunctionShape(declaration);
    if (!shape) return undefined;
    const source = declaration.getSourceFile();
    const file = this.findRepoPath(source);
    if (!file) return undefined;
    const start = (declaration.name ?? declaration).getStart(source);
    const id = `${file}#${start}`;
    const body = findFunctionBody(declaration);
    this.rememberBody(id, body, project);
    const codeFunction: CodeFunction = {
      id,
      name: shape.name,
      kind: shape.kind,
      file,
      line: source.getLineAndCharacterOfPosition(start).line + 1,
      // The last line of the declaration: a change of a line between `line` and `endLine` is a change of the
      // function (S52).
      endLine: source.getLineAndCharacterOfPosition(declaration.getEnd()).line + 1,
    };
    // An interface member, an abstract method or a `declare function`: the caller gives the code.
    if (!body) codeFunction.isAbstract = true;
    return codeFunction;
  }
}

/** A code file that is not in `node_modules`. The path can be from the repo root or absolute. */
function isRepoCode(path: string): boolean {
  return isCodeFile(path) && !path.split('/').includes('node_modules');
}

/** The name and the kind of a function declaration, or `undefined` when the node is not a function. */
function findFunctionShape(node: LooseNode): Pick<CodeFunction, 'name' | 'kind'> | undefined {
  // A function without a name (`export default function () {}`) gets the name of its file.
  const ownName = node.name ? node.name.getText() : getFileBaseName(node);
  switch (node.kind) {
    case SyntaxKind.FunctionDeclaration:
      return { name: ownName, kind: 'function' };
    case SyntaxKind.VariableDeclaration:
      return findHeldFunction(node) ? { name: ownName, kind: 'function' } : undefined;
    case SyntaxKind.Constructor:
      return { name: `${getOwnerPrefix(node)}constructor`, kind: 'method' };
    case SyntaxKind.MethodDeclaration:
    case SyntaxKind.GetAccessor:
    case SyntaxKind.SetAccessor:
    case SyntaxKind.MethodSignature:
      return { name: `${getOwnerPrefix(node)}${ownName}`, kind: 'method' };
    case SyntaxKind.PropertyDeclaration:
    case SyntaxKind.PropertyAssignment:
      return findHeldFunction(node) ? { name: `${getOwnerPrefix(node)}${ownName}`, kind: 'method' } : undefined;
    case SyntaxKind.PropertySignature:
      // An interface member with a function type, for example `loadMap: () => Map`. It has no body.
      return { name: `${getOwnerPrefix(node)}${ownName}`, kind: 'method' };
    case SyntaxKind.BinaryExpression:
      // `module.exports = function () {}` gets the name of its file; `exports.login = () => {}` gets `login`.
      return findHeldFunction(node) ? { name: getAssignedName(node), kind: 'function' } : undefined;
    case SyntaxKind.ExportAssignment:
      // `export default () => {}`.
      return findHeldFunction(node) ? { name: getFileBaseName(node), kind: 'function' } : undefined;
    default:
      return undefined;
  }
}

/** The name of the file of a node, without the extension: `auth` for `middleware/auth.js`. */
function getFileBaseName(node: Node): string {
  const path = node.getSourceFile().fileName;
  return basename(path, extname(path));
}

/** The name for `left = function`: the file name for `module.exports`, else the last property name. */
function getAssignedName(assignment: LooseNode): string {
  const left = assignment.left as LooseNode | undefined;
  if (!left || left.getText().replace(/\s/g, '') === 'module.exports') return getFileBaseName(assignment);
  return left.name ? left.name.getText() : left.getText();
}

/**
 * `Store.` for a member of `class Store`, `interface Store` or `const Store = class {}`; `''` when the
 * owner has no name.
 */
function getOwnerPrefix(member: LooseNode): string {
  const owner = member.parent as LooseNode | undefined;
  if (owner?.name) return `${owner.name.getText()}.`;
  if (owner?.kind !== SyntaxKind.ClassExpression) return '';
  const holder = findOutermostValue(owner).parent as LooseNode | undefined;
  if (holder && isAssignment(holder)) return `${getAssignedName(holder)}.`;
  return holder && findHeldClass(holder).length > 0 && holder.name ? `${holder.name.getText()}.` : '';
}

function findFunctionBody(node: LooseNode): Node | undefined {
  switch (node.kind) {
    case SyntaxKind.FunctionDeclaration:
    case SyntaxKind.MethodDeclaration:
    case SyntaxKind.GetAccessor:
    case SyntaxKind.SetAccessor:
    case SyntaxKind.Constructor:
      return node.body ? node : undefined;
    default:
      return findHeldFunction(node);
  }
}

/** The functions with code of a class: its constructor, its methods, its accessors and its function fields. */
function findClassFunctions(classNode: LooseNode): LooseNode[] {
  return (classNode.members ?? []).filter((member) => findFunctionBody(member) !== undefined);
}

/** The function expression that a variable, a property, an assignment or an export holds. */
function findHeldFunction(holder: LooseNode): LooseNode | undefined {
  const value = findHeldValue(holder);
  return isFunctionExpression(value) ? value : undefined;
}

/** The class expression that a variable, a property, an assignment or an export holds; an empty list without one. */
function findHeldClass(holder: LooseNode): LooseNode[] {
  const value = findHeldValue(holder);
  return value?.kind === SyntaxKind.ClassExpression ? [value] : [];
}

/** The value of a variable, a property, an assignment or an export, without the parentheses and the types around it. */
function findHeldValue(holder: LooseNode): LooseNode | undefined {
  let value: Node | undefined;
  switch (holder.kind) {
    case SyntaxKind.VariableDeclaration:
    case SyntaxKind.PropertyDeclaration:
    case SyntaxKind.PropertyAssignment:
      value = holder.initializer;
      break;
    case SyntaxKind.BinaryExpression:
      value = holder.right;
      break;
    case SyntaxKind.ExportAssignment:
      value = holder.expression;
      break;
  }
  while (value && VALUE_WRAPPER_KINDS.has(value.kind)) value = (value as LooseNode).expression;
  return value as LooseNode | undefined;
}

/** The value with the parentheses and the types around it: the reverse of `findHeldValue`. */
function findOutermostValue(value: Node): Node {
  let outermost = value;
  while (outermost.parent && VALUE_WRAPPER_KINDS.has(outermost.parent.kind)) outermost = outermost.parent;
  return outermost;
}

function isAccessor(node: Node): boolean {
  return node.kind === SyntaxKind.GetAccessor || node.kind === SyntaxKind.SetAccessor;
}

function isFunctionExpression(node: Node | undefined): boolean {
  return node !== undefined && FUNCTION_EXPRESSION_KINDS.has(node.kind);
}

/**
 * The calls in a body, and the names that a call gets as arguments, in source order.
 * Inline callbacks are part of the body. Named functions and classes inside the body are not.
 * In the code of a test, an assertion that only names a function does not run it: `expect(save).toBeDefined()`.
 */
function collectReferences(body: Node, isTestCode: boolean): SymbolReference[] {
  const references: SymbolReference[] = [];
  const visit = (node: Node): void => {
    const loose = node as LooseNode;
    const moduleName = findLoadedModuleName(loose);
    if (moduleName !== undefined) {
      if (moduleName) references.push({ node: moduleName, kind: 'module' });
      return;
    }
    if (SEPARATE_SCOPE_KINDS.has(node.kind)) return;
    if (isFunctionExpression(node) && isNamedFunctionValue(node)) return;
    if (node.kind === SyntaxKind.ClassDeclaration || node.kind === SyntaxKind.ClassExpression) {
      // A class runs only this code where it is declared: `extends …`, static fields and static blocks.
      // Its methods and its constructor are separate functions.
      for (const clause of loose.heritageClauses ?? []) visit(clause);
      for (const member of loose.members ?? []) {
        if (member.kind === SyntaxKind.ClassStaticBlockDeclaration) member.forEachChild(visit);
        if (member.kind === SyntaxKind.PropertyDeclaration && isStatic(member) && member.initializer) {
          visit(member.initializer);
        }
      }
      return;
    }
    if (node.kind === SyntaxKind.CallExpression || node.kind === SyntaxKind.NewExpression) {
      const callee = findReferencedName(loose.expression);
      if (callee) references.push({ node: callee, kind: node.kind === SyntaxKind.NewExpression ? 'new' : 'call' });
      const isOnlyNamed = isTestCode && isAssertionOfNames(loose);
      for (const argument of isOnlyNamed ? [] : (loose.arguments ?? [])) {
        const argumentName = findReferencedName(argument);
        if (argumentName) references.push({ node: argumentName, kind: 'argument' });
      }
    }
    if (node.kind === SyntaxKind.JsxSelfClosingElement || node.kind === SyntaxKind.JsxOpeningElement) {
      const component = findComponentName(loose.tagName);
      if (component) references.push({ node: component, kind: 'call' });
      for (const attribute of loose.attributes?.properties ?? []) {
        // `onSave={saveTask}`: the initializer is a JSX expression that holds the name.
        const value = attribute.kind === SyntaxKind.JsxAttribute ? (attribute.initializer as LooseNode) : undefined;
        const argumentName = findReferencedName(value?.expression);
        if (argumentName) references.push({ node: argumentName, kind: 'argument' });
      }
    }
    node.forEachChild(visit);
  };
  body.forEachChild(visit);
  return references;
}

/** The modules and the calls of the code of a test, also in its functions. */
function collectTestTraits(sources: readonly Node[]): TestTraits {
  const moduleNames = new Set<string>();
  const callerNames = new Set<string>();
  const methodNames = new Set<string>();
  const visit = (node: Node): void => {
    const loose = node as LooseNode;
    const moduleName = findLoadedModuleName(loose);
    if (moduleName) moduleNames.add(moduleName.getText().slice(1, -1));
    if (node.kind === SyntaxKind.CallExpression) {
      const callee = loose.expression;
      if (callee?.kind === SyntaxKind.PropertyAccessExpression) {
        methodNames.add((callee as LooseNode).name?.getText() ?? '');
      }
      const caller = findCallerName(loose);
      if (caller) callerNames.add(caller);
    }
    node.forEachChild(visit);
  };
  for (const source of sources) source.forEachChild(visit);
  return { moduleNames, callerNames, methodNames };
}

/** The name at the start of a call: `it` for `it.skip('…')` and for `it.each(…)('…')`. */
function findCallerName(call: LooseNode): string | undefined {
  let caller: Node | undefined = call;
  while (caller && (caller.kind === SyntaxKind.CallExpression || caller.kind === SyntaxKind.PropertyAccessExpression))
    caller = (caller as LooseNode).expression;
  return caller?.kind === SyntaxKind.Identifier ? caller.getText() : undefined;
}

/** The matchers of `expect` that run the function in `expect(…)`: of Vitest, Jest and Chai. */
const RUNNING_MATCHER_PATTERN = /^(toThrow\w*|throws?|Throw|rejects)$/;

/** The methods of `expect` and of its matchers that run the function that they get. */
const RUNNING_METHOD_NAMES = new Set(['poll', 'toSatisfy', 'satisfy']);

/** True when the call is a part of `expect(…)…` that does not run the functions of its arguments (qa of S44). */
function isAssertionOfNames(call: LooseNode): boolean {
  if (findCallerName(call) !== 'expect') return false;
  const callee = call.expression as LooseNode | undefined;
  const methodName = callee?.kind === SyntaxKind.PropertyAccessExpression ? callee.name?.getText() : undefined;
  if (methodName !== undefined && RUNNING_METHOD_NAMES.has(methodName)) return false;
  // Only the value of `expect(save)` and `expect.soft(save)` can run: an argument of a matcher is a value.
  if (methodName !== undefined && methodName !== 'soft') return true;
  return !findNamesAfter(call).some((name) => RUNNING_MATCHER_PATTERN.test(name));
}

/** The names after a call: `not` and `toThrow` for `expect(save).not.toThrow()`. */
function findNamesAfter(call: Node): string[] {
  const names: string[] = [];
  let node: Node = call;
  for (let parent = node.parent as LooseNode | undefined; parent?.expression === node; parent = node.parent) {
    if (parent.kind === SyntaxKind.PropertyAccessExpression) names.push(parent.name?.getText() ?? '');
    else if (parent.kind !== SyntaxKind.CallExpression) break;
    node = parent;
  }
  return names;
}

/** A name that can name a function, or a function that the body makes: a part of an object, or a new value. */
type NamedFunctionReference = { name: Node } | { declaration: LooseNode };

/**
 * The functions that a body names without a call, in source order: each identifier that is not the
 * name of a declaration, each function that the body puts into an object or into a variable, and the
 * functions of a class that the body makes and that no name leads to. The walk does not go into the
 * functions with a name of their own: they tell their names themselves. A type is not code that runs,
 * and an import or an export does not use the function.
 */
function collectNamedFunctions(body: Node): NamedFunctionReference[] {
  const references: NamedFunctionReference[] = [];
  const visit = (node: Node): void => {
    const loose = node as LooseNode;
    // `save<Task>` is code, and a type node for the checker: its type arguments are not code.
    if (isTypeNode(node) && node.kind !== SyntaxKind.ExpressionWithTypeArguments) return;
    if (node.kind === SyntaxKind.ExportDeclaration || findLoadedModuleName(loose) !== undefined) return;
    if (node.kind === SyntaxKind.ExportAssignment && loose.expression?.kind === SyntaxKind.Identifier) return;
    if (node.kind === SyntaxKind.ShorthandPropertyAssignment && loose.name) {
      references.push({ name: loose.name });
      return;
    }
    if (SEPARATE_SCOPE_KINDS.has(node.kind)) {
      if (node.parent?.kind === SyntaxKind.ObjectLiteralExpression) references.push({ declaration: loose });
      return;
    }
    if (node.kind === SyntaxKind.PropertyAssignment && findHeldFunction(loose)) {
      references.push({ declaration: loose });
      return;
    }
    if (isFunctionAssignment(loose)) {
      if (!isExport(loose.left)) references.push({ declaration: loose });
      return;
    }
    if (isFunctionExpression(node) && isNamedFunctionValue(node)) return;
    if (node.kind === SyntaxKind.ClassDeclaration || node.kind === SyntaxKind.ClassExpression) {
      if (node.kind === SyntaxKind.ClassExpression && !isNamedClassValue(node))
        references.push(...findClassFunctions(loose).map((declaration) => ({ declaration })));
      visitClass(loose);
      return;
    }
    if (node.kind === SyntaxKind.Identifier || node.kind === SyntaxKind.PrivateIdentifier) {
      if (!isDeclarationName(loose)) references.push({ name: node });
      return;
    }
    if (node.kind === SyntaxKind.ElementAccessExpression) {
      const key = findReferencedName(node);
      if (key) references.push({ name: key });
    }
    node.forEachChild(visit);
  };
  // The code of a class outside its functions: the decorators, the base class, the fields and the
  // static blocks.
  const visitClass = (node: LooseNode): void => {
    node.modifiers?.forEach(visit);
    for (const clause of (node.heritageClauses ?? []) as readonly LooseNode[])
      if (clause.token === SyntaxKind.ExtendsKeyword) clause.forEachChild(visit);
    for (const member of node.members ?? []) {
      member.modifiers?.forEach(visit);
      for (const parameter of member.parameters ?? []) parameter.modifiers?.forEach(visit);
      if (member.kind === SyntaxKind.ClassStaticBlockDeclaration) member.forEachChild(visit);
      if (member.kind === SyntaxKind.PropertyDeclaration && member.initializer) visit(member.initializer);
    }
  };
  body.forEachChild(visit);
  return references;
}

/** The declarations of the functions with a name and with code in a file, in source order, also inside other functions. */
function findFunctionDeclarations(source: SourceFile): LooseNode[] {
  const declarations: LooseNode[] = [];
  const visit = (node: Node): void => {
    const loose = node as LooseNode;
    const isDeclaration = node.kind !== SyntaxKind.BinaryExpression || isFunctionAssignment(loose);
    if (isDeclaration && findFunctionShape(loose) && findFunctionBody(loose)) declarations.push(loose);
    node.forEachChild(visit);
  };
  source.forEachChild(visit);
  return declarations;
}

/** True for `save = () => {}`, `task.save = () => {}` and `task['save'] = () => {}`. */
function isFunctionAssignment(node: LooseNode): boolean {
  return isAssignment(node) && findHeldFunction(node) !== undefined;
}

function isAssignment(node: LooseNode): boolean {
  return node.kind === SyntaxKind.BinaryExpression && node.operatorToken?.kind === SyntaxKind.EqualsToken;
}

/** True for `exports.save`, `module.exports` and `module.exports.save`: an export does not use the function. */
function isExport(node: Node | undefined): boolean {
  return /^(?:module\s*\.\s*)?exports\b/.test(node?.getText() ?? '');
}

/** True for the name of a declaration or of a property (`const save = …`, `{ save: … }`), not for `task.save`. */
function isDeclarationName(node: LooseNode): boolean {
  const parent = node.parent as LooseNode | undefined;
  return parent?.kind !== SyntaxKind.PropertyAccessExpression && parent?.name === node;
}

/**
 * For a node that loads a module: the module name (the string), or `null` when the load is not
 * at run time (`import type`, or only types in the braces). For other nodes: `undefined`.
 * The loads: `import … from 'x'`, `export … from 'x'`, `require('x')`, `import('x')`.
 */
function findLoadedModuleName(node: LooseNode): Node | null | undefined {
  switch (node.kind) {
    case SyntaxKind.ImportDeclaration: {
      const clause = node.importClause;
      const isTypesOnly =
        clause !== undefined &&
        (clause.phaseModifier === SyntaxKind.TypeKeyword || (!clause.name && hasOnlyTypes(clause.namedBindings)));
      return isTypesOnly ? null : (node.moduleSpecifier ?? null);
    }
    case SyntaxKind.ExportDeclaration:
      if (!node.moduleSpecifier) return undefined;
      return node.isTypeOnly || hasOnlyTypes(node.exportClause) ? null : node.moduleSpecifier;
    case SyntaxKind.CallExpression: {
      const callee = node.expression;
      const isLoad =
        callee?.kind === SyntaxKind.ImportKeyword ||
        (callee?.kind === SyntaxKind.Identifier && callee.getText() === 'require');
      const name = node.arguments?.[0];
      return isLoad && name && STRING_LITERAL_KINDS.has(name.kind) ? name : undefined;
    }
    default:
      return undefined;
  }
}

/** True for `{ type A, type B }`. False for `{}`, `{ A }`, `* as ns` and when there are no braces. */
function hasOnlyTypes(bindings: LooseNode | undefined): boolean {
  const elements = bindings?.elements;
  return elements !== undefined && elements.length > 0 && elements.every((element) => element.isTypeOnly === true);
}

/** `foo` for `foo`, `a.b.foo` and `a['foo']`; `undefined` for other expressions. */
function findReferencedName(node: Node | undefined): Node | undefined {
  if (!node) return undefined;
  if (node.kind === SyntaxKind.Identifier) return node;
  if (node.kind === SyntaxKind.PropertyAccessExpression) return (node as LooseNode).name;
  if (node.kind === SyntaxKind.ElementAccessExpression) {
    const key = (node as LooseNode).argumentExpression;
    return key && STRING_LITERAL_KINDS.has(key.kind) ? key : undefined;
  }
  return undefined;
}

/**
 * The name of the component in a JSX tag: `App` for `<App />`, `View` for `<map.View />`.
 * `undefined` for an HTML tag: a name that starts with a small letter or has a `-` (`<div>`,
 * `<my-element>`), as in the rule of TypeScript.
 */
function findComponentName(tagName: Node | undefined): Node | undefined {
  if (tagName?.kind === SyntaxKind.Identifier && /^[a-z]|-/.test(tagName.getText())) return undefined;
  return findReferencedName(tagName);
}

function isStatic(member: LooseNode): boolean {
  return member.modifiers?.some((modifier) => modifier.kind === SyntaxKind.StaticKeyword) ?? false;
}

/**
 * An arrow function or a function expression with its own name: `const f = () => {}`, a class
 * field `f = () => {}`, an export (`module.exports = function () {}`, `exports.f = () => {}`,
 * `export default () => {}`). Its code runs when something calls it, not at this point.
 * A function in an object literal (`{ f: () => {} }`) is an inline callback: it is part of the
 * body, because a call through an interface cannot find it. Without a call, the
 * object names it (`collectNamedFunctions`), and it has a node of its own too.
 */
function isNamedFunctionValue(node: Node): boolean {
  const value = findOutermostValue(node);
  const parent = value.parent as LooseNode | undefined;
  switch (parent?.kind) {
    case SyntaxKind.VariableDeclaration:
    case SyntaxKind.PropertyDeclaration:
    case SyntaxKind.ExportAssignment:
      return true;
    case SyntaxKind.BinaryExpression:
      return (
        parent.right === value &&
        parent.operatorToken?.kind === SyntaxKind.EqualsToken &&
        parent.left?.kind === SyntaxKind.PropertyAccessExpression
      );
    default:
      return false;
  }
}

/**
 * True for a class expression that a name leads to: `const Worker = class {}`, a field of a class, an
 * export. `findFunctionsOfName` finds its functions from the name.
 */
function isNamedClassValue(node: Node): boolean {
  const holder = findOutermostValue(node).parent as LooseNode | undefined;
  switch (holder?.kind) {
    case SyntaxKind.VariableDeclaration:
    case SyntaxKind.PropertyDeclaration:
    case SyntaxKind.ExportAssignment:
      return true;
    case SyntaxKind.BinaryExpression:
      return isAssignment(holder) && isExport(holder.left);
    default:
      return false;
  }
}
