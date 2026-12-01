import { useId, useRef } from 'react';

/** One sign of the map: a small copy of it, and what it means in one plain sentence. */
interface LegendSign {
  /** The class of the small copy: `map-legend__sign--<kind>`. */
  kind: string;
  /** The text in the small copy. */
  sample: string;
  meaning: string;
}

const LEGEND_SIGNS: readonly LegendSign[] = [
  { kind: 'feature', sample: '◆ Log in', meaning: 'A feature: a part of the app that does one job.' },
  {
    kind: 'step',
    sample: 'login',
    meaning: 'A step of the code. A line goes from a step to the steps that it starts.',
  },
  {
    kind: 'feature-new',
    sample: '● new',
    meaning: 'A new feature. The mark stays until you click «Mark as viewed».',
  },
  {
    kind: 'feature-changed',
    sample: '● changed',
    meaning: 'The code of this feature changed in a commit. The mark stays until you click «Mark as viewed».',
  },
  { kind: 'new-code', sample: 'new code', meaning: 'This step is new since you last viewed its feature.' },
  { kind: 'changed-code', sample: 'changed code', meaning: 'This step changed since you last viewed its feature.' },
  { kind: 'edited', sample: '✎ edited', meaning: 'A file of this feature has changes that are not in a commit yet.' },
  {
    kind: 'stale',
    sample: '⚠',
    meaning: 'The description is older than the code. Run antatlas-viz name to write a new one.',
  },
  { kind: 'repeat', sample: 'repeat', meaning: 'This step runs here too. Its first place on the map shows its steps.' },
  { kind: 'repeat', sample: 'recursion', meaning: 'This step starts itself again.' },
  {
    kind: 'collapsed',
    sample: '▸ +13',
    meaning: '13 steps below are closed. Click the box or press Enter to open them.',
  },
  { kind: 'selected', sample: 'selected', meaning: 'The selected feature and the path to it from the top.' },
  { kind: 'shared', sample: 'also runs', meaning: 'Code that the selected feature also runs, in another branch.' },
];

// The button «Legend» next to the zoom buttons, and the dialog that tells each sign of the map
// (S29a). The dialog of the browser closes with Escape and gives the focus back to the button.
export function MapLegend() {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button type="button" className="page-button map-legend__open" onClick={() => dialog.current?.showModal()}>
        Legend
      </button>
      <dialog ref={dialog} className="map-legend" aria-labelledby={titleId}>
        <div className="map-legend__header">
          <h2 id={titleId} className="map-legend__title">
            Legend
          </h2>
          <button type="button" className="page-button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        <dl className="map-legend__list">
          {LEGEND_SIGNS.map((sign) => (
            <div key={sign.sample} className="map-legend__item">
              <dt>
                <span className={`map-legend__sign map-legend__sign--${sign.kind}`}>{sign.sample}</span>
              </dt>
              <dd>{sign.meaning}</dd>
            </div>
          ))}
        </dl>
      </dialog>
    </>
  );
}
