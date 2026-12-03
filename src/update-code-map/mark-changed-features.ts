import type { ChangedFunction, CodeMap, Feature } from '../code-map-contract/code-map-schema.ts';
import {
  findFeatureNodes,
  findFeaturesBelow,
  indexNodes,
  type NodeIndex,
} from '../code-map-contract/find-feature-branch.ts';
import { listFunctionsByFile, toFunctionKey } from '../code-map-contract/find-function-at-line.ts';
import { hasChangedModule, matchEarlierFeatures } from '../code-map-contract/mark-stale-features.ts';
import type { ChangedCode } from './find-changed-functions.ts';

// The user reviews the features that are new or changed since the earlier map (S21). The ids of the
// nodes change from one build to the next: `matchEarlierFeatures` finds the feature of the earlier
// map by its anchor.

/**
 * The map with `change` on each feature that the user did not review:
 * - a feature that is not in the earlier map is `new`;
 * - a feature with a mark in the earlier map keeps that mark until the user reviews it;
 * - a feature with a file of `modules` in `changedFiles` is `changed`. The `modules` of a feature
 *   have the files of the features below it: a change below a feature marks it too. The modules of
 *   the feature in the earlier map count too: a change can remove a module from the feature.
 * A marked feature gets `changedModules` (S24) and `newModules` (S25): the page makes the nodes of
 * the changed files blue and the nodes of the new files green. It also gets `changedSince` (S50): the
 * commit of the last view, from which the page shows the changed lines. `addedFiles` is the part of
 * `changedFiles` that did not exist at the earlier commit. Without an earlier map, no feature has a
 * mark: the tool cannot compare. Without `changedFiles`, git does not know the earlier commit: each
 * file can be changed.
 *
 * The rule by function (S52), when `readChangedCode` gives the changed code from a commit to the commit of
 * the map: a feature is `changed` only when a function of the feature itself (without the features below it)
 * changed after the last view of the user. A feature that only calls a changed function, or that has another
 * function in a changed file, gets no mark. The base commit is `changedSince` of the earlier mark, else the
 * commit of the earlier map: each update finds the changes since the last view again, thus a mark without a
 * changed function goes away. A `new` feature stays new. A mark without `changedSince` (before S50), a
 * base commit that git does not know, or a map without the last lines of its functions (`endLine`: a language that
 * does not give them, qa of S53) keeps the rule by file.
 */
export function markChangedFeatures(
  map: CodeMap,
  earlierMap: CodeMap | undefined,
  changedFiles: ReadonlySet<string> | undefined,
  addedFiles: ReadonlySet<string> = new Set(),
  readChangedCode?: (sinceCommit: string) => ChangedCode | undefined,
): CodeMap {
  const unmarkedFeatures = map.features.map(
    ({
      change: _earlierMark,
      changedModules: _earlierModules,
      newModules: _earlierNewModules,
      changedSince: _earlierCommit,
      changedFunctions: _earlierFunctions,
      ...feature
    }) => feature,
  );
  if (!earlierMap) return { ...map, features: unmarkedFeatures };
  const earlierFeatureById = matchEarlierFeatures(map, earlierMap);
  const index = readChangedCode && listFunctionsByFile(map).size > 0 ? indexNodes(map.root) : undefined;
  const findChangeMark = (feature: Feature): ChangeMark => {
    const earlierFeature = earlierFeatureById.get(feature.id);
    const baseCommit = earlierFeature?.change === undefined ? earlierMap.commit : earlierFeature.changedSince;
    const changedCode = index && baseCommit !== undefined ? readChangedCode?.(baseCommit) : undefined;
    if (index && baseCommit !== undefined && changedCode) {
      const isNew = !earlierFeature || earlierFeature.change === 'new';
      const changedFunctions = findOwnChangedFunctions(index, map.features, feature, changedCode);
      if (!isNew && changedFunctions.length === 0) return {};
      return { change: isNew ? 'new' : 'changed', ...describeOwnChanges(changedFunctions, changedCode, baseCommit) };
    }
    const findModules = () => findChangedModules(feature, earlierFeature, earlierMap.commit, changedFiles, addedFiles);
    if (!earlierFeature || earlierFeature.change === 'new') return { change: 'new', ...findModules() };
    const isChanged = earlierFeature.change === 'changed' || hasChangedModule(feature, earlierFeature, changedFiles);
    return isChanged ? { change: 'changed', ...findModules() } : {};
  };
  const features = unmarkedFeatures.map((feature) => ({ ...feature, ...findChangeMark(feature) }));
  return { ...map, features };
}

