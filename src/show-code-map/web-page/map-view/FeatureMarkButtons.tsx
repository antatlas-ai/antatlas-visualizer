import { countMarks, type FeatureMark } from './group-features.ts';
import type { FeatureListItem } from './list-features.ts';

interface Props {
  features: readonly FeatureListItem[];
  /** A click on a count: the page opens the search with only the features with this mark. */
  onMarkSelect: (mark: FeatureMark) => void;
}

const MARK_SIGNS: Record<FeatureMark, string> = { new: '●', changed: '●', edited: '✎' };

const MARK_ORDER: readonly FeatureMark[] = ['new', 'changed', 'edited'];

// The counts of the marked features in the header: «● 1 new», «● 2 changed», «✎ 5 edited» (S29a).
// Each count is a button: the user finds the marked features without a search.
export function FeatureMarkButtons({ features, onMarkSelect }: Props) {
  const marks = countMarks(features);
  if (!marks) return null;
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
    </div>
  );
}
