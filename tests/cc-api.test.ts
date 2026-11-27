import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildMap, findTarget } from '../src/engine/index.ts';
import { readFeatureFile } from '../src/knowledge/feature-file.ts';
import { CodeMapSchema, type TreeNode } from '../src/map/code-map.ts';

// `cc_api` is a separate private repo (JavaScript, CommonJS, Express). It is not in this repo.
// Set `CC_API_REPO` to its path. Without it, the test uses `~/dev/antatlas/cc_api`.
// When the folder does not exist, the test skips.
const CC_API = process.env.CC_API_REPO ?? join(homedir(), 'dev/antatlas/cc_api');

/** The first path of names from the root that matches `names`, at any depth; `undefined` when none. */
function findPath(node: TreeNode, names: string[]): string[] | undefined {
  const [first, ...rest] = names;
  if (node.name === first) {
    if (rest.length === 0) return [node.name];
    for (const child of node.children) {
      const found = findPath(child, rest);
      if (found) return [node.name, ...found];
    }
    return undefined;
  }
  return undefined;
}

describe.skipIf(!existsSync(CC_API))(`the engine on cc_api (${CC_API})`, () => {
  it('shows the workflow from index.js through the routes down to the services', async () => {
    const map = await buildMap(findTarget(CC_API), readFeatureFile(CC_API));
    expect(map).toMatchObject({ language: 'javascript', entry: 'index.js' });
    expect(CodeMapSchema.safeParse(map).success).toBe(true);
    const chain = ['index.js', 'routes/index.js', 'routes/userRouter.js', 'UserController.login', 'UserService.login'];
    expect(findPath(map.root, chain)).toEqual(chain);
  });

  it('splits the app into the features of the routes and their actions', async () => {
    // Only the guessed names: the feature file of `cc_api` (`antatlas-viz name`) replaces them.
    const map = await buildMap(findTarget(CC_API), []);
    const features: string[] = [];
    const visit = (node: TreeNode, path: string[]): void => {
      const here = node.feature ? [...path, node.feature.name] : path;
      if (node.feature) features.push(here.join(' › '));
      for (const child of node.children) visit(child, here);
    };
    visit(map.root, []);
    const top = ['user', 'profile', 'conversation', 'message', 'liked', 'interlocutor', 'password', 'report'];
    expect(features.filter((feature) => !feature.includes(' › '))).toEqual(top);
    expect(features).toEqual(expect.arrayContaining(['user › login', 'user › logout', 'password › changePassword']));
  });
});
