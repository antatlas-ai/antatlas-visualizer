import type { TreeNode, TreeNodeKind, UnreachedFile } from '../../../code-map-contract/code-map-schema.ts';

// The functions that no code of the tree reaches (S40b) are next to the tree in the map. «Classic» shows
// them in a branch of their own, below the root (S40c): the folders, the files, then the functions with
// their calls. The other themes show one card with the number of the functions. The map does not change.

/**
 * A node of the tree of the page: a node of the map, or a `group` that only the page has: the branch
 * of the functions that no code reaches, its folders and its files. A line from or to a group is not
 * a call.
 */
export interface PageNode extends Omit<TreeNode, 'kind' | 'children'> {
  kind: TreeNodeKind | 'group';
  children: PageNode[];
}

/** The id of the branch, and of its card in the other themes. No node of a map has this id. */
export const UNREACHED_ID = 'unreached';

export const UNREACHED_NAME = 'Not reached';

/** The tree with the branch of the functions that no code reaches as the last child of the root. */
export function addUnreachedBranch(root: PageNode, unreached: readonly UnreachedFile[]): PageNode {
  if (unreached.length === 0) return root;
  const name = `${UNREACHED_NAME} · ${formatFunctionCount(countUnreachedFunctions(unreached))}`;
  const branch = createGroup(UNREACHED_ID, name, '.', groupFilesByFolder(unreached));
  return { ...root, children: [...root.children, branch] };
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

/** The number of the functions with code that no code of the tree reaches. A marked node is not a new function. */
export function countUnreachedFunctions(unreached: readonly UnreachedFile[]): number {
  const countFunctions = (node: TreeNode): number => {
    const isFunction = node.mark === undefined && node.kind !== 'file' && !node.isAbstract;
    return node.children.reduce((sum, child) => sum + countFunctions(child), isFunction ? 1 : 0);
  };
  return unreached.flatMap(({ nodes }) => nodes).reduce((sum, node) => sum + countFunctions(node), 0);
}

/** The text of the card of the themes of the features. */
export function formatUnreachedSummary(count: number): string {
  return `${formatFunctionCount(count)} that the app does not call`;
}

/** The text of the card for a screen reader: what it tells, and what Enter does. */
export function formatUnreachedLabel(summary: string): string {
  return `${UNREACHED_NAME}, ${summary}. Enter shows them in «Classic».`;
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
