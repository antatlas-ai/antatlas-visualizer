import { describe, expect, it } from 'vitest';
import { findFirstSentence } from '../src/code-map-contract/find-first-sentence.ts';
import {
  formatActionCount,
  listFeatureTags,
  measureTagWidth,
} from '../src/show-code-map/web-page/map-view/list-feature-tags.ts';
import type { FeatureListItem } from '../src/show-code-map/web-page/map-view/list-features.ts';

// The words of a feature on a station of «Feature tree», in its list and in its tooltip (S29b, S37a, S55).

const account = { id: 'r1', name: 'Account' } as FeatureListItem;

describe('the words of a feature', () => {
  it('gives the marks of a feature as tags', () => {
    expect(listFeatureTags({ ...account, change: 'changed', isStale: true })).toEqual([
      { sign: '●', word: 'Changed', className: 'change-mark--changed' },
      { sign: '⚠', word: 'Old description', className: 'feature-tag--stale' },
    ]);
    expect(listFeatureTags(account)).toEqual([]);
    expect(listFeatureTags(undefined)).toEqual([]);
  });

  it('gives a feature the tag of the number of its tests', () => {
    expect(listFeatureTags({ ...account, testCount: 4 })).toEqual([
      { sign: '☑︎', word: '4 tests', className: 'feature-tag--tests' },
    ]);
    expect(listFeatureTags({ ...account, testCount: 1 }).map((tag) => tag.word)).toEqual(['1 test']);
  });

  it('measures a tag with its padding and its border', () => {
    expect(measureTagWidth({ sign: '●', word: 'New', className: 'change-mark--new' }, 6)).toBe(5 * 6 + 14);
  });

  it('finds the first sentence of a description', () => {
    expect(findFirstSentence('The user signs in. Then the page opens.')).toBe('The user signs in.');
    expect(findFirstSentence('It sends v1.2 of the file? Yes.')).toBe('It sends v1.2 of the file?');
    expect(findFirstSentence('No full stop')).toBe('No full stop');
  });

  it('tells the number of the actions', () => {
    expect(formatActionCount(1)).toBe('1 action');
    expect(formatActionCount(4)).toBe('4 actions');
  });
});
