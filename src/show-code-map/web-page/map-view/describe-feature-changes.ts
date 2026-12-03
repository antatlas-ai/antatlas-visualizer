import type { Feature } from '../../../code-map-contract/code-map-schema.ts';
import type {
  DiffLine,
  DiffPart,
  FeatureChanges,
  FileChange,
  FileChangeState,
} from '../../../code-map-contract/feature-changes-schema.ts';

// The texts of the changes of a new or changed feature (S50): the line of the mark in the panel, and the
// dialog «Show the changes».

/** The number of the lines that an open file shows before the button «Show all N lines». */
export const SHOWN_LINE_LIMIT = 200;

/** The tag of a changed file in the dialog. A file without a difference now has a line of text in place of a tag. */
export const FILE_STATE_TAGS: Readonly<Record<Exclude<FileChangeState, 'unchanged'>, string>> = {
  added: 'new file',
  modified: 'changed',
  removed: 'removed',
};

/**
 * The line of the mark in the panel:
 * - «● The code of this feature changed in 6 files since your last view.»;
 * - «● New feature: it is not in the earlier map. 2 new files, 1 changed file.»;
 * - without the list of the files, the map does not tell them.
 */
export function describeChangeMark(feature: Pick<Feature, 'change' | 'changedModules' | 'newModules'>): string {
  const { changedModules } = feature;
  if (feature.change === 'new') {
    const start = 'New feature: it is not in the earlier map.';
    if (changedModules === undefined) return start;
    const newCount = feature.newModules?.length ?? 0;
    const changedCount = changedModules.length - newCount;
    const counts = [
      ...(newCount > 0 ? [`${countFiles(newCount, 'new')}`] : []),
      ...(changedCount > 0 ? [`${countFiles(changedCount, 'changed')}`] : []),
    ];
    return counts.length > 0 ? `${start} ${counts.join(', ')}.` : `${start} No file of it changed.`;
  }
  if (changedModules === undefined) return 'The code of this feature changed. The map does not tell which files.';
  if (changedModules.length === 0) return 'The code of this feature changed. No file of it is different now.';
  return `The code of this feature changed in ${countFiles(changedModules.length)} since your last view.`;
}

/** True when the dialog «Show the changes» has files to show: the map gives the list of the changed files. */
export function hasChangedFiles(feature: Pick<Feature, 'change' | 'changedModules'>): boolean {
  return feature.change !== undefined && (feature.changedModules?.length ?? 0) > 0;
}

/** The line below the title of the dialog: the commit of the last view and the commit of the map. */
export function describeChangeRange({ changedSince, commit, problem }: FeatureChanges): string | undefined {
  if (changedSince === undefined || problem !== undefined) return undefined;
  return `Since your last view at commit ${shortenCommit(changedSince)}. The map is at ${shortenCommit(commit)}.`;
}

/**
 * Why each file shows only its last commit (fix of S50), and what the user can do: after «Mark as viewed», the
 * dialog shows all of the next changes.
 */
export function describeChangesProblem({ changedSince, problem }: FeatureChanges): string | undefined {
  const next =
    'Each file shows its last commit. Mark the feature as viewed: then the dialog shows all of the next changes.';
  if (problem === 'last-view-unknown') return `The map does not know the commit of your last view. ${next}`;
  if (problem === 'commit-unknown') {
    return `Git does not have commit ${shortenCommit(changedSince ?? '')} of your last view. ${next}`;
  }
  return undefined;
}

/** «Last commit of the file: e45559b · stage(S50b): Show the changed lines…» (fix of S50). */
export function describeLastChange({ lastChange }: FileChange): string | undefined {
  if (!lastChange) return undefined;
  return `Last commit of the file: ${shortenCommit(lastChange.commit)} · ${lastChange.subject}`;
}

/** «+12 −3», and the text for a screen reader: «12 lines added, 3 lines removed». */
export function describeLineCounts({ addedLineCount, removedLineCount }: NonNullable<FileChange['diff']>): {
  text: string;
  label: string;
} {
  const lines = (count: number) => `${count} ${count === 1 ? 'line' : 'lines'}`;
  return {
    text: `+${addedLineCount} −${removedLineCount}`,
    label: `${lines(addedLineCount)} added, ${lines(removedLineCount)} removed`,
  };
}

/** The head of a part: «line 186 · function FeatureCard(…)». A removed file has no new line: its old line counts. */
export function describePartHead({ oldLine, newLine, heading }: DiffPart): string {
  const line = `line ${newLine > 0 ? newLine : oldLine}`;
  return heading ? `${line} · ${heading}` : line;
}

/** The number of the lines of all of the parts of a file. */
export function countDiffLines(parts: readonly DiffPart[]): number {
  return parts.reduce((count, part) => count + part.lines.length, 0);
}

/**
 * The lines of a part with a key for each line: its line at the last view and its line now. An added line
 * moves only the new line, a removed line only the old line: two lines of a part never have the same key.
 */
export function listKeyedDiffLines({ oldLine, newLine, lines }: DiffPart): { key: string; line: DiffLine }[] {
  let oldNumber = oldLine;
  let newNumber = newLine;
  return lines.map((line) => {
    const key = `${oldNumber}-${newNumber}`;
    if (line.kind !== 'added') oldNumber += 1;
    if (line.kind !== 'removed') newNumber += 1;
    return { key, line };
  });
}

/** The first `limit` lines of the parts: a part that the limit cuts keeps its first lines, and the next parts go away. */
export function cutDiffParts(parts: readonly DiffPart[], limit: number): DiffPart[] {
  const shownParts: DiffPart[] = [];
  let rest = limit;
  for (const part of parts) {
    if (rest <= 0) break;
    shownParts.push(part.lines.length <= rest ? part : { ...part, lines: part.lines.slice(0, rest) });
    rest -= part.lines.length;
  }
  return shownParts;
}

/** «1 file», «6 files», «2 new files», «1 changed file». */
function countFiles(count: number, kind?: string): string {
  return `${count} ${kind ? `${kind} ` : ''}${count === 1 ? 'file' : 'files'}`;
}

/** The first 7 characters of a commit id, as git shows them. */
function shortenCommit(commit: string): string {
  return commit.slice(0, 7);
}
