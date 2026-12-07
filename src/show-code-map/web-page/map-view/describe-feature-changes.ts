import type { Feature } from '../../../code-map-contract/code-map-schema.ts';
import type {
  DiffLine,
  DiffPart,
  FeatureChangeGroup,
  FileChange,
  FileChangeState,
  FunctionChange,
} from '../../../code-map-contract/feature-changes-schema.ts';

// The texts of the changes of a feature (S50, S53): the line of the mark in the panel of the feature, and the
// panel «Changes».

/** The number of the lines that a changed function shows before the button «Show all N lines». */
export const SHOWN_LINE_LIMIT = 200;

/** The tag of a changed file. A file without a difference now has a line of text in place of a tag. */
export const FILE_STATE_TAGS: Readonly<Record<Exclude<FileChangeState, 'unchanged'>, string>> = {
  added: 'new file',
  modified: 'changed',
  removed: 'removed',
};

/**
 * The feature has the button «Show the changes» and the panel «Changes» (S54): a feature with its own mark
 * `changed` or `new`. A new feature shows the full code of its new files (fix). A feature without its own mark has
 * none. The panel opens when the user selects the feature (fix).
 */
export function canShowChanges(feature: Pick<Feature, 'change'>): boolean {
  return feature.change === 'changed' || feature.change === 'new';
}

/**
 * The line of the mark in the panel of the feature:
 * - «● 3 functions of this feature changed since your last view.» (the rule by function, S52);
 * - «● The code of this feature changed in 6 files since your last view.» (the rule by file);
 * - «● New feature: it is not in the earlier map. 2 new files, 1 changed file.»;
 * - without the list of the files, the map does not tell them.
 */
export function describeChangeMark(
  feature: Pick<Feature, 'change' | 'changedModules' | 'newModules' | 'changedFunctions'>,
): string {
  const { changedModules, changedFunctions } = feature;
  if (feature.change === 'new') {
    const start = 'New feature: it is not in the earlier map.';
    if (changedModules === undefined) return start;
    const newCount = feature.newModules?.length ?? 0;
    const changedCount = changedModules.length - newCount;
    const counts = [
      ...(newCount > 0 ? [`${countItems(newCount, 'file', 'new')}`] : []),
      ...(changedCount > 0 ? [`${countItems(changedCount, 'file', 'changed')}`] : []),
    ];
    return counts.length > 0 ? `${start} ${counts.join(', ')}.` : `${start} No file of it changed.`;
  }
  if (changedFunctions) {
    const verb =
      changedFunctions.length === 1 ? 'function of this feature changed' : 'functions of this feature changed';
    return `${changedFunctions.length} ${verb} since your last view.`;
  }
  if (changedModules === undefined) return 'The code of this feature changed. The map does not tell which files.';
  if (changedModules.length === 0) return 'The code of this feature changed. No file of it is different now.';
  return `The code of this feature changed in ${countItems(changedModules.length, 'file')} since your last view.`;
}

/** The line of a group: the commit of the last view and the commit of the map. */
export function describeChangeRange({ changedSince, problem }: FeatureChangeGroup, commit: string): string | undefined {
  if (changedSince === undefined || problem !== undefined) return undefined;
  return `Since your last view at commit ${shortenCommit(changedSince)}. The map is at ${shortenCommit(commit)}.`;
}

/**
 * Why each file of a group shows only its last commit (fix of S50), and what the user can do: after «Mark as
 * viewed», the panel shows all of the next changes.
 */
export function describeChangesProblem({ changedSince, problem }: FeatureChangeGroup): string | undefined {
  const next =
    'Each file shows its last commit. Mark the feature as viewed: then the panel shows all of the next changes.';
  if (problem === 'last-view-unknown') return `The map does not know the commit of your last view. ${next}`;
  if (problem === 'commit-unknown') {
    return `Git does not have commit ${shortenCommit(changedSince ?? '')} of your last view. ${next}`;
  }
  return undefined;
}

