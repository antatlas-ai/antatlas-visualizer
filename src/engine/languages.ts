import type { Language } from './language.ts';
import { openTypeScriptGraph } from './typescript/calls.ts';
import { findTypeScriptEntry, TYPESCRIPT_EXTENSIONS } from './typescript/entry.ts';

// The languages that the engine can read. To add a language, add its adapter here.
export const LANGUAGES: readonly Language[] = [
  {
    id: 'typescript',
    extensions: TYPESCRIPT_EXTENSIONS,
    findEntry: findTypeScriptEntry,
    openGraph: openTypeScriptGraph,
  },
];
