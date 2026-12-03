import { useId, useRef } from 'react';
import { CoverageMeter } from './CoverageMeter.tsx';
import type { MapTheme } from './store-theme-choice.ts';

/** One sign of the map: a small copy of it, and what it means in one plain sentence. */
interface LegendSign {
  /** The class of the small copy: `map-legend__sign--<kind>`. */
  kind: string;
  /** The text in the small copy. */
  sample: string;
  meaning: string;
  /** The themes that show the sign. Absent: each theme. */
  themes?: readonly MapTheme[];
  /**
   * A sign of the live changes or of the searches of the agents: the legend shows it only while
   * «Live changes» is on (S30, S31b).
   */
  isLiveChange?: true;
  /** The sample is the test coverage: it has the meter of the cards (S48). */
  coveragePercent?: number;
}

/** The test coverage of a feature (S48), from the code: no test runs for it. */
const COVERAGE_MEANING =
  'The tests run 64% of the functions of this feature and of the features below it. A test calls a function, or calls the code that runs it.';

const CLASSIC: readonly MapTheme[] = ['classic'];
const FEATURE_TREE: readonly MapTheme[] = ['feature-tree'];
const METRO_MAP: readonly MapTheme[] = ['experimental'];
const FEATURE_THEMES: readonly MapTheme[] = ['feature-tree', 'experimental'];

