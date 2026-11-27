import type { Language } from '../language.ts';
import { openTypeScriptGraph } from './typescript/calls.ts';
import { findJavaScriptEntry, findTypeScriptEntry, isJavaScriptFile, isTypeScriptFile } from './typescript/entry.ts';

// The languages that the engine can read. To add a language, add its adapter here.
// The order counts: without `--entry`, the first language that finds an entry point wins.
// TypeScript is first, because a TypeScript repo often has built JavaScript too.
export const LANGUAGES: readonly Language[] = [
  {
    id: 'typescript',
    accepts: isTypeScriptFile,
    findEntry: findTypeScriptEntry,
    openGraph: openTypeScriptGraph,
  },
  {
    // The TypeScript checker reads JavaScript too, also CommonJS (`require`, `module.exports`).
    id: 'javascript',
    accepts: isJavaScriptFile,
    findEntry: findJavaScriptEntry,
    openGraph: openTypeScriptGraph,
  },
];
