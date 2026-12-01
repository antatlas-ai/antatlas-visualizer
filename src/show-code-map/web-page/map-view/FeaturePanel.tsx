import { type FeatureListItem, formatFeaturePath } from './list-features.ts';

interface Props {
  /** The selected feature. `feature.modules` are the modules that it touches (from the map). */
  feature: FeatureListItem;
  /** The «Mark as viewed» button of a new or changed feature: the user reviewed it. */
  onReview: () => void;
  /** The «Close» button: the page clears the selected feature. */
  onClose: () => void;
  /** The «Show the code» button of the theme «Feature tree»: the page shows «Classic» with this feature (S29b). */
  onShowCode?: (() => void) | undefined;
  isReviewing: boolean;
  /** Why the mark of the feature stays after a click on «Mark as viewed». */
  reviewError?: string | undefined;
}

const CHANGE_TEXTS = {
  new: 'New feature: it is not in the earlier map.',
  changed: 'The code of this feature changed: a module of it changed in a new commit.',
} as const;

// The panel of the selected feature, in the corner of the map (at the bottom on a narrow screen):
// its name, what it does, the number of the files (the modules) that it touches, and the node at its
// top. A feature without a description tells the command that writes one, and an old description
// tells it too. A click on the number shows the list of the files. A new or changed feature has the
// «Mark as viewed» button: the user reviewed it. A feature whose modules have uncommitted changes
// lists the edited files: the map does not show these changes before the commit. «Close» and
// Escape close the panel (S29a).
export function FeaturePanel({ feature, onReview, onClose, onShowCode, isReviewing, reviewError }: Props) {
  const { modules } = feature;
  return (
    <section className="feature-panel" aria-label="The selected feature" aria-live="polite">
      <div className="feature-panel__header">
        <h2 className="feature-panel__name">{formatFeaturePath(feature)}</h2>
        <button type="button" className="page-button feature-panel__close" onClick={onClose}>
          Close
        </button>
      </div>
      {feature.change && (
        <div className={`feature-panel__change change-mark--${feature.change}`}>
          <span>● {CHANGE_TEXTS[feature.change]}</span>
          <button type="button" className="page-button" onClick={onReview} disabled={isReviewing}>
            {isReviewing ? 'Saving…' : 'Mark as viewed'}
          </button>
        </div>
      )}
      {reviewError !== undefined && <p className="feature-panel__review-error">{reviewError}</p>}
      {feature.editedFiles && (
        <div className="feature-panel__edited change-mark--edited">
          <span>✎ Edited now, not in a commit:</span>
          <ul>
            {feature.editedFiles.map((file) => (
              <li key={file}>{file}</li>
            ))}
          </ul>
        </div>
      )}
      {feature.isStale && (
        <p className="feature-panel__stale">
          ⚠ The description is older than the code: a module of this feature changed after it. Run{' '}
          <code>antatlas-viz name</code> to write a new one.
        </p>
      )}
      {feature.description ? (
        <p className="feature-panel__description">{feature.description}</p>
      ) : (
        <p className="feature-panel__description feature-panel__description--none">
          No description. Run <code>antatlas-viz name</code> to write one.
        </p>
      )}
      <details className="feature-panel__modules">
        <summary>
          {modules.length} {modules.length === 1 ? 'file' : 'files'}
        </summary>
        <ul>
          {modules.map((file) => (
            <li key={file}>{file}</li>
          ))}
        </ul>
      </details>
      {/* The name of a file node is its path. */}
      <p className="feature-panel__node">
        {feature.nodeName === feature.location ? feature.location : `${feature.nodeName} · ${feature.location}`}
      </p>
      {onShowCode && (
        <button type="button" className="page-button feature-panel__show-code" onClick={onShowCode}>
          Show the code
        </button>
      )}
    </section>
  );
}
