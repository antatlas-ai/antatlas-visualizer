import type { CodeMap, Feature, TreeNode } from '../code-map-contract/code-map-schema.ts';

// A group is a feature at the top (no feature above it) with all of the features in its branch,
// for example `user` with `login` and `logout`. The model names one group in one request, so the
// names in a group agree with each other.

/** The data of a map that the groups use: the tree and the list of the features. */
export type FeatureMap = Pick<CodeMap, 'root' | 'features'>;

export interface FeatureGroup {
  /** The feature at the top of the group. */
  topFeature: Feature;
  /** The node of the top feature. */
  top: TreeNode;
  /** The node above the top feature: it connects the feature, for example `routes/index.js`. */
  parent: TreeNode | undefined;
  /** The parts of the top feature (its `nodes` after the feature node): the calls of the parent into its module. */
  parts: TreeNode[];
  /** The top feature and the features in its branch and in its parts, in the order of the tree. */
  features: Feature[];
  /**
   * The files of the parent, of the branch and of the parts, in the order of the tree. A marked node
   * does not count: another branch expands its function.
   */
  files: string[];
}

/** The groups of the map, in the order of the tree. A part of a feature is in the group of the feature. */
export function findFeatureGroups(map: FeatureMap): FeatureGroup[] {
  const featureById = indexFeatures(map.features);
  const groups: FeatureGroup[] = [];
  const visit = (node: TreeNode, parent: TreeNode | undefined): void => {
    const feature = featureById.get(node.id);
    if (feature) {
      groups.push(buildFeatureGroup(feature, node, parent, featureById));
      return;
    }
    const partIds = new Set(node.children.flatMap((child) => listPartIds(featureById.get(child.id))));
    for (const child of node.children) if (!partIds.has(child.id)) visit(child, node);
  };
  visit(map.root, undefined);
  return groups;
}

/**
 * The group of each of these features, in the order of the tree: the feature is at the top of its
 * group, also when a feature is above it. The namer splits a large feature with it (S32): the
 * model then sees only the branch of that feature.
 */
export function findGroupsOfFeatures(map: FeatureMap, features: readonly Feature[]): FeatureGroup[] {
  const featureById = indexFeatures(map.features);
  const requestedIds = new Set(features.map((feature) => feature.id));
  const groups: FeatureGroup[] = [];
  const visit = (node: TreeNode, parent: TreeNode | undefined): void => {
    const feature = featureById.get(node.id);
    if (feature && requestedIds.has(node.id)) groups.push(buildFeatureGroup(feature, node, parent, featureById));
    for (const child of node.children) visit(child, node);
  };
  visit(map.root, undefined);
  return groups;
}

function buildFeatureGroup(
  topFeature: Feature,
  top: TreeNode,
  parent: TreeNode | undefined,
  featureById: ReadonlyMap<string, Feature>,
): FeatureGroup {
  const partIds = new Set(listPartIds(topFeature));
  const parts = parent ? parent.children.filter((child) => partIds.has(child.id)) : [];
  const features: Feature[] = [];
  const files = new Set<string>(parent ? [parent.file] : []);
  // The order of the files is breadth first: the files near the top tell the most about the feature.
  for (let level = [top, ...parts]; level.length > 0; level = level.flatMap((node) => node.children)) {
    for (const node of level) if (!node.mark) files.add(node.file);
  }
  const addFeaturesOfBranch = (node: TreeNode): void => {
    const feature = featureById.get(node.id);
    if (feature) features.push(feature);
    node.children.forEach(addFeaturesOfBranch);
  };
  [top, ...parts].forEach(addFeaturesOfBranch);
  return { topFeature, top, parent, parts, features, files: [...files] };
}

/** The features of a list by the id of the feature node. */
function indexFeatures(features: readonly Feature[]): Map<string, Feature> {
  return new Map(features.map((feature) => [feature.id, feature]));
}

/** The parts of a feature: its nodes after the feature node. */
function listPartIds(feature: Feature | undefined): string[] {
  return feature ? feature.nodes.slice(1) : [];
}

/**
 * The name of a feature for the model. The requests of the groups run at the same time, thus the
 * model sees the guessed names of the other features. A guessed name comes from the names of the
 * code: the mark tells the model not to write it in a description.
 */
export function formatModelLabel(feature: Pick<Feature, 'name' | 'source'>): string {
  return feature.source === 'guessed' ? `${feature.name} (guessed name)` : feature.name;
}

/**
 * The feature of each node in a feature: the names of the features from the top, through `parent`
 * (as on the page), for example `user (guessed name) › login (guessed name)`. A node is in its own
 * feature, else in the feature of its part, else in the feature of the node above. A node that is
 * not in a feature is not in the map.
 */
