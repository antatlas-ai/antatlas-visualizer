import { describe, expect, it } from 'vitest';
import type { CallGraph, CodeFunction } from '../src/build-code-map/read-call-graph/language.ts';
import { type CallTree, walkCallTree } from '../src/build-code-map/walk-call-tree.ts';
import type { TreeNode } from '../src/code-map-contract/code-map-schema.ts';
import { renderTree } from './support/render-tree.ts';

// A name that ends with `.ts` is a file (the load of a module); other names are functions.
const codeFunction = (name: string): CodeFunction => ({
  id: name,
  name,
  kind: name.endsWith('.ts') ? 'file' : 'function',
  file: name.endsWith('.ts') ? name : 'a.ts',
  line: 1,
});

/**
 * A graph from a table: `{ main: ['a', 'b'] }` — `main` calls `a`, then `b`. The table `names` tells
 * the functions that the code names without a call, and `functions` all of the functions of the repo.
 */
function fakeGraph(
  calls: Record<string, string[]>,
  names: Record<string, string[]> = {},
  functions: string[] = [],
): CallGraph & { asked: string[] } {
  const asked: string[] = [];
  return {
    roots: [{ id: 'root', name: 'a.ts', kind: 'file', file: 'a.ts', line: 1 }],
    asked,
    findCallees: async (caller) => {
      asked.push(caller.id);
      return (calls[caller.id] ?? []).map(codeFunction);
    },
    findNamedFunctions: async (caller) => (names[caller.id] ?? []).map(codeFunction),
    listFunctions: async () => functions.map(codeFunction),
    listTests: async () => [],
    close: () => {},
  };
}

/** A graph with more than one entry file: each name of `entryFiles` is a file and a root. */
function fakeGraphWithEntries(
  entryFiles: string[],
  calls: Record<string, string[]>,
  names: Record<string, string[]> = {},
  functions: string[] = [],
): CallGraph {
  return {
    roots: entryFiles.map(codeFunction),
    findCallees: async (caller) => (calls[caller.id] ?? []).map(codeFunction),
    findNamedFunctions: async (caller) => (names[caller.id] ?? []).map(codeFunction),
    listFunctions: async () => functions.map(codeFunction),
    listTests: async () => [],
    close: () => {},
  };
}

/** Each node as `id name`, in the order of the tree. */
function renderNodes(node: TreeNode): string[] {
  return [`${node.id} ${node.name}`, ...node.children.flatMap(renderNodes)];
}

