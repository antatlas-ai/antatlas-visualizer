import { isAbsolute, join, relative } from 'node:path';
import { InternalSymbolName, type Node, type SourceFile, SyntaxKind } from 'typescript/unstable/ast';
import { API, type Project, SymbolFlags, type Symbol as TsSymbol } from 'typescript/unstable/sync';
import type { CallGraph, CodeFunction } from '../language.ts';
import { toRepoPath } from '../repo-path.ts';

// The call graph of a TypeScript repo, from the checker of TypeScript 7 (`typescript/unstable/sync`).
// The checker finds the true declaration behind each call, also across files and through imports.
// The API is unstable: keep the `typescript` version pinned in `package.json`.

// `node.name` and other fields differ for each kind of node. This file reads them through this
// loose type and checks `kind` first.
type AnyNode = Node & {
  name?: Node;
  body?: Node;
  initializer?: Node;
  expression?: Node;
  arguments?: readonly Node[];
};

interface Reference {
  /** The node to ask the checker about: the name of the callee or of the argument. */
  node: Node;
  /** `new X()`: the callee is the constructor of the class. */
  isNew: boolean;
  /** The name is an argument of a call, not the callee. Then only a function with a body counts. */
  passed: boolean;
}

const FUNCTION_VALUES = new Set([SyntaxKind.ArrowFunction, SyntaxKind.FunctionExpression]);

// The walk of a body does not go into these nodes: each one is a separate function, or has no code
// that runs at this point.
const SEPARATE_SCOPES = new Set([
  SyntaxKind.FunctionDeclaration,
  SyntaxKind.MethodDeclaration,
  SyntaxKind.Constructor,
  SyntaxKind.GetAccessor,
  SyntaxKind.SetAccessor,
  SyntaxKind.ClassDeclaration,
  SyntaxKind.InterfaceDeclaration,
  SyntaxKind.TypeAliasDeclaration,
  SyntaxKind.ImportDeclaration,
]);

export async function openTypeScriptGraph(repoPath: string, entry: string): Promise<CallGraph> {
  const api = new API({ cwd: repoPath });
  try {
    const entryFile = join(repoPath, entry);
    const snapshot = api.updateSnapshot({ openFiles: [entryFile] });
    const project = snapshot.getDefaultProjectForFile(entryFile);
    const source = project?.program.getSourceFile(entryFile);
    if (!project || !source) throw new Error(`TypeScript cannot open the entry file: ${entry}`);
    return new TypeScriptCallGraph(api, project, repoPath, source, entry);
  } catch (error) {
    api.close();
    throw error;
  }
}

class TypeScriptCallGraph implements CallGraph {
  readonly root: CodeFunction;
  /** The node to walk for each function id. `undefined`: the function has no body (an interface member). */
  private readonly bodies = new Map<string, Node | undefined>();
  private readonly api: API;
  private readonly project: Project;
  private readonly repoPath: string;

  constructor(api: API, project: Project, repoPath: string, source: SourceFile, entry: string) {
    this.api = api;
    this.project = project;
    this.repoPath = repoPath;
    this.root = { id: `${entry}#file`, name: entry, kind: 'file', file: entry, line: 1 };
    this.bodies.set(this.root.id, source);
  }

  async callsOf(fn: CodeFunction): Promise<CodeFunction[]> {
    const body = this.bodies.get(fn.id);
    if (!body) return [];
    const references = collectReferences(body);
    if (references.length === 0) return [];
    const symbols = this.project.checker.getSymbolAtLocation(references.map((reference) => reference.node));
    const callees: CodeFunction[] = [];
    references.forEach((reference, index) => {
      const symbol = symbols[index];
      const callee = symbol && this.functionOf(symbol, reference);
      if (callee) callees.push(callee);
    });
    return callees;
  }

  close(): void {
    this.api.close();
  }

  private functionOf(found: TsSymbol, reference: Reference): CodeFunction | undefined {
    let symbol = found;
    if (symbol.flags & SymbolFlags.Alias) symbol = this.project.checker.getAliasedSymbol(symbol);
    if (reference.isNew) {
      if (!(symbol.flags & SymbolFlags.Class)) return undefined;
      const ctor = symbol.getMembers().get(InternalSymbolName.Constructor);
      if (!ctor) return undefined;
      symbol = ctor;
    }
    // Do not fetch the files of dependencies and of the runtime: they are not in the tree, and they are large.
    const declarations = symbol.declarations
      .filter((handle) => !handle.path.endsWith('.d.ts') && !handle.path.includes('/node_modules/'))
      .map((handle) => handle.resolve(this.project) as AnyNode | undefined)
      .filter((node): node is AnyNode => node !== undefined);
    // An overloaded function has more than one declaration. Take the one with a body.
    const declaration = declarations.find((node) => bodyOf(node) !== undefined) ?? declarations[0];
    if (!declaration || (reference.passed && !bodyOf(declaration))) return undefined;
    return this.describe(declaration);
  }

