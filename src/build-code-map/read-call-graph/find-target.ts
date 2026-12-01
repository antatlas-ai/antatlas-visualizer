import { isAbsolute, relative, resolve } from 'node:path';
import { isFileInRepo, toRepoPath } from '../../analysed-repo/repo-files.ts';
import type { Language } from './language.ts';
import { LANGUAGES } from './languages/index.ts';

/** The repo, its language and its entry files: all that the engine needs to build a map. */
export interface Target {
  repoPath: string;
  language: Language;
  /** The entry files from the repo root, the main entry file first. The list has one file or more. */
  entryFiles: readonly string[];
}

/** A problem with the repo that the user can correct, for example no supported language. */
export class EngineError extends Error {}

// Selects the language and the entry files of a repo.
// With `entryFile`, the map has this one entry file, and the first language for which it is a source
// file wins. Without it, the first language that finds a main entry file wins, with its other entry
// files after the main one. Only when no language finds a main entry file, the first language with
// other entry files (for example, the scripts of a web page) wins. Thus a TypeScript page does not
// replace the JavaScript program of the repo.
export function findTarget(repo: string, entryFile?: string, languages: readonly Language[] = LANGUAGES): Target {
  const repoPath = resolve(repo);
  const supportedLanguages = languages.map((language) => language.id).join(', ');
  if (entryFile !== undefined) {
    const file = toRepoPath(isAbsolute(entryFile) ? relative(repoPath, entryFile) : entryFile);
    if (!isFileInRepo(repoPath, file)) throw new EngineError(`the entry file is not in the repo: ${entryFile}`);
    const language = languages.find((candidate) => candidate.isSourceFile(file));
    if (!language) throw new EngineError(`no supported language for ${file} (supported: ${supportedLanguages})`);
    return { repoPath, language, entryFiles: [file] };
  }
  let targetWithoutMainEntry: Target | undefined;
  for (const language of languages) {
    const { mainEntryFile, otherEntryFiles } = language.findEntryFiles(repoPath);
    if (mainEntryFile !== undefined) {
      const entryFiles = [mainEntryFile, ...otherEntryFiles.filter((file) => file !== mainEntryFile)];
      return { repoPath, language, entryFiles };
    }
    if (!targetWithoutMainEntry && otherEntryFiles.length > 0) {
      targetWithoutMainEntry = { repoPath, language, entryFiles: [...new Set(otherEntryFiles)] };
    }
  }
  if (targetWithoutMainEntry) return targetWithoutMainEntry;
  throw new EngineError(`no supported language in ${repoPath} (supported: ${supportedLanguages})`);
}
