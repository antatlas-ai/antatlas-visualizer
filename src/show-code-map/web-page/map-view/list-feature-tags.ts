import { formatTests, TEST_SIGN } from './add-feature-tests.ts';
import type { MarkedItem } from './list-features.ts';

// The words of a feature on a station of «Feature tree», in its list and in its tooltip (S29b, S37a, S55): the marks
// as tags, the first sentence of the description and the number of the actions.

/** The padding and the border of a tag, in px. */
const TAG_EDGE_WIDTH = 14;

/** A mark of a feature as a word: the sign, the word and the class of its color. */
export interface FeatureTag {
  sign: string;
  word: string;
  className: string;
}

/**
 * The marks of a feature as tags: new, changed, edited, an old description, and the number of its tests (S49). The
 * number counts the features below it, thus an open group and a closed group show the same number.
 */
export function listFeatureTags(feature: MarkedItem | undefined): FeatureTag[] {
  if (!feature) return [];
  const tags: FeatureTag[] = [];
  if (feature.change === 'new') tags.push({ sign: '●', word: 'New', className: 'change-mark--new' });
  if (feature.change === 'changed') tags.push({ sign: '●', word: 'Changed', className: 'change-mark--changed' });
  if (feature.editedFiles) tags.push({ sign: '✎', word: 'Edited', className: 'change-mark--edited' });
  if (feature.isStale) tags.push({ sign: '⚠', word: 'Old description', className: 'feature-tag--stale' });
  if (feature.testCount) {
    tags.push({ sign: TEST_SIGN, word: formatTests(feature.testCount), className: 'feature-tag--tests' });
  }
  return tags;
}

/** The width of a tag in px: its sign and its word, its padding and its border. */
export function measureTagWidth(tag: FeatureTag, characterWidth: number): number {
  return `${tag.sign} ${tag.word}`.length * characterWidth + TAG_EDGE_WIDTH;
}

/** The words of the actions of a feature: «4 actions». «Code calls» gives the word `call`: «4 calls» (S71b). */
export function formatActionCount(count: number, word = 'action'): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
