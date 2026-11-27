import { basename } from 'node:path';
import type { NamedFeature } from '../shared/feature-file.ts';
import { type CodeMap, CodeMapSchema } from '../shared/map.ts';
import { walkCallTree } from './call-tree.ts';
import { addFeatures } from './features.ts';
import type { Target } from './target.ts';

// The steps that build the map: the call graph of the language → the tree of the calls → the
// guessed features → the named features → the check of the contract. Only the call graph reads the
// repo. The caller reads the feature file and gives its entries in `named`.
// The map goes out only when it agrees with `CodeMapSchema`: the engine guarantees the invariants
// of the map (unique node ids, `mark` with `ref`, each `ref` points to a node).
export async function buildMap(target: Target, named: readonly NamedFeature[]): Promise<CodeMap> {
  const graph = await target.language.openGraph(target.repoPath, target.entry);
  try {
    const root = await walkCallTree(graph);
    addFeatures(root, named);
    return CodeMapSchema.parse({
      repo: basename(target.repoPath),
      language: target.language.id,
      entry: target.entry,
      root,
    });
  } finally {
    graph.close();
  }
}
