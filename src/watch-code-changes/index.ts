// The public entrance of the feature that watches the changes of the code, live (S23). Other code
// imports it only through this file (`tests/architecture.test.ts` checks it). The entry point gives
// the observer to the server: the server does not import this feature.

export { type CodeChange, type CodeWatch, type CodeWatchOptions, watchCodeChanges } from './watch-code-changes.ts';
