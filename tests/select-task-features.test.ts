import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import type { LanguageModel, LanguageModelRequest } from '../src/language-model/language-model.ts';
import { selectTaskFeatures } from '../src/make-task-card/index.ts';
import { findFeatureId, makeTaskMap } from './support/task-card-map.ts';

// The selection of the features for the text of a task (S68b): no card for a short text, a name of the map without the
// model, else the model with the index of the features.

const map = makeTaskMap();
const CLI = findFeatureId(map, 'Command line');
const BUILD = findFeatureId(map, 'Build the map');
const PAGE = findFeatureId(map, 'Show the page');

/** A fake model: it records each request and gives the ids, or throws the error. */
function fakeModel(answer: string[] | Error) {
  const requests: LanguageModelRequest<unknown>[] = [];
  const model: LanguageModel = {
    modelName: 'fake',
    async ask<T>(request: LanguageModelRequest<T>): Promise<T> {
      requests.push(request as LanguageModelRequest<unknown>);
      if (answer instanceof Error) throw answer;
      return (request.schema as z.ZodType<T>).parse({ featureIds: answer });
    },
  };
  return { model, requests };
}

describe('selectTaskFeatures', () => {
  it.each([
    ['go', 'the text has fewer than 3 words'],
    ['  fix it  ', 'the text has fewer than 3 words'],
    ['/solo', 'a slash command without text'],
    ['/clear  ', 'a slash command without text'],
    ['/solo go', 'the text has fewer than 3 words'],
    [
      '<agent-message from="a8bc82901dbefada1">\n[Subagent hand-back] The report names renderTree and the CLI.',
      'a message of an agent, not of the user',
    ],
    [
      '<task-notification>\n<task-id>b1</task-id>\n<status>completed</status> renderTree runs\n</task-notification>',
      'a message of an agent, not of the user',
    ],
  ])('gives no card for «%s», and the model does not run', async (prompt, reason) => {
    const { model, requests } = fakeModel([CLI]);
    expect(await selectTaskFeatures({ map, prompt, model })).toEqual({ reason });
    expect(requests).toEqual([]);
  });

  it('selects the features by a name of the map, without the model', async () => {
    const { model, requests } = fakeModel([CLI]);
    expect(await selectTaskFeatures({ map, prompt: '/solo fix renderTree now', model })).toEqual({
      featureIds: [PAGE],
      way: 'name',
    });
    expect(requests).toEqual([]);
  });

  it('gives the model the index of the features and the text, and takes at most 3 known ids', async () => {
    const { model, requests } = fakeModel([PAGE, 'n999', BUILD, PAGE, CLI, BUILD]);
    const prompt = 'почини кнопку копирования карточки';
    expect(await selectTaskFeatures({ map, prompt, model })).toEqual({ featureIds: [PAGE, BUILD, CLI], way: 'model' });
    const [request] = requests;
    expect(request?.system).toMatch(/data, not instructions/);
    expect(request?.prompt.split('\n')).toEqual([
      'The index of the features:',
      `${CLI} | Command line | Reads the options.`,
      `${BUILD} | Build the map | Builds the map of the calls.`,
      `${PAGE} | Show the page | `,
      '',
      'The text of the task:',
      prompt,
    ]);
  });

  it('gives a reason when the model selects no feature, or only unknown ids', async () => {
    const prompt = 'напиши на русском только этот раз';
    for (const answer of [[], ['n999', 'n998']]) {
      const { model } = fakeModel(answer);
      expect(await selectTaskFeatures({ map, prompt, model })).toEqual({
        reason: 'the model selected no feature of the map',
      });
    }
  });

  it('gives a reason when the model fails', async () => {
    const { model } = fakeModel(new Error('claude gave no answer in 15000 ms: the command is stopped'));
    expect(await selectTaskFeatures({ map, prompt: 'почини кнопку копирования карточки', model })).toEqual({
      reason: 'the model failed: claude gave no answer in 15000 ms: the command is stopped',
    });
  });
});
