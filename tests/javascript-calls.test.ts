import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readFeatureFile } from '../src/analysed-repo/feature-file.ts';
import { buildMap, findTarget } from '../src/build-code-map/index.ts';
import { CodeMapSchema } from '../src/code-map-contract/code-map-schema.ts';
import { renderTree } from './support/render-tree.ts';

const SAMPLE_JS = fileURLToPath(new URL('./fixtures/sample-js', import.meta.url));

// These tests start the TypeScript 7 checker, a separate process. It reads JavaScript too.
describe('the JavaScript engine on tests/fixtures/sample-js (CommonJS, an Express shape)', () => {
  it('follows require, routes, controllers and services down to the deepest function', async () => {
    const map = await buildMap(findTarget(SAMPLE_JS), readFeatureFile(SAMPLE_JS));
    expect(map).toMatchObject({ repo: 'sample-js', language: 'javascript', entry: 'index.js' });
    expect(renderTree(map.root)).toEqual([
      'index.js file index.js:1',
      '  routes/index.js file routes/index.js:1',
      '    routes/userRouter.js file routes/userRouter.js:1',
      '      Router.constructor method lib/router.js:2',
      '      Router.get method lib/router.js:7',
      '      auth function middleware/auth.js:3',
      '        findUser function db/users.js:3',
      '      UserController.login method controllers/userController.js:4',
      '        UserService.login method services/userService.js:4',
      '          findUser function db/users.js:3 (repeat → findUser)',
      '          createToken function services/userService.js:10',
      '    Router.constructor method lib/router.js:2 (repeat → Router.constructor)',
      '    Router.use method lib/router.js:11',
      '  listen function lib/server.js:1',
    ]);
    expect(CodeMapSchema.safeParse(map).success).toBe(true);
  });
});
