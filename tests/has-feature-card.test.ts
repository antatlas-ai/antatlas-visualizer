import { describe, expect, it } from 'vitest';
import { type CardContext, type FeatureCard, formatFeatureCard } from '../src/make-feature-card/index.ts';
import { hasFeatureCard } from '../src/measure-agent-work/has-feature-card.ts';

// The card of a feature in the prompt of a task (S62e). The meter keeps its own copy of the mark of the card: the
// first case gives it the real output of `formatFeatureCard`, so a change of the first lines of the card fails it.

const CARD: FeatureCard = {
  id: 'n1',
  name: 'Agent work meter',
  path: ['CLI', 'Agent work meter'],
  description: 'Measures the work of the agent.',
  ownFunctions: [{ name: 'countTaskWork', file: 'src/count-task-work.ts', line: 5, endLine: 15 }],
  subFeatures: [],
  files: { ownFiles: ['src/count-task-work.ts'], usedFiles: [] },
  calledFeatures: [],
  callers: [],
  sharedCode: [],
  tests: [],
};
const IN_WORKING_TREE: CardContext = {
  currentLines: { place: 'working-tree', linesByKey: new Map() },
  testCommand: undefined,
  uncommittedFiles: [],
  lastCommits: [],
};
const CARD_TEXT = formatFeatureCard(CARD, IN_WORKING_TREE);

describe('hasFeatureCard', () => {
  it('finds the card that formatFeatureCard gives', () => {
    expect(hasFeatureCard(CARD_TEXT)).toBe(true);
  });

  it('finds the card inside the text of a task, also with Windows line ends', () => {
    expect(hasFeatureCard(`Fix the median of the report.\n\n${CARD_TEXT}\n\nThen run the tests.`)).toBe(true);
    expect(hasFeatureCard(`Fix it.\r\n${CARD_TEXT.split('\n').join('\r\n')}`)).toBe(true);
  });

  it('does not count the mark without the line Path: after it', () => {
    expect(hasFeatureCard('AntAtlas card of the feature «Agent work meter»')).toBe(false);
    expect(hasFeatureCard('AntAtlas card of the feature «Agent work meter»\n\nPath: CLI')).toBe(false);
  });

  it('does not count a text that names the mark in quotes', () => {
    expect(
      hasFeatureCard('Change the first line `AntAtlas card of the feature «<name>»` of the card.\nPath: CLI'),
    ).toBe(false);
  });
});
