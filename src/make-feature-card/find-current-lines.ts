import type { CodeMap } from '../code-map-contract/code-map-schema.ts';
import { CommitIdSchema } from '../code-map-contract/feature-changes-schema.ts';
import { listFunctionsByFile, toFunctionKey } from '../code-map-contract/find-function-at-line.ts';
import { type DiffPartsReader, shiftFunctionRanges } from '../code-map-contract/shift-function-ranges.ts';
import type { CardFunction, FeatureCard } from './collect-feature-card.ts';

// The current lines of the functions of the card (S62b): the map tells the lines at the commit of the map, and an
// uncommitted edit moves them. The entry point gives the reader of git: this feature reads only the map.

/**
 * The lines of a function in the working tree. `isFirstLineChanged`: an edit removed the first line of the function
 * and added no line in its place (`shiftFunctionRanges` gives no current range). The body can still be in the file.
 */
export type FunctionLines = { line: number; endLine: number } | { isFirstLineChanged: true };

/** Where the lines of the card come from. */
export type CurrentLines =
  /** The lines in the working tree, by the key of each function (`toFunctionKey` of its lines in the map). */
  | { place: 'working-tree'; linesByKey: ReadonlyMap<string, FunctionLines> }
  /** The lines of the map: git cannot read the diff of a file of the card from the commit of the map. */
  | { place: 'map-commit'; commit: string }
  /** The lines of the map: the commit of the map is not a full commit id. The card does not show it. */
  | { place: 'map-unknown-commit' };

/** The stored map: the code that calls it reads `.antatlas/map.json`. */
export type CurrentLinesMap = Pick<CodeMap, 'root' | 'unreached'> & { commit: string };

/**
 * The current lines of the functions of the card: the own functions, the functions of other features that they call
 * and the callers (not the top-level code of a file). It reads git one time for each file of these functions, in the order of the card. When git
 * cannot read one file, the whole card has the lines of the map: one card does not mix two commits. A function that
 * the map has without `endLine` (a map from before S52) has no current lines: the card shows its lines of the map.
 */
export function findCurrentLines(
  map: CurrentLinesMap,
  card: FeatureCard,
  readDiffParts: DiffPartsReader,
): CurrentLines {
  // The map is a file of the repo: only a commit id goes to git (qa of S59).
  if (!CommitIdSchema.safeParse(map.commit).success) return { place: 'map-unknown-commit' };
  const cardFunctions = listCardFunctions(card);
  const cardKeys = new Set(cardFunctions.map(toFunctionKey));
  const functionsByFile = listFunctionsByFile(map);
  const linesByKey = new Map<string, FunctionLines>();
  for (const file of new Set(cardFunctions.map(({ file }) => file))) {
    const nodes = (functionsByFile.get(file) ?? []).filter((node) => cardKeys.has(toFunctionKey(node)));
    if (nodes.length === 0) continue;
    const parts = readDiffParts(map.commit, file);
    if (parts === undefined) return { place: 'map-commit', commit: map.commit };
    for (const { node, current } of shiftFunctionRanges(nodes, parts)) {
      linesByKey.set(toFunctionKey(node), current ?? { isFirstLineChanged: true });
    }
  }
  return { place: 'working-tree', linesByKey };
}

/**
 * The functions of the card with lines: the own functions, the functions of other features that they call (S68a) and
 * the callers that are functions. The card tells the shared code by file, without lines (S68a).
 */
function listCardFunctions(card: FeatureCard): CardFunction[] {
  return [
    ...card.ownFunctions,
    ...card.calledFeatures.map(({ calledFunction }) => calledFunction),
    ...card.callers.filter(({ caller }) => !caller.isTopLevelCode).map(({ caller }) => caller),
  ];
}
