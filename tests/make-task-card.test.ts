import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import type { LanguageModel, LanguageModelRequest } from '../src/language-model/language-model.ts';
import { makeFeatureCard } from '../src/make-feature-card/index.ts';
import { makeTaskCard, selectTaskFeatures } from '../src/make-task-card/index.ts';
import { PROMPT_SUBMIT_PAYLOAD } from './support/claude-code-hook-payloads.ts';
import { findFeatureId, makeTaskCardReaders, makeTaskMap } from './support/task-card-map.ts';

// The card of a task (S68b): the head, then the card of each feature, at most 8,192 bytes. A longer text cuts the
// third card first, then the second, then the first.

const measureBytes = (text: string) => new TextEncoder().encode(text).length;

describe('makeTaskCard', () => {
  it('gives the head and the card of one feature', () => {
    const map = makeTaskMap();
    const build = findFeatureId(map, 'Build the map');
    const readers = makeTaskCardReaders();
    const text = makeTaskCard({ map, selection: { featureIds: [build], way: 'name' }, readers });
    expect(text).toBe(
      [
        'AntAtlas card of the task',
        'Map: abcdef0 of main · lines in the working tree',
        'Features 1 (a name in the prompt)',
        '',
        makeFeatureCard(map, build, readers),
      ].join('\n'),
    );
  });

  it('gives the cards of 3 features in the order of the selection, and skips an unknown id', () => {
    const map = makeTaskMap();
    const ids = ['Show the page', 'Command line', 'Build the map'].map((name) => findFeatureId(map, name));
    const readers = makeTaskCardReaders();
    const text = makeTaskCard({ map, selection: { featureIds: [...ids, 'n999'], way: 'model' }, readers });
    const [head, ...cards] = text.split('\n\n');
    expect(head?.split('\n').at(-1)).toBe('Features 3 (the model)');
    expect(cards).toEqual(ids.map((id) => makeFeatureCard(map, id, readers)));
  });

  /** The full cards (each one alone) and the cards of the task, with `ownFunctionCount` more functions in each feature. */
  function makeCards(ownFunctionCount: number) {
    const map = makeTaskMap(ownFunctionCount);
    const ids = ['Command line', 'Build the map', 'Show the page'].map((name) => findFeatureId(map, name));
    const readers = makeTaskCardReaders();
    const fullCards = ids.map((id) => makeFeatureCard(map, id, readers) ?? '');
    const text = makeTaskCard({ map, selection: { featureIds: ids, way: 'model' }, readers });
    const cards = text.split('\n\n').slice(1);
    expect(measureBytes(text)).toBeLessThanOrEqual(8192);
    expect(cards.map((card) => card.split('\n')[0])).toEqual([
      'AntAtlas card of the feature «Command line»',
      'AntAtlas card of the feature «Build the map»',
      'AntAtlas card of the feature «Show the page»',
    ]);
    return { fullCards, cards };
  }

  it('keeps the text in 8,192 bytes: it cuts only the third card when that is sufficient', () => {
    // With 60 more functions, 2 full cards fit, 3 full cards do not.
    const { fullCards, cards } = makeCards(60);
    expect(measureBytes(fullCards.slice(0, 2).join('\n\n'))).toBeLessThan(8000);
    expect(measureBytes(fullCards.join('\n\n'))).toBeGreaterThan(8192);
    expect(cards.slice(0, 2)).toEqual(fullCards.slice(0, 2));
    expect(measureBytes(cards[2] ?? '')).toBeLessThan(measureBytes(fullCards[2] ?? ''));
  });

  it('cuts the third card to 512 bytes, then the second card', () => {
    // With 100 more functions, 2 full cards do not fit.
    const { fullCards, cards } = makeCards(100);
    expect(measureBytes(fullCards.slice(0, 2).join('\n\n'))).toBeGreaterThan(8192);
    expect(cards[0]).toBe(fullCards[0]);
    expect(measureBytes(cards[1] ?? '')).toBeLessThan(measureBytes(fullCards[1] ?? ''));
    expect(measureBytes(cards[2] ?? '')).toBeLessThanOrEqual(512);
  });

  it('cuts the first card too when the first card and two small cards do not fit', () => {
    // With 140 more functions, a full card has more than 7,100 bytes.
    const { fullCards, cards } = makeCards(140);
    expect(measureBytes(fullCards[0] ?? '')).toBeGreaterThan(8192 - 2 * 512 - 100);
    expect(measureBytes(cards[0] ?? '')).toBeLessThan(measureBytes(fullCards[0] ?? ''));
    expect(
      cards
        .slice(1)
        .map(measureBytes)
        .every((size) => size <= 512),
    ).toBe(true);
  });

  it('gives one line for a card that the context already has with the same text (S68c)', () => {
    const map = makeTaskMap();
    const ids = ['Command line', 'Build the map'].map((name) => findFeatureId(map, name));
    const readers = makeTaskCardReaders();
    const selection = { featureIds: ids, way: 'model' as const };
    const first = makeTaskCard({ map, selection, readers, earlierContexts: [] });
    const second = makeTaskCard({ map, selection, readers, earlierContexts: ['other text', first] });
    expect(second.split('\n\n').slice(1)).toEqual([
      'Command line: the card is above, with no change',
      'Build the map: the card is above, with no change',
    ]);
    // Only the card of «Build the map» is above: the card of «Command line» goes again in full.
    const buildCard = makeFeatureCard(map, ids[1] ?? '', readers) ?? '';
    const third = makeTaskCard({ map, selection, readers, earlierContexts: [buildCard] });
    expect(third.split('\n\n').slice(1)).toEqual([
      makeFeatureCard(map, ids[0] ?? '', readers),
      'Build the map: the card is above, with no change',
    ]);
  });

  it('gives the full card again when its text changed', () => {
    const map = makeTaskMap();
    const build = findFeatureId(map, 'Build the map');
    const selection = { featureIds: [build], way: 'name' as const };
    const first = makeTaskCard({ map, selection, readers: makeTaskCardReaders(), earlierContexts: [] });
    const changedReaders = {
      ...makeTaskCardReaders(),
      readLastCommits: () => [{ commit: '1234567', date: '2026-12-07', subject: 'Change the build' }],
    };
    const second = makeTaskCard({ map, selection, readers: changedReaders, earlierContexts: [first] });
    expect(second).not.toContain('the card is above');
    expect(second).not.toBe(first);
  });

  it('gives a card in English for a task in Russian, and does not quote the prompt (S68c)', async () => {
    const map = makeTaskMap();
    const build = findFeatureId(map, 'Build the map');
    const model: LanguageModel = {
      modelName: 'fake',
      async ask<T>(request: LanguageModelRequest<T>): Promise<T> {
        return (request.schema as z.ZodType<T>).parse({ featureIds: [build] });
      },
    };
    const prompt = PROMPT_SUBMIT_PAYLOAD.prompt;
    const selection = await selectTaskFeatures({ map, prompt, model });
    if ('reason' in selection) throw new Error(selection.reason);
    const text = makeTaskCard({ map, selection, readers: makeTaskCardReaders() });
    expect(text).toContain('AntAtlas card of the feature «Build the map»');
    expect(text).not.toMatch(/\p{Script=Cyrillic}/u);
  });

  it('tells a map without a branch', () => {
    const { branch: _, ...map } = makeTaskMap();
    const text = makeTaskCard({ map, selection: { featureIds: [], way: 'name' }, readers: makeTaskCardReaders() });
    expect(text).toBe(
      [
        'AntAtlas card of the task',
        'Map: abcdef0 of (no branch) · lines in the working tree',
        'Features 0 (a name in the prompt)',
      ].join('\n'),
    );
  });
});