/** The mark of a feature that the user did not review. Empty: the feature has no mark. */
type ChangeMark = Pick<Feature, 'change' | 'changedModules' | 'newModules' | 'changedSince' | 'changedFunctions'>;

/**
 * The changed functions of the feature itself (S52): its nodes without the nodes of the features below it. A
 * call of shared code (a `repeat` node) and a function without code are not its code. The node of the
 * top-level code of a file counts when a line outside each function of the file changed. Each function of a
 * file counts when only its top-level code changed: a constant or a type.
 */
function findOwnChangedFunctions(
  index: NodeIndex,
  features: readonly Feature[],
  feature: Feature,
  { functionKeys, topLevelFiles, topLevelOnlyFiles }: ChangedCode,
): ChangedFunction[] {
  const belowIds = findFeaturesBelow(features, feature.id);
  const belowNodes = new Set(features.filter(({ id }) => belowIds.has(id)).flatMap(({ nodes }) => nodes));
  const changed = new Map<string, ChangedFunction>();
  for (const id of findFeatureNodes(index, feature, belowNodes)) {
    const node = index.nodeById.get(id);
    if (!node || node.mark !== undefined || node.isAbstract) continue;
    const isChanged =
      node.kind === 'file'
        ? topLevelFiles.has(node.file)
        : functionKeys.has(toFunctionKey(node)) || topLevelOnlyFiles.has(node.file);
    if (isChanged) changed.set(toFunctionKey(node), { file: node.file, name: node.name, line: node.line });
  }
  return [...changed.values()].sort(
    (first, second) => first.file.localeCompare(second.file) || first.line - second.line,
  );
}

/** The lists of a mark of the rule by function: the files of the changed functions, the new files and the base commit. */
function describeOwnChanges(
  changedFunctions: readonly ChangedFunction[],
  { addedFiles }: ChangedCode,
  changedSince: string,
): Omit<ChangeMark, 'change'> {
  const changedModules = [...new Set(changedFunctions.map(({ file }) => file))].sort();
  const newModules = changedModules.filter((file) => addedFiles.has(file));
  return {
    changedModules,
    ...(newModules.length > 0 && { newModules }),
    changedSince,
    ...(changedFunctions.length > 0 && { changedFunctions: [...changedFunctions] }),
  };
}

/**
 * The files of a marked feature that changed (`changedModules`), and the part of them that is new
 * (`newModules`, only when it is not empty): its modules now and its modules in the earlier map. An
 * earlier mark that the user did not review adds its files. No list: each module counts, because
 * git does not know the earlier commit, or the earlier mark has no list.
 * `changedSince` (S50): the commit of the last view of the user. A new mark gets the commit of the
 * earlier map: the user saw the code of the feature at that commit. An earlier mark keeps its
 * commit, and a mark from before S50 stays without one.
 */
function findChangedModules(
  feature: Feature,
  earlierFeature: Feature | undefined,
  earlierCommit: string | undefined,
  changedFiles: ReadonlySet<string> | undefined,
  addedFiles: ReadonlySet<string>,
): Pick<Feature, 'changedModules' | 'newModules' | 'changedSince'> {
  const earlierMark = earlierFeature?.change === undefined ? undefined : earlierFeature;
  const earlierModules = earlierMark ? earlierMark.changedModules : [];
  if (changedFiles === undefined || earlierModules === undefined) return {};
  const changedSince = earlierMark ? earlierMark.changedSince : earlierCommit;
  const files = new Set(earlierModules);
  const newFiles = new Set(earlierMark?.newModules);
  for (const file of [...feature.modules, ...(earlierFeature?.modules ?? [])]) {
    if (!changedFiles.has(file)) continue;
    // A file of the earlier list that is not new existed at the last review: a commit removed it,
    // and this commit adds it again. It stays blue (qa of S25).
    const isOldFile = files.has(file) && !newFiles.has(file);
    files.add(file);
    if (addedFiles.has(file) && !isOldFile) newFiles.add(file);
  }
  return {
    changedModules: [...files].sort(),
    ...(newFiles.size > 0 && { newModules: [...newFiles].sort() }),
    ...(changedSince !== undefined && { changedSince }),
  };
}
