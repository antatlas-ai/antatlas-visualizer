import { registry } from './registry.ts';
// biome-ignore lint/style/useImportType: the test needs an import with only types in the braces.
import { type Settings } from './settings.ts';
import { Admin } from './users.ts';

const settings: Settings = { name: 'demo' };
const admin = new Admin(settings.name);
// biome-ignore lint/complexity/useLiteralKeys: the test needs a call with a string key.
registry['register'](admin.name);