  /** A `CodeFunction` for a declaration of the repo, or `undefined` when it is not a function of the repo. */
  private describe(declaration: AnyNode): CodeFunction | undefined {
    const shape = shapeOf(declaration);
    if (!shape) return undefined;
    const source = declaration.getSourceFile();
    if (source.isDeclarationFile) return undefined;
    const path = relative(this.repoPath, source.fileName);
    if (path === '' || path.startsWith('..') || isAbsolute(path)) return undefined;
    const file = toRepoPath(path);
    if (file.split('/').includes('node_modules')) return undefined;
    const start = (declaration.name ?? declaration).getStart(source);
    const id = `${file}#${start}`;
    if (!this.bodies.has(id)) this.bodies.set(id, bodyOf(declaration));
    return {
      id,
      name: shape.name,
      kind: shape.kind,
      file,
      line: source.getLineAndCharacterOfPosition(start).line + 1,
    };
  }
}

/** The name and the kind of a function declaration, or `undefined` when the node is not a function. */
function shapeOf(node: AnyNode): Pick<CodeFunction, 'name' | 'kind'> | undefined {
  const own = node.name ? node.name.getText() : 'default';
  switch (node.kind) {
    case SyntaxKind.FunctionDeclaration:
      return { name: own, kind: 'function' };
    case SyntaxKind.VariableDeclaration:
      return isFunctionValue(node.initializer) ? { name: own, kind: 'function' } : undefined;
    case SyntaxKind.Constructor:
      return { name: `${ownerName(node)}constructor`, kind: 'method' };
    case SyntaxKind.MethodDeclaration:
    case SyntaxKind.MethodSignature:
      return { name: `${ownerName(node)}${own}`, kind: 'method' };
    case SyntaxKind.PropertyDeclaration:
    case SyntaxKind.PropertyAssignment:
      return isFunctionValue(node.initializer) ? { name: `${ownerName(node)}${own}`, kind: 'method' } : undefined;
    case SyntaxKind.PropertySignature:
      // An interface member with a function type, for example `loadMap: () => Map`. It has no body.
      return { name: `${ownerName(node)}${own}`, kind: 'method' };
    default:
      return undefined;
  }
}

/** `Store.` for a member of `class Store` or `interface Store`; `''` when the owner has no name. */
function ownerName(member: AnyNode): string {
  const owner = member.parent as AnyNode | undefined;
  return owner?.name ? `${owner.name.getText()}.` : '';
}

function bodyOf(node: AnyNode): Node | undefined {
  switch (node.kind) {
    case SyntaxKind.FunctionDeclaration:
    case SyntaxKind.MethodDeclaration:
    case SyntaxKind.Constructor:
      return node.body ? node : undefined;
    case SyntaxKind.VariableDeclaration:
    case SyntaxKind.PropertyDeclaration:
    case SyntaxKind.PropertyAssignment:
      return isFunctionValue(node.initializer) ? node.initializer : undefined;
    default:
      return undefined;
  }
}

function isFunctionValue(node: Node | undefined): boolean {
  return node !== undefined && FUNCTION_VALUES.has(node.kind);
}

/**
 * The calls in a body, and the names that a call gets as arguments, in source order.
 * Inline callbacks are part of the body. Named functions and classes inside the body are not.
 */
function collectReferences(body: Node): Reference[] {
  const references: Reference[] = [];
  const visit = (node: Node): void => {
    const any = node as AnyNode;
    if (SEPARATE_SCOPES.has(node.kind)) return;
    if (isFunctionValue(node) && isNamedValue(node)) return;
    if (node.kind === SyntaxKind.CallExpression || node.kind === SyntaxKind.NewExpression) {
      const callee = nameOf(any.expression);
      if (callee) references.push({ node: callee, isNew: node.kind === SyntaxKind.NewExpression, passed: false });
      for (const argument of any.arguments ?? []) {
        const passed = nameOf(argument);
        if (passed) references.push({ node: passed, isNew: false, passed: true });
      }
    }
    node.forEachChild(visit);
  };
  body.forEachChild(visit);
  return references;
}

/** `foo` for `foo` and `a.b.foo`; `undefined` for other expressions. */
function nameOf(node: Node | undefined): Node | undefined {
  if (!node) return undefined;
  if (node.kind === SyntaxKind.Identifier) return node;
  if (node.kind === SyntaxKind.PropertyAccessExpression) return (node as AnyNode).name;
  return undefined;
}

/**
 * An arrow function or a function expression with its own name: `const f = () => {}` or a class
 * field `f = () => {}`. A function in an object literal (`{ f: () => {} }`) is an inline callback:
 * it is part of the body, because a call through an interface cannot find it.
 */
function isNamedValue(node: Node): boolean {
  const kind = node.parent?.kind;
  return kind === SyntaxKind.VariableDeclaration || kind === SyntaxKind.PropertyDeclaration;
}
