import { describe, expect, it } from 'vitest';
import { listFeatureStations } from '../src/show-code-map/web-page/map-view/layout-metro-map.ts';
import type { FeatureListItem } from '../src/show-code-map/web-page/map-view/list-features.ts';
import {
  findColumnWidth,
  findRowLevel,
  listMetroRows,
  type MetroRow,
} from '../src/show-code-map/web-page/map-view/list-metro-rows.ts';

const feature = (id: string, parent?: string): FeatureListItem => ({
  id,
  name: id,
  source: 'file',
  nodes: [id],
  modules: ['a.js'],
  namePath: [id],
  nodeName: id,
  location: 'a.js:1',
  ...(parent === undefined ? {} : { parent }),
});

// Reports
// Account → Log in → Google, Apple
//         → Log out
// Health
const features = [
  feature('Reports'),
  feature('Account'),
  feature('Log in', 'Account'),
  feature('Google', 'Log in'),
  feature('Apple', 'Log in'),
  feature('Log out', 'Account'),
  feature('Health'),
];
/** The rows of the features as «Feature tree» gives them: the tree of their stations. */
const listFeatureRows = (items: readonly FeatureListItem[], expandedIds: ReadonlySet<string>) =>
  listMetroRows(listFeatureStations(items), expandedIds);
const listAllRows = (expandedIds: string[]): MetroRow[] =>
  listFeatureRows(features, new Set(expandedIds)).flatMap((line) => line.rows);
const formatPipes = ({ pipes }: MetroRow): string[] =>
  pipes.map((pipe) => `${pipe.column}${pipe.hasTop ? ' top' : ''}${pipe.hasBottom ? ' bottom' : ''}`);

describe('the rows of the metro map on a narrow screen', () => {
  it('shows the lines first, then the line of the features without actions', () => {
    const lines = listFeatureRows(features, new Set(['Account']));
    expect(lines.map(({ line, rows }) => `${line}: ${rows.map((row) => row.station.item.name).join(', ')}`)).toEqual([
      '1: Account, Log in, Log out',
      'app: Reports, Health',
    ]);
    expect(lines[0]?.rows.map((row) => row.data.kind)).toEqual(['head', 'interchange', 'station']);
  });

  it('shows the actions of an open feature only, one column more to the right for each branch', () => {
    expect(listAllRows([]).map((row) => row.station.item.name)).toEqual(['Account', 'Reports', 'Health']);
    expect(listAllRows(['Account', 'Log in']).map((row) => `${row.column} ${row.station.item.name}`)).toEqual([
      '0 Account',
      '0 Log in',
      '1 Google',
      '1 Apple',
      '0 Log out',
      '0 Reports',
      '0 Health',
    ]);
  });

  it('draws the pipe of a line past an open branch, and stops it at the last station', () => {
    const rows = listAllRows(['Account', 'Log in']);
    expect(rows.slice(0, 5).map(formatPipes)).toEqual([
      ['0 bottom'],
      ['0 top bottom'],
      ['0 top bottom', '1 bottom'],
      ['0 top bottom', '1 top'],
      ['0 top'],
    ]);
    // The first station of a branch gets its pipe from the column at the left.
    expect(rows.filter((row) => row.isBranchStart).map((row) => row.station.item.name)).toEqual(['Google']);
    // The line without a number starts at its first station and stops at its last one.
    expect(rows.slice(5).map(formatPipes)).toEqual([['0 bottom'], ['0 top']]);
  });

  it('tells the level of a row in the tree of the features', () => {
    expect(listAllRows(['Account', 'Log in']).map((row) => `${findRowLevel(row)} ${row.station.item.name}`)).toEqual([
      '1 Account',
      '2 Log in',
      '3 Google',
      '3 Apple',
      '2 Log out',
      '1 Reports',
      '1 Health',
    ]);
  });

  it('gives a deep branch less indent: the columns take 120 px, at most', () => {
    const chain = Array.from({ length: 14 }, (_, index) =>
      feature(`f${index}`, index === 0 ? undefined : `f${index - 1}`),
    );
    const open = new Set(chain.map((item) => item.id));
    expect(findColumnWidth(listFeatureRows(features, new Set(['Account', 'Log in'])))).toBe(20);
    // 14 levels: the last column is 12.
    expect(findColumnWidth(listFeatureRows(chain, open))).toBe(10);
  });

  it('draws the pipe of the last interchange down to its branch, and not past it', () => {
    const last = [feature('Account'), feature('Log in', 'Account'), feature('Google', 'Log in')];
    const rows = listFeatureRows(last, new Set(['Account', 'Log in'])).flatMap((line) => line.rows);
    expect(rows.map(formatPipes)).toEqual([['0 bottom'], ['0 top bottom'], ['1']]);
  });
});
