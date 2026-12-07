import { describe, expect, it } from 'vitest';
import { findNamedFeatures } from '../src/make-task-card/index.ts';
import { findFeatureId, makeTaskMap } from './support/task-card-map.ts';

// The features that the text of a task names, without a model (S68b): a function, a file or a feature of the map.

const map = makeTaskMap();
const CLI = findFeatureId(map, 'Command line');
const BUILD = findFeatureId(map, 'Build the map');
const PAGE = findFeatureId(map, 'Show the page');

describe('findNamedFeatures', () => {
  it('gives the feature of a function with the exact name, also in quotes or with brackets', () => {
    expect(findNamedFeatures(map, 'почини readGraph в карте')).toEqual([BUILD]);
    expect(findNamedFeatures(map, 'fix `renderTree()` now')).toEqual([PAGE]);
    expect(findNamedFeatures(map, 'fix readgraph now')).toEqual([]);
  });

  it('finds a method by its full name and by its own name', () => {
    expect(findNamedFeatures(map, 'fix TreeWalker.walkTree now')).toEqual([BUILD]);
    expect(findNamedFeatures(map, 'fix walkTree now')).toEqual([BUILD]);
  });

  it('does not take a plain word for a function name', () => {
    expect(findNamedFeatures(map, 'run the tests and the App')).toEqual([]);
  });

  it('gives the features of the file of a function in no feature', () => {
    expect(findNamedFeatures(map, 'почини checkMapFile в карточке')).toEqual([BUILD]);
  });

  it('gives the features with own functions in a file: the full path, the end of the path, a path with a line', () => {
    expect(findNamedFeatures(map, 'look at src/page/render-tree.ts please')).toEqual([PAGE]);
    expect(findNamedFeatures(map, 'look at read-graph.ts please')).toEqual([BUILD]);
    expect(findNamedFeatures(map, 'see ./src/cli/run-cli.ts:12 for it')).toEqual([CLI]);
    expect(findNamedFeatures(map, 'see graph.ts or src/ for it')).toEqual([]);
  });

  it('gives a feature by its name in any case, as a whole phrase, and by its id', () => {
    expect(findNamedFeatures(map, 'почини «build the map» сейчас')).toEqual([BUILD]);
    expect(findNamedFeatures(map, 'fix the Command lines now')).toEqual([]);
    expect(findNamedFeatures(map, `fix ${PAGE} now`)).toEqual([PAGE]);
  });

  it('keeps the order of the names in the text, each feature one time, at most 3', () => {
    expect(findNamedFeatures(map, 'renderTree, then runCli, then buildMap and readGraph')).toEqual([PAGE, CLI, BUILD]);
    expect(findNamedFeatures(map, 'readGraph buildMap renderTree')).toEqual([BUILD, PAGE]);
  });

  it('gives no feature for a text without a name of the map', () => {
    expect(findNamedFeatures(map, 'почини кнопку копирования карточки')).toEqual([]);
  });
});
