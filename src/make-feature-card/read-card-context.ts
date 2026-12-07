import type { DiffPartsReader } from '../code-map-contract/shift-function-ranges.ts';
import type { FeatureCard } from './collect-feature-card.ts';
import { type CurrentLines, type CurrentLinesMap, findCurrentLines } from './find-current-lines.ts';

// The facts of the card that are not in the map (S68a): the current lines, the command of the tests, the uncommitted
// files of the feature and the last commits of its own files. The entry point gives the readers of git and of the
// package file: this feature reads only the map.

/** The number of the last commits on the card. */
const LAST_COMMIT_COUNT = 3;

/** A commit of the history: its short id, its date (`YYYY-MM-DD`) and its subject. */
export interface CardCommit {
  commit: string;
  date: string;
  subject: string;
}

/** The readers that the entry point gives to the card. */
export interface FeatureCardReaders {
  /** The parts of the diff of one file from the commit of the map to the working tree. */
  readDiffParts: DiffPartsReader;
  /** The last `count` commits of the files, the newest first. `undefined`: git cannot read the history. */
  readLastCommits: (files: readonly string[], count: number) => readonly CardCommit[] | undefined;
  /** The files with uncommitted changes, paths from the repo root. `undefined`: git cannot list them. */
  readUncommittedFiles: () => readonly string[] | undefined;
  /** The command that runs the test files with the test runner of the repo. `undefined`: no such command. */
  findTestCommand: (testFiles: readonly string[]) => string | undefined;
}

/** The facts of the card that the readers give. */
export interface CardContext {
  currentLines: CurrentLines;
  /** The command that runs the tests of the card. `undefined`: no command. */
  testCommand: string | undefined;
  /** The uncommitted files of the feature, in the order of git. `undefined`: git cannot list them. */
  uncommittedFiles: readonly string[] | undefined;
  /** The last commits of the files of the own functions. `undefined`: git cannot read the history. */
  lastCommits: readonly CardCommit[] | undefined;
}

/** The facts of the card from the readers. Each reader runs one time. */
export function readCardContext(map: CurrentLinesMap, card: FeatureCard, readers: FeatureCardReaders): CardContext {
  const featureFiles = new Set([...card.files.ownFiles, ...card.files.usedFiles]);
  const ownFunctionFiles = [...new Set(card.ownFunctions.map(({ file }) => file))];
  return {
    currentLines: findCurrentLines(map, card, readers.readDiffParts),
    testCommand: readers.findTestCommand(card.tests.map(({ file }) => file)),
    uncommittedFiles: readers.readUncommittedFiles()?.filter((file) => featureFiles.has(file)),
    lastCommits: ownFunctionFiles.length === 0 ? [] : readers.readLastCommits(ownFunctionFiles, LAST_COMMIT_COUNT),
  };
}
