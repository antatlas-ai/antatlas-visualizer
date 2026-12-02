import type { Language } from '../language.ts';
import { isTestFile } from './typescript/excluded-code.ts';
import {
  findJavaScriptEntryFiles,
  findTypeScriptEntryFiles,
  isJavaScriptFile,
  isProjectFile,
  isTypeScriptFile,
} from './typescript/find-entry-files.ts';
import { openTypeScriptCallGraph } from './typescript/open-call-graph.ts';

// The languages that the engine can read. To add a language, add its adapter here.
// The order counts: without `--entry`, the first language that finds an entry point wins.
// TypeScript is first, because a TypeScript repo often has built JavaScript too.
export const LANGUAGES: readonly Language[] = [
  {
    id: 'typescript',
    isSourceFile: isTypeScriptFile,
    canChangeMap: isProjectFile,
    isTestFile,
    findEntryFiles: findTypeScriptEntryFiles,
    openCallGraph: openTypeScriptCallGraph,
  },
  {
    // The TypeScript checker reads JavaScript too, also CommonJS (`require`, `module.exports`).
    id: 'javascript',
    isSourceFile: isJavaScriptFile,
    canChangeMap: isProjectFile,
    isTestFile,
    findEntryFiles: findJavaScriptEntryFiles,
    openCallGraph: openTypeScriptCallGraph,
  },
];
