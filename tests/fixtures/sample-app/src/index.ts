import { loadConfig } from './config.ts';
import { report } from './log.ts';
import { countdown, double } from './math.ts';
import { Store } from './store.ts';

function main(): void {
  const config = loadConfig();
  const store = new Store(config.name);
  store.save([1, 2].map(double));
  countdown(3);
  report(config.name, store.size());
}

main();
