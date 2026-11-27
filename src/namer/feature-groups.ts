import type { TreeNode, TreeNodeFeature } from '../shared/map.ts';

// A group is a feature at the top (no feature above it) with all of the features in its branch,
// for example `user` with `login` and `logout`. The model names one group in one request, so the
// names in a group agree with each other.

export interface FeatureGroup {
  top: TreeNode;
  /** The node above the top feature: it connects the feature, for example `routes/index.js`. */
  parent: TreeNode | undefined;
  /** The top feature and the features in its branch, in the order of the tree. */
  features: TreeNode[];
  /**
   * The files of the parent and of the branch, in the order of the tree. A marked node does not
   * count: another branch expands its function.
   */
  files: string[];
}

/** The groups of the tree, in the order of the tree. */
export function findFeatureGroups(root: TreeNode): FeatureGroup[] {
  const groups: FeatureGroup[] = [];
  const visit = (node: TreeNode, parent: TreeNode | undefined): void => {
    if (node.feature) {
      groups.push(buildFeatureGroup(node, parent));
      return;
    }
    for (const child of node.children) visit(child, node);
  };
  visit(root, undefined);
  return groups;
}

function buildFeatureGroup(top: TreeNode, parent: TreeNode | undefined): FeatureGroup {
  const features: TreeNode[] = [];
  const files = new Set<string>(parent ? [parent.file] : []);
  // The order of the files is breadth first: the files near the top tell the most about the feature.
  for (let level = [top]; level.length > 0; level = level.flatMap((node) => node.children)) {
    for (const node of level) if (!node.mark) files.add(node.file);
  }
  const collectFeatures = (node: TreeNode): void => {
    if (node.feature) features.push(node);
    node.children.forEach(collectFeatures);
  };
  collectFeatures(top);
  return { top, parent, features, files: [...files] };
}

/**
 * The name of a feature for the model. The requests of the groups run at the same time, thus the
 * model sees the guessed names of the other features. A guessed name comes from the names of the
 * code: the mark tells the model not to write it in a description.
 */
export function formatModelLabel(feature: TreeNodeFeature): string {
  return feature.source === 'guessed' ? `${feature.name} (guessed name)` : feature.name;
}

/**
 * The feature of each node in a feature: the names of the features from the top, for example
 * `user (guessed name) › login (guessed name)`. A node that is not in a feature is not in the map.
 */
export function findFeaturePaths(root: TreeNode): Map<string, string> {
  const paths = new Map<string, string>();
  const visit = (node: TreeNode, parentPath: string | undefined): void => {
    const label = node.feature ? formatModelLabel(node.feature) : undefined;
    const path = label ? (parentPath ? `${parentPath} › ${label}` : label) : parentPath;
    if (path) paths.set(node.id, path);
    for (const child of node.children) visit(child, path);
  };
  visit(root, undefined);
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
 */
export function formatGroupOutline(group: FeatureGroup, featurePaths: ReadonlyMap<string, string> = new Map()): string {
  const lines: string[] = [];
  let hiddenCount = 0;
  let featureLineCount = 0;
  const addLine = (node: TreeNode, depth: number): void => {
    if (lines.length - featureLineCount >= MAX_OUTLINE_LINES && !node.feature) {
      hiddenCount++;
    } else {
      if (node.feature) featureLineCount++;
      const idLabel = node.feature ? `[${node.id}] ` : '';
      const location = node.kind === 'file' ? `file ${node.file}` : `${node.kind}, ${node.file}:${node.line}`;
      const nameNote = node.feature
        ? ` — ${node.feature.source === 'file' ? 'name' : 'guessed name'}: ${node.feature.name}`
        : '';
      const markNote =
        node.mark === undefined ? '' : node.mark === 'repeat' ? formatRepeatNote(node, featurePaths) : ' — recursion';
      lines.push(`${'  '.repeat(depth)}- ${idLabel}${node.name} (${location})${nameNote}${markNote}`);
    }
    for (const child of node.children) addLine(child, depth + 1);
  };
  if (group.parent) {
    const location =
      group.parent.kind === 'file' ? `file ${group.parent.file}` : `${group.parent.file}:${group.parent.line}`;
    lines.push(`- ${group.parent.name} (${location}) — the node above the feature`);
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
