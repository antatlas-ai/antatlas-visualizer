import { basename } from 'node:path';
import type { NamedFeature } from '../analysed-repo/feature-file-schema.ts';
import { type CodeMap, CodeMapSchema } from '../code-map-contract/code-map-schema.ts';
import { collectFeatures } from './collect-features.ts';
import { findFeatures } from './find-features.ts';
import { findTests } from './find-tests.ts';
import type { Target } from './read-call-graph/find-target.ts';
import { walkCallTree } from './walk-call-tree.ts';

// The steps that build the map: the call graph of the language → the tree of the calls, and the
// functions that no code of the tree reaches → the test files → the guessed features → the named
// features → the list of the features → the check of the contract.
// Only the call graph reads the repo. The caller reads the feature file and gives its entries in
// `namedFeatures`. The map goes out only when it agrees with `CodeMapSchema`: the engine guarantees
// the invariants of the map (unique node ids, `mark` with `ref`, each `ref` points to a node, each
// feature of the list points to its sibling nodes, a part has one feature only).
export async function buildMap(target: Target, namedFeatures: readonly NamedFeature[]): Promise<CodeMap> {
  const { entryFiles } = target;
  const graph = await target.language.openCallGraph(target.repoPath, entryFiles);
  try {
    const repo = basename(target.repoPath);
    const { root, unreached, nodeIdByFunctionId } = await walkCallTree(graph, repo);
    const tests = await findTests(graph, nodeIdByFunctionId, target.language.isTestFile);
    const featureByNodeId = findFeatures(root, namedFeatures);
    return CodeMapSchema.parse({
      repo,
      language: target.language.id,
      entry: entryFiles[0],
      // A map with one entry file stays as before S28b: no `entries`.
      ...(entryFiles.length > 1 && { entries: [...entryFiles] }),
      root,
      features: collectFeatures(root, featureByNodeId),
      ...(unreached.length > 0 && { unreached }),
      ...(tests.length > 0 && { tests }),
    });
  } finally {
    graph.close();
  }
}
