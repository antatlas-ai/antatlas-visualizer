import { join } from 'node:path';
import { isFileInRepo, listRepoFiles, readRepoFile, toRepoPath } from '../../../../analysed-repo/repo-files.ts';

// The entry files of the web pages of a repo: the `<script type="module" src="…">` of each
// `index.html`. The server of a web app gives the page as static files, thus no call goes from the
// server into the code of the page: the page is an entry of its own (S28b).

const PAGE_FILE_NAME = 'index.html';

/** The folders without the source code of the repo: the dependencies and the built files. */
const SKIPPED_FOLDER_NAMES = new Set(['node_modules', 'dist', 'build']);

const COMMENT = /<!--[\s\S]*?-->/g;
/**
 * A script element: the attributes of its start tag (a `>` in quotes does not end the tag), then
 * its text up to `</script>`. The text is not read: a `<script` in it is code, not a tag.
 */
const SCRIPT_ELEMENT = /<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>[\s\S]*?<\/script\s*>/gi;
const ATTRIBUTE = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
/** A URL with a scheme (`https:`) or without one (`//cdn.example.com`): the file is not in the repo. */
const EXTERNAL_URL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/**
 * The source files of the module scripts of each `index.html` of the repo, in the order of the
 * paths of the pages and of the scripts. A `src` is from the folder of its `index.html`, also with
 * a `/` at the start: that folder is the root of a Vite app. A file counts only when it is a source
 * file of the language and really inside the repo.
 */
export function findPageEntryFiles(repoPath: string, isSourceFile: (file: string) => boolean): string[] {
  const entryFiles: string[] = [];
  for (const page of listRepoFiles(repoPath, (name) => name === PAGE_FILE_NAME, isSkippedFolder)) {
    const text = readRepoFile(repoPath, page);
    if (text === undefined) continue;
    const pageFolder = page.includes('/') ? page.slice(0, page.lastIndexOf('/')) : '';
    for (const source of findModuleScriptSources(text)) {
      const file = toRepoPath(join(pageFolder, source.replace(/^\/+/, '')));
      if (isSourceFile(file) && isFileInRepo(repoPath, file) && !entryFiles.includes(file)) entryFiles.push(file);
    }
  }
  return entryFiles;
}

/** True for a folder without the source code of the repo, and for a folder that starts with a dot. */
export function isSkippedFolder(name: string): boolean {
  return name.startsWith('.') || SKIPPED_FOLDER_NAMES.has(name);
}

/** The `src` of each `<script type="module">` of a page, without the query and the fragment. */
function findModuleScriptSources(html: string): string[] {
  const sources: string[] = [];
  for (const [, attributeText = ''] of html.replace(COMMENT, '').matchAll(SCRIPT_ELEMENT)) {
    const attributes = new Map<string, string>();
    for (const [, name = '', doubleQuoted, singleQuoted, bare] of attributeText.matchAll(ATTRIBUTE)) {
      attributes.set(name.toLowerCase(), doubleQuoted ?? singleQuoted ?? bare ?? '');
    }
    const source = attributes.get('src')?.trim().split(/[?#]/)[0];
    if (attributes.get('type')?.trim().toLowerCase() !== 'module' || !source || EXTERNAL_URL.test(source)) continue;
    sources.push(source);
  }
  return sources;
}
