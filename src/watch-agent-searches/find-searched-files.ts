import { isAbsolute, relative, resolve, sep } from 'node:path';
import { isExpandedWord, type SearchCommand } from '../agent-tool-calls/find-search-commands.ts';
import { isFileInRepo, isFolderInRepo, readRepoFile } from '../analysed-repo/repo-files.ts';

// The files of the repo in a search of an agent. A relative path starts from the folder where the
// command runs, never from the repo root: a search in another repo with the same paths finds
// nothing here.

/**
 * The most lines of an output that the reader checks. Each check reads the file system: a listing of
 * a large repo (`rg --files`) must not stop the server.
 */
const MAX_OUTPUT_LINES = 5000;

/**
 * The path from the repo root (`''` for the root), or `undefined` when the path is outside the repo.
 * It does not read the disk: `repoFolder` and `path` are real paths.
 */
export function findRepoPath(repoFolder: string, path: string): string | undefined {
  const inside = relative(repoFolder, path);
  return isAbsolute(inside) || inside.split(sep)[0] === '..' ? undefined : inside.split(sep).join('/');
}

/**
 * True when the search is about the repo: a path that the command names is in the repo, or the
 * command names no path and runs in the repo. `repoFolder` is the real path of the repo.
 */
export function isSearchInRepo(commands: readonly SearchCommand[], repoFolder: string): boolean {
  return commands.some((command) => {
    // A path with a variable can be outside the repo: it does not tell the scope.
    const knownPaths = command.paths.filter((path) => !isExpandedWord(path));
    const scopes =
      command.paths.length > 0 ? knownPaths.map((path) => resolve(command.folder, path)) : [command.folder];
    return scopes.some((scope) => findRepoPath(repoFolder, scope) !== undefined);
  });
}

/** The files and the folders of the repo that the commands name. The repo root is not a named folder. */
export function findNamedPaths(
  commands: readonly SearchCommand[],
  repoFolder: string,
): { files: string[]; folders: string[] } {
  const files = new Set<string>();
  const folders = new Set<string>();
  for (const command of commands) {
    for (const path of command.paths) {
      if (isExpandedWord(path)) continue;
      const repoPath = findRepoPath(repoFolder, resolve(command.folder, path));
      if (repoPath === undefined || repoPath === '') continue;
      if (isFileInRepo(repoFolder, repoPath)) files.add(repoPath);
      else if (isFolderInRepo(repoFolder, repoPath)) folders.add(repoPath);
    }
  }
  return { files: [...files], folders: [...folders] };
}

/**
 * The files of the repo in the output of a search: a line that is a path (`rg -l`, `find`, `Glob`),
 * or a line that starts with a path and a colon (`grep -n`: `src/log.ts:12:text`). A relative path
 * starts from the folder of a command. A line of a file that the same call reads is not a result of the
 * search: the log has one output for all of the commands of a call (qa of S39b).
 */
export function findOutputFiles(output: string, commands: readonly SearchCommand[], repoFolder: string): string[] {
  const folders = [...new Set(commands.map((command) => command.folder))];
  const files = new Set<string>();
  const checkedPaths = new Set<string>();
  const readLines = listReadLines(commands, repoFolder);
  const lines = output.split('\n');
  for (const line of lines.slice(0, MAX_OUTPUT_LINES)) {
    const text = line.trim();
    if (text === '' || readLines.has(text)) continue;
    const colonIndex = text.indexOf(':');
    for (const path of colonIndex > 0 ? [text.slice(0, colonIndex), text] : [text]) {
      if (checkedPaths.has(path)) continue;
      checkedPaths.add(path);
      const repoPath = findFileOfOutput(path, folders, repoFolder);
      if (repoPath !== undefined) {
        files.add(repoPath);
        break;
      }
    }
  }
  return [...files];
}

/** The lines of the files of the repo that the commands read. */
function listReadLines(commands: readonly SearchCommand[], repoFolder: string): Set<string> {
  const reads = commands.filter((command) => command.isRead);
  const texts = findNamedPaths(reads, repoFolder).files.map((file) => readRepoFile(repoFolder, file) ?? '');
  return new Set(texts.flatMap((text) => text.split('\n')).map((line) => line.trim()));
}

/** The file of the repo that a path of an output names, from the first folder where it exists. */
function findFileOfOutput(path: string, folders: readonly string[], repoFolder: string): string | undefined {
  for (const folder of folders) {
    const repoPath = findRepoPath(repoFolder, resolve(folder, path));
    if (repoPath !== undefined && repoPath !== '' && isFileInRepo(repoFolder, repoPath)) return repoPath;
  }
  return undefined;
}
