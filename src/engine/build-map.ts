import { basename } from 'node:path';
import type { Target } from '../call-graph/find-target.ts';
import { walkCallTree } from '../call-tree/walk-call-tree.ts';
import { collectFeatures } from '../features/collect-features.ts';
import { findFeatures } from '../features/find-features.ts';
import type { NamedFeature } from '../knowledge/feature-file-schema.ts';
import { type CodeMap, CodeMapSchema } from '../map/code-map.ts';

// The steps that build the map: the call graph of the language → the tree of the calls → the
// guessed features → the named features → the list of the features → the check of the contract.
// Only the call graph reads the repo. The caller reads the feature file and gives its entries in
// `namedFeatures`. The map goes out only when it agrees with `CodeMapSchema`: the engine guarantees
// the invariants of the map (unique node ids, `mark` with `ref`, each `ref` points to a node, each
// feature of the list points to its sibling nodes).
export async function buildMap(target: Target, namedFeatures: readonly NamedFeature[]): Promise<CodeMap> {
  const graph = await target.language.openCallGraph(target.repoPath, target.entryFile);
  try {
    const root = await walkCallTree(graph);
    const featureByNodeId = findFeatures(root, namedFeatures);
    return CodeMapSchema.parse({
      repo: basename(target.repoPath),
      language: target.language.id,
      entry: target.entryFile,
      root,
      features: collectFeatures(root, featureByNodeId),
    });
  } finally {
    graph.close();
  }
}