const LEGEND_SIGNS: readonly LegendSign[] = [
  { kind: 'feature', sample: '◆ Log in', meaning: 'A feature: a part of the app that does one job.', themes: CLASSIC },
  { kind: 'card', sample: 'Log in', meaning: 'A feature: a part of the app that does one job.', themes: FEATURE_TREE },
  {
    kind: 'step',
    sample: 'login',
    meaning: 'A step of the code. A line goes from a step to the steps that it starts.',
    themes: CLASSIC,
  },
  {
    kind: 'line',
    sample: 'Account ─ Log in',
    meaning: 'A line goes from a feature to its actions, on the right.',
    themes: FEATURE_TREE,
  },
  {
    kind: 'actions',
    sample: '4 actions ▸',
    meaning: 'The feature has 4 actions. Click the card or press Enter to open or close them.',
    themes: FEATURE_TREE,
  },
  {
    kind: 'metro-line',
    sample: '1 Account',
    meaning: 'A line: a feature with actions. Its branches keep its color.',
    themes: METRO_MAP,
  },
  {
    kind: 'metro-station',
    sample: '○ Log in',
    meaning: 'A station: a feature that does one job.',
    themes: METRO_MAP,
  },
  {
    kind: 'metro-interchange',
    sample: '4 actions ▸',
    meaning: 'An interchange: the feature has 4 actions. Click it or press Enter to open or close its branch.',
    themes: METRO_MAP,
  },
  {
    kind: 'metro-app-line',
    sample: '━ Reports',
    meaning: 'The line without a number: the features without actions.',
    themes: METRO_MAP,
  },
  {
    kind: 'feature-new',
    sample: '● new',
    meaning: 'A new feature. The mark stays until you click «Mark as viewed».',
    themes: CLASSIC,
  },
  {
    kind: 'feature-changed',
    sample: '● changed',
    meaning: 'The code of this feature changed in a commit. The mark stays until you click «Mark as viewed».',
    themes: CLASSIC,
  },
  {
    kind: 'tag-new',
    sample: '● New',
    meaning: 'A new feature. The mark stays until you click «Mark as viewed».',
    themes: FEATURE_THEMES,
  },
  {
    kind: 'tag-changed',
    sample: '● Changed',
    meaning: 'The code of this feature changed in a commit. The mark stays until you click «Mark as viewed».',
    themes: FEATURE_THEMES,
  },
  {
    kind: 'new-code',
    sample: 'new code',
    meaning: 'This step is new since you last viewed its feature.',
    themes: CLASSIC,
  },
  {
    kind: 'changed-code',
    sample: 'changed code',
    meaning: 'This step changed since you last viewed its feature.',
    themes: CLASSIC,
  },
  {
    kind: 'edited',
    sample: '✎ edited',
    meaning:
      'A file of this feature has changes that are not in a commit yet. The box pulses in amber. A file that is in no feature marks the features of its folder, or «Not reached». The switch «Live changes» hides this sign.',
    themes: CLASSIC,
    isLiveChange: true,
  },
  {
    kind: 'tag-edited',
    sample: '✎ Edited',
    meaning:
      'A file of this feature has changes that are not in a commit yet. The card pulses in amber. A file that is in no feature marks the features of its folder, or «Not reached». The switch «Live changes» hides this sign.',
    themes: FEATURE_TREE,
    isLiveChange: true,
  },
  {
    kind: 'tag-edited',
    sample: '✎ Edited',
    meaning:
      'A file of this feature has changes that are not in a commit yet. The station pulses in amber. A file that is in no feature marks the features of its folder, or «Not reached». The switch «Live changes» hides this sign.',
    themes: METRO_MAP,
    isLiveChange: true,
  },
  {
    kind: 'searched',
    sample: '🔍 rg findFeature',
    meaning:
      'Claude Code or Codex searches in the files of this feature. The violet light pulses for the real time of the search, then the files with a match fade in 10 s. The switch «Live changes» hides this sign.',
    isLiveChange: true,
  },
  {
    kind: 'read',
    sample: '📖 src/log.ts',
    meaning:
      'Claude Code or Codex reads a file of this feature. The turquoise light pulses for the real time of the read, then it fades in 10 s. The switch «Live changes» hides this sign.',
    isLiveChange: true,
  },
  {
    kind: 'stale',
    sample: '⚠',
    meaning: 'The description is older than the code. Run antatlas-viz name to write a new one.',
    themes: CLASSIC,
  },
  {
    kind: 'tag-stale',
    sample: '⚠ Old description',
    meaning: 'The code changed after the description. Run antatlas-viz name to write a new one.',
    themes: FEATURE_THEMES,
  },
  {
    kind: 'coverage',
    sample: '64%',
    coveragePercent: 64,
    meaning: `${COVERAGE_MEANING} An empty meter: no test runs this code.`,
    themes: FEATURE_THEMES,
  },
  { kind: 'coverage-text', sample: '64% tested', meaning: COVERAGE_MEANING, themes: CLASSIC },
  {
    kind: 'tests',
    sample: 'tested by log-in.test.ts',
    meaning: 'This test file calls this function itself.',
    themes: CLASSIC,
  },
  {
    kind: 'repeat',
    sample: 'repeat',
    meaning: 'This step runs here too. Its first place on the map shows its steps.',
    themes: CLASSIC,
  },
  { kind: 'repeat', sample: 'recursion', meaning: 'This step starts itself again.', themes: CLASSIC },
  {
    kind: 'collapsed',
    sample: '▸ +13',
    meaning: '13 steps below are closed. Click the box or press Enter to open them.',
    themes: CLASSIC,
  },
  {
    kind: 'unreached-branch',
    sample: 'Not reached',
    meaning:
      'Functions that the app does not call: for example migrations or unused code. A dashed line is not a call.',
    themes: CLASSIC,
  },
  {
    kind: 'unreached-card',
    sample: 'Not reached',
    meaning:
      'Functions that the app does not call: for example migrations or unused code. Click the card or press Enter to show them in «Classic».',
    themes: FEATURE_THEMES,
  },
  { kind: 'selected', sample: 'selected', meaning: 'The selected feature and the path to it from the top.' },
  {
    kind: 'shared',
    sample: 'also runs',
    meaning: 'Code that the selected feature also runs, in another branch.',
    themes: CLASSIC,
  },
];

interface Props {
  /** The theme of the map: the legend shows only its signs (S29b). */
  theme: MapTheme;
  /** The switch «Live changes»: off hides the signs of the uncommitted changes (qa of S30). */
  isLiveChangesOn: boolean;
}

// The button «Legend» next to the zoom buttons, and the dialog that tells each sign of the map
// (S29a). The dialog of the browser closes with Escape and gives the focus back to the button.
export function MapLegend({ theme, isLiveChangesOn }: Props) {
  const signs = LEGEND_SIGNS.filter(
    (sign) => (!sign.themes || sign.themes.includes(theme)) && (isLiveChangesOn || !sign.isLiveChange),
  );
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
          {signs.map((sign) => (
            <div key={sign.sample} className="map-legend__item">
              <dt>
                <span className={`map-legend__sign map-legend__sign--${sign.kind}`}>
                  {sign.coveragePercent !== undefined && <CoverageMeter percent={sign.coveragePercent} />}
                  {sign.coveragePercent !== undefined && ' '}
                  {sign.sample}
                </span>
              </dt>
              <dd>{sign.meaning}</dd>
            </div>
          ))}
        </dl>
      </dialog>
    </>
  );
}