export function findFeaturePaths(map: FeatureMap): Map<string, string> {
  const featureById = indexFeatures(map.features);
  const featureByPartId = new Map(
    map.features.flatMap((feature) => listPartIds(feature).map((partId): [string, Feature] => [partId, feature])),
  );
  const pathByFeatureId = new Map<string, string>();
  const findPath = (feature: Feature): string => {
    const knownPath = pathByFeatureId.get(feature.id);
    if (knownPath !== undefined) return knownPath;
    const parent = feature.parent === undefined ? undefined : featureById.get(feature.parent);
    const path = parent ? `${findPath(parent)} › ${formatModelLabel(feature)}` : formatModelLabel(feature);
    pathByFeatureId.set(feature.id, path);
    return path;
  };
  const paths = new Map<string, string>();
  const visit = (node: TreeNode, featureAbove: Feature | undefined): void => {
    const feature = featureById.get(node.id) ?? featureByPartId.get(node.id) ?? featureAbove;
    if (feature) paths.set(node.id, findPath(feature));
    for (const child of node.children) visit(child, feature);
  };
  visit(map.root, undefined);
  return paths;
}

/**
 * The most lines of the outline of one group, without the lines of the features. A larger branch
 * shows each feature, and the number of the other nodes.
 */
const MAX_OUTLINE_LINES = 400;

/**
 * The tree of the calls of a group, as text for the model: one node on each line, indented by depth.
 * A feature line has the id of its node in brackets and its current name: the model needs it for
 * each id, thus the limit of the lines does not remove it. A repeated function tells
 * the feature that expands it (from `findFeaturePaths`): the feature uses the code of that feature.
 * A line of `choosableNodeIds` has the id of its node too: the model can choose it as a sub-feature
 * (S32). A node of `hiddenBranchIds` has its line, but the outline does not show the nodes below it:
 * the request of a split does not show the code of the smaller features, thus the limit of the
 * lines keeps the rest of the code (qa of S34).
 */
export function formatGroupOutline(
  group: FeatureGroup,
  featurePaths: ReadonlyMap<string, string> = new Map(),
  choosableNodeIds: ReadonlySet<string> = new Set(),
  hiddenBranchIds: ReadonlySet<string> = new Set(),
): string {
  const featureById = indexFeatures(group.features);
  const lines: string[] = [];
  let hiddenCount = 0;
  let featureLineCount = 0;
  const addLine = (node: TreeNode, depth: number, partNote = ''): void => {
    const feature = featureById.get(node.id);
    if (lines.length - featureLineCount >= MAX_OUTLINE_LINES && !feature) {
      hiddenCount++;
    } else {
      if (feature) featureLineCount++;
      const idLabel = feature || choosableNodeIds.has(node.id) ? `[${node.id}] ` : '';
      const location = node.kind === 'file' ? `file ${node.file}` : `${node.kind}, ${node.file}:${node.line}`;
      const nameNote = feature ? ` — ${feature.source === 'file' ? 'name' : 'guessed name'}: ${feature.name}` : '';
      const markNote =
        node.mark === undefined ? '' : node.mark === 'repeat' ? formatRepeatNote(node, featurePaths) : ' — recursion';
      lines.push(`${'  '.repeat(depth)}- ${idLabel}${node.name} (${location})${nameNote}${partNote}${markNote}`);
    }
    if (hiddenBranchIds.has(node.id)) return;
    for (const child of node.children) addLine(child, depth + 1);
  };
  if (group.parent) {
    const location =
      group.parent.kind === 'file' ? `file ${group.parent.file}` : `${group.parent.file}:${group.parent.line}`;
    lines.push(`- ${group.parent.name} (${location}) — the node above the feature`);
    // A part is a call into the module of the feature: the work of the feature is often there. The
    // load of the module holds only its top-level code. Thus the parts come first: the limit of the
    // lines removes the nodes at the end.
    const partNote = ` — a part of the feature [${group.top.id}]: the node above calls this code of its module`;
    for (const part of group.parts) addLine(part, 1, partNote);
    addLine(group.top, 1);
  } else {
    addLine(group.top, 0);
  }
  if (hiddenCount > 0) lines.push(`- … ${hiddenCount} more nodes are not shown`);
  return lines.join('\n');
}

function formatRepeatNote(node: TreeNode, featurePaths: ReadonlyMap<string, string>): string {
  const featurePath = node.ref === undefined ? undefined : featurePaths.get(node.ref);
  return featurePath === undefined
    ? ' — expanded in another branch'
    : ` — expanded in another branch, in the feature "${featurePath}"`;
}
