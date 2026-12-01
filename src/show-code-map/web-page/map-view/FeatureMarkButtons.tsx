import { countMarks, type FeatureMark } from './group-features.ts';
import type { FeatureListItem } from './list-features.ts';
import type { ReviewRequest } from './request-feature-review.ts';

interface Props {
  features: readonly FeatureListItem[];
  /** A click on a count: the page opens the search with only the features with this mark. */
  onMarkSelect: (mark: FeatureMark) => void;
  /** A click on «Mark all as viewed»: the server removes the marks of all of the features (S33). */
  onAllFeaturesReview: () => void;
  /** The review that the server does now: each review button waits for it. */
  reviewRequest: ReviewRequest | undefined;
}

const MARK_SIGNS: Record<FeatureMark, string> = { new: '●', changed: '●', edited: '✎' };

const MARK_ORDER: readonly FeatureMark[] = ['new', 'changed', 'edited'];

// The counts of the marked features in the header: «● 1 new», «● 2 changed», «✎ 5 edited» (S29a).
// Each count is a button: the user finds the marked features without a search. «Mark all as
// viewed» removes the marks «new» and «changed» in one click (S33). «✎ edited» is a live mark of
// the uncommitted files: a review does not remove it.
export function FeatureMarkButtons({ features, onMarkSelect, onAllFeaturesReview, reviewRequest }: Props) {
  const marks = countMarks(features);
  if (!marks) return null;
  const reviewCount = marks.new + marks.changed;
  return (
    <div className="feature-marks">
      {MARK_ORDER.filter((mark) => marks[mark] > 0).map((mark) => (
        <button
          key={mark}
          type="button"
          className={`page-button feature-marks__button change-mark--${mark}`}
          title={`Show the ${mark} features`}
          onClick={() => onMarkSelect(mark)}
        >
          {MARK_SIGNS[mark]} {marks[mark]} {mark}
        </button>
      ))}
      {reviewCount > 0 && (
        <button
          type="button"
          className="page-button feature-marks__review-all"
          title={`Remove the marks «new» and «changed» from ${reviewCount} ${reviewCount === 1 ? 'feature' : 'features'}`}
          onClick={onAllFeaturesReview}
          disabled={reviewRequest !== undefined}
        >
          {reviewRequest === 'all' ? 'Saving…' : '✓ Mark all as viewed'}
        </button>
      )}
    </div>
  );
}
