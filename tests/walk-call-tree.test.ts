import { describe, expect, it } from 'vitest';
import type { CallGraph, CodeFunction } from '../src/build-code-map/read-call-graph/language.ts';
import { walkCallTree } from '../src/build-code-map/walk-call-tree.ts';
import { renderTree } from './support/render-tree.ts';

// A name that ends with `.ts` is a file (the load of a module); other names are functions.
const codeFunction = (name: string): CodeFunction => ({
  id: name,
  name,
  kind: name.endsWith('.ts') ? 'file' : 'function',
  file: name.endsWith('.ts') ? name : 'a.ts',
  line: 1,
});

/** A graph from a table: `{ main: ['a', 'b'] }` — `main` calls `a`, then `b`. */
function fakeGraph(calls: Record<string, string[]>): CallGraph & { asked: string[] } {
  const asked: string[] = [];
  return {
    roots: [{ id: 'root', name: 'a.ts', kind: 'file', file: 'a.ts', line: 1 }],
    asked,
    findCallees: async (caller) => {
      asked.push(caller.id);
      return (calls[caller.id] ?? []).map(codeFunction);
    },
    close: () => {},
  };
}

/** A graph with more than one entry file: each name of `entryFiles` is a file and a root. */
function fakeGraphWithEntries(entryFiles: string[], calls: Record<string, string[]>): CallGraph {
  return {
    roots: entryFiles.map(codeFunction),
    findCallees: async (caller) => (calls[caller.id] ?? []).map(codeFunction),
    close: () => {},
  };
}

describe('walkCallTree', () => {
  it('goes from the root down to the deepest function, in call order', async () => {
    const tree = await walkCallTree(fakeGraph({ root: ['main'], main: ['b', 'a'], a: ['deep'] }), 'app');
    expect(renderTree(tree)).toEqual([
      'a.ts file a.ts:1',
      '  main function a.ts:1',
      '    b function a.ts:1',
      '    a function a.ts:1',
      '      deep function a.ts:1',
    ]);
  });

  it('marks a recursion and does not expand it again', async () => {
    const tree = await walkCallTree(fakeGraph({ root: ['a'], a: ['b'], b: ['a'] }), 'app');
    expect(renderTree(tree)).toEqual([
      'a.ts file a.ts:1',
      '  a function a.ts:1',
      '    b function a.ts:1',
      '      a function a.ts:1 (recursion → a)',
    ]);
  });

  it('marks a function that another branch expanded, and expands each function one time', async () => {
    const graph = fakeGraph({ root: ['a', 'b'], a: ['shared'], b: ['shared'], shared: ['leaf'] });
    const tree = await walkCallTree(graph, 'app');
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
    const tree = await walkCallTree(fakeGraph({ root: ['a', 'a'] }), 'app');
    expect(renderTree(tree)).toEqual(['a.ts file a.ts:1', '  a function a.ts:1']);
  });

  it('drops a file without branches, also when another branch loads it again', async () => {
    const tree = await walkCallTree(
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
      close: () => {},
    };
    const tree = await walkCallTree(graph, 'app');
    expect(renderTree(tree)).toEqual([
      'a.ts file a.ts:1',
      '  Sink.write method a.ts:2 (abstract)',
      '  save function a.ts:1',
    ]);
    expect(tree.children[1]).not.toHaveProperty('isAbstract');
  });

  it('keeps a function without branches: it is a leaf', async () => {
    const tree = await walkCallTree(fakeGraph({ root: ['leaf'] }), 'app');
    expect(renderTree(tree)).toEqual(['a.ts file a.ts:1', '  leaf function a.ts:1']);
  });

  it('gives each node a unique id and points each mark to a node of the same function', async () => {
    const tree = await walkCallTree(fakeGraph({ root: ['a', 'b'], a: ['a'], b: ['a'] }), 'app');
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

  describe('with more than one entry file (S28b)', () => {
    it('makes the root a node `repo` with the name of the repo, and each entry file a child of it', async () => {
      const graph = fakeGraphWithEntries(['cli.ts', 'page.ts'], { 'cli.ts': ['serve'], 'page.ts': ['render'] });
      const tree = await walkCallTree(graph, 'app');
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
      const tree = await walkCallTree(graph, 'app');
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
      const tree = await walkCallTree(graph, 'app');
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
