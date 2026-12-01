import { buildCommand } from '../src/commands/build-command.ts';
import { nameCommand } from '../src/commands/name-command.ts';
import { serveCommand } from '../src/commands/serve-command.ts';

const [command = 'serve'] = process.argv.slice(2);
if (command === 'build') buildCommand();
else if (command === 'name') nameCommand();
else serveCommand();
