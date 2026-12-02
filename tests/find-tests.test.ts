import { describe, expect, it } from 'vitest';
import { findTests } from '../src/build-code-map/find-tests.ts';
import type { CodeFunction } from '../src/build-code-map/read-call-graph/language.ts';

// A name that ends with `.ts` is a file; other names are functions. `n:x` is a function without code.
const codeFunction = (name: string): CodeFunction => ({
  id: name,
  name,
  kind: name.endsWith('.ts') ? 'file' : 'function',
  file: name.endsWith('.ts') ? name : 'a.ts',
  line: 1,
  ...(name.startsWith('n:') && { isAbstract: true }),
});

/** `calls` tells the calls of the code. `product` are the functions of the map: the node of `run` is `run-node`. */
async function findNodes(calls: Record<string, string[]>, product: string[]) {
  const tests = await findTests(
    {
      listTests: async () => [{ code: codeFunction('run.test.ts'), type: 'unit' }],
      findCallees: async (caller) => (calls[caller.id] ?? []).map(codeFunction),
    },
    new Map(product.map((name) => [name, `${name}-node`])),
  );
  return tests[0]?.nodes;
}

describe('findTests', () => {
  it('gives each function of the map one time, in the order of the calls', async () => {
    expect(await findNodes({ 'run.test.ts': ['save', 'run', 'save'] }, ['run', 'save'])).toEqual([
      'save-node',
      'run-node',
    ]);
  });

  it('follows the helpers of the tests, also when they call each other', async () => {
    const calls = { 'run.test.ts': ['help.ts', 'start'], start: ['open'], open: ['start', 'run'] };
    expect(await findNodes(calls, ['run'])).toEqual(['run-node']);
  });

  it('does not follow the functions of the map: the test does not call their code itself', async () => {
    expect(await findNodes({ 'run.test.ts': ['run'], run: ['step'] }, ['run', 'step'])).toEqual(['run-node']);
  });

  it('gives no load of a module and no function without code', async () => {
    const calls = { 'run.test.ts': ['run.ts', 'n:load'] };
    expect(await findNodes(calls, ['run.ts', 'n:load'])).toEqual([]);
  });
});
