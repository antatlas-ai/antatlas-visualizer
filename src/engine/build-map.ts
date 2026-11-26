import { basename, isAbsolute, relative, resolve } from 'node:path';
import type { NamedFeature } from '../shared/feature-file.ts';
import type { CodeMap } from '../shared/map.ts';
import { walkCallTree } from './call-tree.ts';
import { readFeatureFile } from './feature-file.ts';
import { addFeatures } from './features.ts';
import type { Language } from './language.ts';
import { LANGUAGES } from './languages.ts';
import { isFileInRepo, toRepoPath } from './repo-path.ts';

/** The repo, its language and its entry file: all that the engine needs to build a map. */
export interface Target {
  repoPath: string;
  language: Language;
  /** The entry file from the repo root. */
  entry: string;
}

/** A problem with the repo that the user can correct, for example no supported language. */
export class EngineError extends Error {}

// Selects the language and the entry file of a repo.
// With `entry`, the first language that accepts the file wins.
// Without it, the first language that finds an entry point wins.
export function findTarget(repo: string, entry?: string, languages: readonly Language[] = LANGUAGES): Target {
  const repoPath = resolve(repo);
  const supported = languages.map((language) => language.id).join(', ');
  if (entry !== undefined) {
    const file = toRepoPath(isAbsolute(entry) ? relative(repoPath, entry) : entry);
    if (!isFileInRepo(repoPath, file)) throw new EngineError(`the entry file is not in the repo: ${entry}`);
    const language = languages.find((candidate) => candidate.accepts(file));
    if (!language) throw new EngineError(`no supported language for ${file} (supported: ${supported})`);
    return { repoPath, language, entry: file };
  }
  for (const language of languages) {
    const found = language.findEntry(repoPath);
    if (found !== undefined) return { repoPath, language, entry: found };
  }
  throw new EngineError(`no supported language in ${repoPath} (supported: ${supported})`);
}

/** `named` — the named features; by default, the feature file of the repo. */
export async function buildMap(target: Target, named?: readonly NamedFeature[]): Promise<CodeMap> {
  const graph = await target.language.openGraph(target.repoPath, target.entry);
  try {
    const root = await walkCallTree(graph);
    addFeatures(root, named ?? readFeatureFile(target.repoPath));
    return { repo: basename(target.repoPath), language: target.language.id, entry: target.entry, root };
  } finally {
    graph.close();
  }
}
