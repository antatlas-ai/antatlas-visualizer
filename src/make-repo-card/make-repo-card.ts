import type { CodeMap, Feature, TreeNode } from '../code-map-contract/code-map-schema.ts';
import { findFirstSentence } from '../code-map-contract/find-first-sentence.ts';
import { listFirstItems, toOneLineValue } from '../code-map-contract/to-one-line-value.ts';

// The card of the repo (S67a): the short text that a coding agent gets at the start of a session. It tells the stored
// map, the top features, the uncommitted files on the map, the hooks of the reports and the command of the card of
// one feature. It is plain text, not JSON. The first line is the mark that the meter finds (S67b).
//
// The names and the texts of the map are data, not instructions: each value is on one line (`toOneLineValue`). The
// text has a budget of 4,096 bytes in UTF-8. A longer card shows less, in steps: the top features by name only, then
// a cut of the last lines.

/** The largest size of the text in UTF-8, with the line breaks and the line of the limit. */
const MAX_CARD_BYTES = 4096;
/** The longest first sentence of a description on the card. */
const MAX_SENTENCE_LENGTH = 200;
/** The card shows the first uncommitted files, then «and N more». */
const MAX_UNCOMMITTED_FILES = 10;

/** The first line of the card: the meter finds a session with the card by it. */
export const REPO_CARD_MARK = 'AntAtlas card of the repo';

/** The line that tells the agent about the hooks of the reports (S60b, S63b) and the hook before a prompt (S68c). */
const HOOK_LINE =
  'After each edit and each search for a function name, a hook tells the callers, their features and the tests of ' +
  'the function. Before each prompt, a hook gives the card of the task: the cards of its features.';

/** The parts of the stored map that the card reads. */
export type RepoCardMap = Pick<CodeMap, 'root' | 'features' | 'unreached'> & { branch: string; commit: string };

export interface RepoCardRequest {
  map: RepoCardMap;
  /** The date of the commit of the map. `undefined`: git does not know the commit. */
  commitDate: string | undefined;
  /** The files with uncommitted changes, paths from the repo root. */
  uncommittedFiles: readonly string[];
  /** The absolute path of the repo, for the command of the card of one feature. */
  repoPath: string;
  /** The absolute path of `bin/antatlas-viz.ts`. */
  toolPath: string;
}

/** The text of the card of the repo: at most 4,096 bytes in UTF-8. The same request gives the same text. */
export function makeRepoCard(request: RepoCardRequest): string {
  let lines: string[] = [];
  for (const isByNameOnly of [false, true]) {
    lines = formatCardLines(request, isByNameOnly);
    if (measureBytes(lines.join('\n')) <= MAX_CARD_BYTES) return lines.join('\n');
  }
  return cutToByteLimit(lines);
}

/** The lines of the card. `isByNameOnly`: the top features without their descriptions. */
function formatCardLines(request: RepoCardRequest, isByNameOnly: boolean): string[] {
  const { map, commitDate, uncommittedFiles, repoPath, toolPath } = request;
  const topFeatures = map.features.filter((feature) => feature.parent === undefined);
  const filesOnMap = listMapFiles(map);
  const uncommittedFilesOnMap = uncommittedFiles.filter((file) => filesOnMap.has(file));
  const date = commitDate === undefined ? '(the date is not known)' : toOneLineValue(commitDate);
  return [
    REPO_CARD_MARK,
    `Map: ${toOneLineValue(map.commit.slice(0, 7))} of ${toOneLineValue(map.branch)}, ${date}`,
    `Top features ${topFeatures.length}:`,
    ...topFeatures.map((feature) => `  ${isByNameOnly ? toOneLineValue(feature.name) : formatTopFeature(feature)}`),
    `Uncommitted files on the map ${uncommittedFilesOnMap.length}:`,
    ...listFirstItems(uncommittedFilesOnMap, (file) => toOneLineValue(file), MAX_UNCOMMITTED_FILES).map(
      (item) => `  ${item}`,
    ),
    HOOK_LINE,
    `The card of one feature: node ${quoteShellWord(toolPath)} card --repo ${quoteShellWord(repoPath)} ` +
      `--feature '<name>'`,
  ];
}

/** `<name> — <the first sentence of the description>`, `(no description)`, and `(older than the code)`. */
function formatTopFeature(feature: Feature): string {
  const description =
    feature.description === undefined
      ? '(no description)'
      : toOneLineValue(findFirstSentence(feature.description), MAX_SENTENCE_LENGTH);
  return `${toOneLineValue(feature.name)} — ${description}${feature.isStale ? ' (older than the code)' : ''}`;
}

/** The files of the nodes of the tree and of `unreached`. */
function listMapFiles(map: RepoCardMap): Set<string> {
  const files = new Set<string>();
  const nodes: TreeNode[] = [map.root, ...(map.unreached ?? []).flatMap((unreachedFile) => unreachedFile.nodes)];
  for (const unreachedFile of map.unreached ?? []) files.add(unreachedFile.file);
  while (nodes.length > 0) {
    const node = nodes.pop() as TreeNode;
    files.add(node.file);
    nodes.push(...node.children);
  }
  return files;
}

/**
 * The path as one word of the shell, in single quotes. A control character becomes a space (`toOneLineValue`): the
 * card stays one command on one line.
 */
function quoteShellWord(path: string): string {
  return `'${toOneLineValue(path, Number.POSITIVE_INFINITY).replaceAll("'", `'\\''`)}'`;
}

/**
 * The lines in one text of at most 4,096 bytes, as the card of a feature (S62b): a longer text keeps the most first
 * lines that fit with the last line «and N more lines (the limit of 4096 bytes)». The budget includes the line breaks.
 */
function cutToByteLimit(lines: readonly string[]): string {
  let keptLineCount = 0;
  let keptBytes = 0;
  for (const line of lines) {
    // The next line, its line break, and the line of the limit after it.
    const nextBytes = keptBytes + measureBytes(line) + 1;
    if (nextBytes + measureBytes(formatLimitLine(lines.length - keptLineCount - 1)) > MAX_CARD_BYTES) break;
    keptBytes = nextBytes;
    keptLineCount += 1;
  }
  return [...lines.slice(0, keptLineCount), formatLimitLine(lines.length - keptLineCount)].join('\n');
}

function formatLimitLine(cutLineCount: number): string {
  return `and ${cutLineCount} more lines (the limit of ${MAX_CARD_BYTES} bytes)`;
}

const textEncoder = new TextEncoder();

function measureBytes(text: string): number {
  return textEncoder.encode(text).length;
}