describe('walkCallTree', () => {
  it('goes from the root down to the deepest function, in call order', async () => {
    const { root: tree } = await walkCallTree(fakeGraph({ root: ['main'], main: ['b', 'a'], a: ['deep'] }), 'app');
    expect(renderTree(tree)).toEqual([
      'a.ts file a.ts:1',
      '  main function a.ts:1',
      '    b function a.ts:1',
      '    a function a.ts:1',
      '      deep function a.ts:1',
    ]);
  });

  it('marks a recursion and does not expand it again', async () => {
    const { root: tree } = await walkCallTree(fakeGraph({ root: ['a'], a: ['b'], b: ['a'] }), 'app');
    expect(renderTree(tree)).toEqual([
      'a.ts file a.ts:1',
      '  a function a.ts:1',
      '    b function a.ts:1',
      '      a function a.ts:1 (recursion → a)',
    ]);
  });

  it('marks a function that another branch expanded, and expands each function one time', async () => {
    const graph = fakeGraph({ root: ['a', 'b'], a: ['shared'], b: ['shared'], shared: ['leaf'] });
    const { root: tree } = await walkCallTree(graph, 'app');
    expect(renderTree(tree)).toEqual([
      'a.ts file a.ts:1',
      '  a function a.ts:1',
      '    shared function a.ts:1',
      '      leaf function a.ts:1',
      '  b function a.ts:1',
      '    shared function a.ts:1 (repeat → shared)',
    ]);
    expect(graph.asked.filter((id) => id === 'shared')).toHaveLength(1);
  });

  it('shows a function one time when its caller calls it more than one time', async () => {
    const { root: tree } = await walkCallTree(fakeGraph({ root: ['a', 'a'] }), 'app');
    expect(renderTree(tree)).toEqual(['a.ts file a.ts:1', '  a function a.ts:1']);
  });

  it('drops a file without branches, also when another branch loads it again', async () => {
    const { root: tree } = await walkCallTree(
      fakeGraph({ root: ['empty.ts', 'full.ts', 'a'], a: ['empty.ts'], 'full.ts': ['b'] }),
      'app',
    );
    expect(renderTree(tree)).toEqual([
      'a.ts file a.ts:1',
      '  full.ts file full.ts:1',
      '    b function a.ts:1',
      '  a function a.ts:1',
    ]);
  });

  it('writes `isAbstract` into the node of a function without code', async () => {
    const graph: CallGraph = {
      roots: [{ id: 'root', name: 'a.ts', kind: 'file', file: 'a.ts', line: 1 }],
      findCallees: async (caller) =>
        caller.id === 'root'
          ? [
              { id: 'write', name: 'Sink.write', kind: 'method', file: 'a.ts', line: 2, isAbstract: true },
              codeFunction('save'),
            ]
          : [],
      findNamedFunctions: async () => [],
      listFunctions: async () => [],
      listTests: async () => [],
      close: () => {},
    };
    const { root: tree } = await walkCallTree(graph, 'app');
    expect(renderTree(tree)).toEqual([
      'a.ts file a.ts:1',
      '  Sink.write method a.ts:2 (abstract)',
      '  save function a.ts:1',
    ]);
    expect(tree.children[1]).not.toHaveProperty('isAbstract');
  });

  it('keeps a function without branches: it is a leaf', async () => {
    const { root: tree } = await walkCallTree(fakeGraph({ root: ['leaf'] }), 'app');
    expect(renderTree(tree)).toEqual(['a.ts file a.ts:1', '  leaf function a.ts:1']);
  });

  it('gives each node a unique id and points each mark to a node of the same function', async () => {
    const { root: tree } = await walkCallTree(fakeGraph({ root: ['a', 'b'], a: ['a'], b: ['a'] }), 'app');
    const nodes = new Map<string, string>();
    const visit = (node: typeof tree): void => {
      expect(nodes.has(node.id)).toBe(false);
      nodes.set(node.id, node.name);
      node.children.forEach(visit);
    };
    visit(tree);
    const marked = [tree, ...tree.children.flatMap((child) => [child, ...child.children])].filter((node) => node.ref);
    expect(marked).toHaveLength(2);
    for (const node of marked) expect(nodes.get(node.ref ?? '')).toBe(node.name);
  });

  describe('the functions that the code only names (S40a)', () => {
    it('adds a named function with its calls below the code that names it, after its calls', async () => {
      const { root: tree } = await walkCallTree(
        fakeGraph({ root: ['main', 'end'], main: ['a'], handler: ['deep', 'a'] }, { main: ['handler'] }),
        'app',
      );
      expect(renderTree(tree)).toEqual([
        'a.ts file a.ts:1',
        '  main function a.ts:1',
        '    a function a.ts:1',
        '    handler function a.ts:1',
        '      deep function a.ts:1',
        '      a function a.ts:1 (repeat → a)',
        '  end function a.ts:1',
      ]);
    });

    it('does not add a function that a call reaches, also when a name comes before the call', async () => {
      const calls = { root: ['main', 'end'], end: ['handler'] };
      const { root: tree } = await walkCallTree(fakeGraph(calls, { main: ['handler', 'main'] }), 'app');
      const { root: treeOfCalls } = await walkCallTree(fakeGraph(calls), 'app');
      expect(renderTree(tree)).toEqual(renderTree(treeOfCalls));
    });

    it('keeps the ids and the order of the tree of the calls', async () => {
      const calls = { root: ['main', 'end'], main: ['a'], handler: ['end'] };
      const { root: first } = await walkCallTree(fakeGraph(calls), 'app');
      const { root: second } = await walkCallTree(fakeGraph(calls, { root: ['handler'], a: ['other'] }), 'app');
      const firstNodes = renderNodes(first);
      expect(renderNodes(second).filter((line) => firstNodes.includes(line))).toEqual(firstNodes);
    });

    it('puts a function below the code of the first walk, before the code of an added function', async () => {
      const { root: tree } = await walkCallTree(
        fakeGraph({ root: ['main', 'end'] }, { main: ['added'], added: ['shared'], end: ['shared'] }),
        'app',
      );
      expect(renderTree(tree)).toEqual([
        'a.ts file a.ts:1',
        '  main function a.ts:1',
        '    added function a.ts:1',
        '  end function a.ts:1',
        '    shared function a.ts:1',
      ]);
    });

    it('marks the recursion of an added function with the functions above it', async () => {
      const { root: tree } = await walkCallTree(
        fakeGraph({ root: ['main'], handler: ['main', 'handler'] }, { main: ['handler'] }),
        'app',
      );
      expect(renderTree(tree)).toEqual([
        'a.ts file a.ts:1',
        '  main function a.ts:1',
        '    handler function a.ts:1',
        '      main function a.ts:1 (recursion → main)',
        '      handler function a.ts:1 (recursion → handler)',
      ]);
    });

    it('adds the load of a file without calls only when its code names a function', async () => {
      const { root: tree } = await walkCallTree(
        fakeGraph(
          { root: ['table.ts', 'empty.ts', 'a'], 'table.ts': ['deep-empty.ts'], a: ['table.ts'] },
          { 'table.ts': ['handler'] },
        ),
        'app',
      );
      expect(renderTree(tree)).toEqual([
        'a.ts file a.ts:1',
        '  a function a.ts:1',
        '  table.ts file table.ts:1',
        '    handler function a.ts:1',
      ]);
    });

    it('finds the names of two files without calls that load each other', async () => {
      const { root: tree } = await walkCallTree(
        fakeGraph({ root: ['one.ts'], 'one.ts': ['two.ts'], 'two.ts': ['one.ts'] }, { 'two.ts': ['handler'] }),
        'app',
      );
      expect(renderTree(tree).filter((line) => line.includes('handler'))).toHaveLength(1);
    });

    it('adds the named functions of each entry file after the calls of all of the entry files', async () => {
      const graph = fakeGraphWithEntries(
        ['cli.ts', 'page.ts', 'empty.ts'],
        { 'page.ts': ['render'] },
        { 'cli.ts': ['render', 'serve'] },
      );
      const { root: tree } = await walkCallTree(graph, 'app');
      expect(renderTree(tree)).toEqual([
        'app repo .:1',
        '  cli.ts file cli.ts:1',
        '    serve function a.ts:1',
        '  page.ts file page.ts:1',
        '    render function a.ts:1',
        '  empty.ts file empty.ts:1',
      ]);
    });
  });

  describe('the functions that no code reaches (S40b)', () => {
    /** The unreached functions as indented lines, below their file. The names of the marks come from the full result. */
    const renderUnreached = ({ root, unreached }: CallTree): string[] =>
      renderTree({ ...root, children: [...root.children, ...unreached.flatMap((file) => file.nodes)] }).slice(
        renderTree(root).length,
      );

    it('gives each function of the list that is not in the tree, with its calls', async () => {
      const graph = fakeGraph({ root: ['main'], main: ['a'], dead: ['deadHelper', 'a'] }, {}, [
        'main',
        'a',
        'dead',
        'deadHelper',
      ]);
      const result = await walkCallTree(graph, 'app');
      expect(renderTree(result.root)).toEqual(['a.ts file a.ts:1', '  main function a.ts:1', '    a function a.ts:1']);
      expect(result.unreached.map(({ file }) => file)).toEqual(['a.ts']);
      expect(renderUnreached(result)).toEqual([
        '  dead function a.ts:1',
        '    deadHelper function a.ts:1',
        '    a function a.ts:1 (repeat → a)',
      ]);
    });

    it('puts a function that an unreached function names below it', async () => {
      const graph = fakeGraph({ root: ['main'] }, { makeFake: ['run'] }, ['main', 'makeFake', 'run']);
      expect(renderUnreached(await walkCallTree(graph, 'app'))).toEqual([
        '  makeFake function a.ts:1',
        '    run function a.ts:1',
      ]);
    });

    it('gives no file when the tree has all of the functions', async () => {
      const graph = fakeGraph({ root: ['main'] }, { main: ['named'] }, ['main', 'named']);
      expect((await walkCallTree(graph, 'app')).unreached).toEqual([]);
    });

    it('gives one entry for each file, in the order of the list', async () => {
      const functions: CodeFunction[] = [
        { id: '1', name: 'one', kind: 'function', file: 'one.test.ts', line: 1 },
        { id: '2', name: 'two', kind: 'function', file: 'two.test.ts', line: 1 },
        { id: '3', name: 'three', kind: 'function', file: 'two.test.ts', line: 9 },
      ];
      const graph = { ...fakeGraph({ root: ['main'] }), listFunctions: async () => functions };
      const { unreached } = await walkCallTree(graph, 'app');
      expect(unreached.map(({ file, nodes }) => [file, nodes.map((node) => node.name)])).toEqual([
        ['one.test.ts', ['one']],
        ['two.test.ts', ['two', 'three']],
      ]);
    });
  });

  describe('with more than one entry file (S28b)', () => {
    it('makes the root a node `repo` with the name of the repo, and each entry file a child of it', async () => {
      const graph = fakeGraphWithEntries(['cli.ts', 'page.ts'], { 'cli.ts': ['serve'], 'page.ts': ['render'] });
      const { root: tree } = await walkCallTree(graph, 'app');
      expect(renderTree(tree)).toEqual([
        'app repo .:1',
        '  cli.ts file cli.ts:1',
        '    serve function a.ts:1',
        '  page.ts file page.ts:1',
        '    render function a.ts:1',
      ]);
    });

    it('expands the code that two entry files share one time: the second entry file gets a `repeat` node', async () => {
      const graph = fakeGraphWithEntries(['cli.ts', 'page.ts'], {
        'cli.ts': ['contract.ts'],
        'page.ts': ['contract.ts', 'render'],
        'contract.ts': ['parseMap'],
      });
      const { root: tree } = await walkCallTree(graph, 'app');
      expect(renderTree(tree)).toEqual([
        'app repo .:1',
        '  cli.ts file cli.ts:1',
        '    contract.ts file contract.ts:1',
        '      parseMap function a.ts:1',
        '  page.ts file page.ts:1',
        '    contract.ts file contract.ts:1 (repeat → contract.ts)',
        '    render function a.ts:1',
      ]);
    });

    it('keeps an entry file without branches, and marks an entry file that another entry file expands', async () => {
      const graph = fakeGraphWithEntries(['cli.ts', 'empty.ts', 'page.ts'], {
        'cli.ts': ['page.ts'],
        'page.ts': ['a'],
      });
      const { root: tree } = await walkCallTree(graph, 'app');
      expect(renderTree(tree)).toEqual([
        'app repo .:1',
        '  cli.ts file cli.ts:1',
        '    page.ts file page.ts:1',
        '      a function a.ts:1',
        '  empty.ts file empty.ts:1',
        '  page.ts file page.ts:1 (repeat → page.ts)',
      ]);
    });
  });
});
