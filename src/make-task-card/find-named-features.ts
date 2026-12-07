import type { CodeMap } from '../code-map-contract/code-map-schema.ts';
import { indexNodes } from '../code-map-contract/find-feature-branch.ts';
import { isFunctionWithCode } from '../code-map-contract/find-features-to-split.ts';
import { findNodeFeatures } from '../code-map-contract/find-node-features.ts';

// The features that the text of a task names (S68b), without a language model: the name of a function of the map,
// the path of a file of the map, or the name or the id of a feature. A name of the code is exact. A plain word, for
// example `run` or `Visit`, is not a name of the code: it is a word of the text too.

/** The largest number of the features of a task card. */
export const MAX_TASK_FEATURES = 3;

/** The parts of the map that the search reads. */
export type NamedFeaturesMap = Pick<CodeMap, 'root' | 'features'>;

/** A feature that the text names, and the position of the name in the text. */
interface NameMatch {
  position: number;
  featureIds: readonly string[];
}

/** A letter, a digit or `_`: a name of a feature in the text has none of these just before it and just after it. */
const WORD_CHARACTER = /[\p{L}\p{N}_]/u;
/** The characters around a word of the text that are not a part of the name: quotes, brackets and punctuation. */
const WORD_EDGES = /^[`'"«»“”‘’(<[{]+|[`'"«»“”‘’)>\]},;:!?.]+$/gu;

/**
 * The ids of the features that the text names, at most 3, in the order of the names in the text. A function name
 * gives the feature of the function (a function in no feature: the features of its file); a file path gives the features with own functions in the file, in the order of
 * the map; a feature name (any case) or a feature id gives that feature.
 */
export function findNamedFeatures(map: NamedFeaturesMap, prompt: string): string[] {
  const { featuresByFunction, featuresByFile } = indexFunctionFeatures(map);
  const featureIds = new Set(map.features.map(({ id }) => id));
  const files = [...featuresByFile.keys()];
  const matches: NameMatch[] = [];
  for (const match of prompt.matchAll(/\S+/g)) {
    const word = trimWord(match[0]);
    if (word === '') continue;
    const position = match.index;
    if (featureIds.has(word)) matches.push({ position, featureIds: [word] });
    const functionFeatures = featuresByFunction.get(word.replace(/\(\)?$/, ''));
    if (functionFeatures) matches.push({ position, featureIds: functionFeatures });
    for (const file of findNamedFiles(files, word)) {
      matches.push({ position, featureIds: featuresByFile.get(file) ?? [] });
    }
  }
  const lowerPrompt = prompt.toLowerCase();
  for (const { id, name } of map.features) {
    const position = findWholePhrase(lowerPrompt, name.toLowerCase());
    if (position !== undefined) matches.push({ position, featureIds: [id] });
  }
  // A stable sort: the features of one name keep the order of the map.
  matches.sort((first, second) => first.position - second.position);
  const found = new Set<string>();
  for (const id of matches.flatMap((match) => match.featureIds)) {
    if (found.size === MAX_TASK_FEATURES) break;
    found.add(id);
  }
  return [...found];
}

/** The word without the quotes, the brackets and the punctuation around it. */
function trimWord(word: string): string {
  return word.replace(WORD_EDGES, '');
}

/**
 * True for a name that is not a plain word: it has a capital letter after its first letter, a digit, `_`, `$` or
 * `.`, for example `makeRepoCard`, `TypeScriptCallGraph.findCallees` or `run_hook`.
 */
function isCodeName(name: string): boolean {
  return !/^[A-Za-z][a-z]*$/.test(name);
}

/** The features of the own functions (`findNodeFeatures`) by the name of the function and by its file. */
function indexFunctionFeatures(map: NamedFeaturesMap) {
  const index = indexNodes(map.root);
  const featureByNode = findNodeFeatures(index, map.features);
  const featuresByFunction = new Map<string, string[]>();
  const featuresByFile = new Map<string, string[]>();
  const add = (byKey: Map<string, string[]>, key: string, featureId: string) => {
    const ids = byKey.get(key) ?? [];
    if (!ids.includes(featureId)) ids.push(featureId);
    byKey.set(key, ids);
  };
  const functions = [...index.nodeById.values()].filter(isFunctionWithCode);
  for (const node of functions) {
    const featureId = featureByNode.get(node.id);
    if (featureId !== undefined) add(featuresByFile, node.file, featureId);
  }
  for (const node of functions) {
    // A function in no feature, for example a function that the entry file calls: the features of its file.
    const featureId = featureByNode.get(node.id);
    const featureIds = featureId === undefined ? (featuresByFile.get(node.file) ?? []) : [featureId];
    // A method has the name `Class.method`: the text can name the method only.
    const methodName = node.name.split('.').at(-1) ?? node.name;
    for (const name of new Set([node.name, methodName])) {
      if (isCodeName(name)) for (const id of featureIds) add(featuresByFunction, name, id);
    }
  }
  return { featuresByFunction, featuresByFile };
}

/**
 * The files of the map that the word names: the path from the repo root, or the end of a path after a `/` (for
 * example `make-repo-card.ts`). A word without `.` or `/` names no file. A `:line` after the path stays out.
 */
function findNamedFiles(files: readonly string[], word: string): string[] {
  const path = word.replace(/^\.\//, '').replace(/:\d+(?:-\d+)?$/, '');
  if (!/[./]/.test(path) || path.endsWith('/')) return [];
  return files.filter((file) => file === path || file.endsWith(`/${path}`));
}

/** The position of the phrase in the text, with no letter or digit just before it and just after it. */
function findWholePhrase(text: string, phrase: string): number | undefined {
  for (let position = text.indexOf(phrase); position !== -1; position = text.indexOf(phrase, position + 1)) {
    const before = text[position - 1] ?? '';
    const after = text[position + phrase.length] ?? '';
    if (!WORD_CHARACTER.test(before) && !WORD_CHARACTER.test(after)) return position;
  }
  return undefined;
}