/** «Last commit of the file: e45559b · stage(S50b): Show the changed lines…» (fix of S50). */
export function describeLastChange({ lastChange }: Pick<FileChange, 'lastChange'>): string | undefined {
  if (!lastChange) return undefined;
  return `Last commit of the file: ${shortenCommit(lastChange.commit)} · ${lastChange.subject}`;
}

/** The name of a changed function: «App()», or «the code at the top of the file» for the top-level code. */
export function describeFunctionName({ file, name }: Pick<FunctionChange, 'file' | 'name'>): string {
  return name === file ? 'the code at the top of the file' : `${name}()`;
}

/**
 * The block «Changed modules» (S53): each changed file with its changed functions, in the order of the groups,
 * and the name of the feature of each function.
 */
export function listChangedModules(
  groups: readonly FeatureChangeGroup[],
): { file: string; functions: { name: string; featureName: string }[] }[] {
  const modules = new Map<string, { name: string; featureName: string }[]>();
  const addFunction = (file: string, name: string, featureName: string): void => {
    const functions = modules.get(file) ?? [];
    if (name && !functions.some((item) => item.name === name)) functions.push({ name, featureName });
    modules.set(file, functions);
  };
  for (const group of groups) {
    for (const change of group.functions) addFunction(change.file, describeFunctionName(change), group.featureName);
    for (const change of group.files) addFunction(change.file, '', group.featureName);
  }
  return [...modules].map(([file, functions]) => ({ file, functions }));
}

/** «+12 −3», and the text for a screen reader: «12 lines added, 3 lines removed». */
export function describeLineCounts({ addedLineCount, removedLineCount }: NonNullable<FileChange['diff']>): {
  text: string;
  label: string;
} {
  const lines = (count: number) => countItems(count, 'line');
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

/** The number of the lines of all of the parts. */
export function countDiffLines(parts: readonly DiffPart[]): number {
  return parts.reduce((count, part) => count + part.lines.length, 0);
}

/** A line of a part with its numbers, as an editor shows them: the line at the last view and the line now. */
export interface NumberedDiffLine {
  /** Different for each line of a part. */
  key: string;
  line: DiffLine;
  /** Absent for an added line. */
  oldNumber?: number;
  /** Absent for a removed line. */
  newNumber?: number;
}

/**
 * The lines of a part with their numbers (S53). An added line moves only the new line, a removed line only the
 * old line: two lines of a part never have the same key.
 */
export function numberDiffLines({ oldLine, newLine, lines }: DiffPart): NumberedDiffLine[] {
  let oldNumber = oldLine;
  let newNumber = newLine;
  return lines.map((line) => {
    const numbered: NumberedDiffLine = {
      key: `${oldNumber}-${newNumber}`,
      line,
      ...(line.kind !== 'added' && { oldNumber }),
      ...(line.kind !== 'removed' && { newNumber }),
    };
    if (line.kind !== 'added') oldNumber += 1;
    if (line.kind !== 'removed') newNumber += 1;
    return numbered;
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

/** The language of the highlight for a file: TypeScript, TSX, JavaScript or JSX. */
export function findCodeLanguage(file: string): 'typescript' | 'tsx' | 'javascript' | 'jsx' {
  if (/\.tsx$/.test(file)) return 'tsx';
  if (/\.[cm]?ts$/.test(file)) return 'typescript';
  if (/\.jsx$/.test(file)) return 'jsx';
  return 'javascript';
}

/** «1 file», «6 files», «2 new files», «1 changed file», «3 lines». */
function countItems(count: number, noun: string, kind?: string): string {
  return `${count} ${kind ? `${kind} ` : ''}${noun}${count === 1 ? '' : 's'}`;
}

/** The first 7 characters of a commit id, as git shows them. */
function shortenCommit(commit: string): string {
  return commit.slice(0, 7);
}
