import type { TreeNode, TreeNodeKind, UnreachedFile } from '../../../code-map-contract/code-map-schema.ts';
import { removeIds } from './collapse-branches.ts';
import type { TooltipItem } from './list-features.ts';

// The functions that no code of the tree reaches (S40b) are next to the tree in the map. «Code calls» shows
// them in a branch of their own, below the root (S40c): the folders, the files, then the functions with
// their calls. «Feature tree» shows one card with the number of the functions. The map does not change.

/**
 * A node of the tree of the page: a node of the map, or a `group` that only the page has: the branch
 * of the functions that no code reaches, its folders and its files. A line from or to a group is not
 * a call.
 */
export interface PageNode extends Omit<TreeNode, 'kind' | 'children'> {
  kind: TreeNodeKind | 'group';
  /** The branch of the functions that no code reaches, with a changed file that is in no feature (S39a). */
  isEdited?: boolean | undefined;
  children: PageNode[];
}

/** The id of the branch, and of its card in «Feature tree». No node of a map has this id. */
export const UNREACHED_ID = 'unreached';

export const UNREACHED_NAME = 'Not reached';

/**
 * The tree with the branch of the functions that no code reaches as the last child of the root. With an
 * edit (`isEdited`), a map without these functions has the branch too: it shows the mark.
 */
export function addUnreachedBranch(root: PageNode, unreached: readonly UnreachedFile[], isEdited = false): PageNode {
  if (unreached.length === 0 && !isEdited) return root;
  const name = `${UNREACHED_NAME} · ${formatFunctionCount(countUnreachedFunctions(unreached))}`;
  const branch = createGroup(UNREACHED_ID, name, '.', groupFilesByFolder(unreached));
  return { ...root, children: [...root.children, isEdited ? { ...branch, isEdited } : branch] };
}

/** «Not reached» on the card of «Feature tree», and in the tooltip. */
export interface UnreachedItem extends TooltipItem {
  /** The number of the functions, as the text of the card. */
  summary: string;
}

/**
 * The item of the functions that no code reaches. `editedFiles` are the changed files of the folders
 * without a feature. Absent: the map has no such functions, and no such file changed.
 */
export function createUnreachedItem(count: number, editedFiles: readonly string[]): UnreachedItem | undefined {
  if (count === 0 && editedFiles.length === 0) return undefined;
  const summary = `${formatFunctionCount(count)} that the app does not call`;
  return {
    id: UNREACHED_ID,
    name: UNREACHED_NAME,
    namePath: [UNREACHED_NAME],
    summary,
    description: `${summary}.`,
    ...(editedFiles.length > 0 && { editedFiles, outsideFiles: editedFiles }),
  };
}

/** The ids of the branch, its folders and its files: they are closed when the map opens. */
export function findUnreachedGroups(unreached: readonly UnreachedFile[]): Set<string> {
  if (unreached.length === 0) return new Set();
  const ids = new Set([UNREACHED_ID]);
  const visit = (node: PageNode): void => {
    if (node.kind !== 'group') return;
    ids.add(node.id);
    node.children.forEach(visit);
  };
  groupFilesByFolder(unreached).forEach(visit);
  return ids;
}

/**
 * The collapsed nodes of «Code calls» after a click on the card: the branch is open by one level, also when
 * its folders were open before, and the root does not hide it (qa of S40c).
 */
export function openUnreachedBranch(
  collapsed: ReadonlySet<string>,
  rootId: string,
  unreached: readonly UnreachedFile[],
): Set<string> {
  return removeIds(new Set([...collapsed, ...findUnreachedGroups(unreached)]), [rootId, UNREACHED_ID]);
}

/**
 * The collapsed nodes after a change of these functions on a map with the same tree: a new folder or file
 * is closed. The ids of the functions are for other code now: each of them is open, and no other function
 * closes (qa of S40c).
 */
export function updateUnreachedCollapse(
  collapsed: ReadonlySet<string>,
  previous: readonly UnreachedFile[],
  next: readonly UnreachedFile[],
): Set<string> {
  const newGroups = removeIds(findUnreachedGroups(next), findUnreachedGroups(previous));
  return new Set([...removeIds(collapsed, listUnreachedNodeIds(previous)), ...newGroups]);
}

/** The ids of the functions that no code reaches, and of the nodes below them. */
export function listUnreachedNodeIds(unreached: readonly UnreachedFile[]): Set<string> {
  const ids = new Set<string>();
  const visit = (node: TreeNode): void => {
    ids.add(node.id);
    node.children.forEach(visit);
  };
  for (const { nodes } of unreached) nodes.forEach(visit);
  return ids;
}

/** The number of the functions with code that no code of the tree reaches. A marked node is not a new function. */
export function countUnreachedFunctions(unreached: readonly UnreachedFile[]): number {
  return unreached.flatMap(({ nodes }) => nodes).reduce((sum, node) => sum + countFunctions(node), 0);
}

/** The number of the functions with code in a node and below it: a group, a file and a mark are not functions. */
export function countFunctions(node: PageNode): number {
  const isFunction = node.mark === undefined && node.kind !== 'file' && node.kind !== 'group' && !node.isAbstract;
  return node.children.reduce((sum, child) => sum + countFunctions(child), isFunction ? 1 : 0);
}

/** The text of the card for a screen reader: what it tells, its marks, and what Enter does. */
export function formatUnreachedLabel(summary: string, marks: readonly string[]): string {
  return `${[UNREACHED_NAME, summary, ...marks].join(', ')}. Enter shows them in «Code calls».`;
}

function formatFunctionCount(count: number): string {
  return `${count} ${count === 1 ? 'function' : 'functions'}`;
}

/** A folder with its folders and its files, before the page merges the chains of folders. */
interface Folder {
  path: string;
  folders: Map<string, Folder>;
  files: PageNode[];
}

/** The groups of the top folders, then of the files in the repo root. */
function groupFilesByFolder(unreached: readonly UnreachedFile[]): PageNode[] {
  const top: Folder = { path: '', folders: new Map(), files: [] };
  for (const { file, nodes } of unreached) {
    let folder = top;
    for (const name of file.split('/').slice(0, -1)) {
      const path = `${folder.path}${name}/`;
      const child = folder.folders.get(name) ?? { path, folders: new Map(), files: [] };
      folder.folders.set(name, child);
      folder = child;
    }
    folder.files.push(createGroup(`${UNREACHED_ID}:${file}`, file, file, nodes));
  }
  return listFolderContent(top);
}

function listFolderContent({ folders, files }: Folder): PageNode[] {
  const folderGroups = [...folders.values()].map((folder) => {
    const lastFolder = findLastOfChain(folder);
    const { path } = lastFolder;
    return createGroup(`${UNREACHED_ID}:${path}`, path, path, listFolderContent(lastFolder));
  });
  return [...folderGroups, ...files];
}

/** The last folder of a chain: a folder that has only one folder in it is one box with that folder. */
function findLastOfChain(folder: Folder): Folder {
  const [onlyFolder, ...otherFolders] = folder.folders.values();
  return onlyFolder && otherFolders.length === 0 && folder.files.length === 0 ? findLastOfChain(onlyFolder) : folder;
}

function createGroup(id: string, name: string, file: string, children: PageNode[]): PageNode {
  return { id, name, kind: 'group', file, line: 1, children };
}
