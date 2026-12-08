import { useId, useRef } from 'react';
import { TEST_SIGN } from './add-feature-tests.ts';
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
}

const CLASSIC: readonly MapTheme[] = ['classic'];
const FEATURE_TREE: readonly MapTheme[] = ['feature-tree'];
const CODE_CONNECTIONS: readonly MapTheme[] = ['code-connections'];
/** The two themes with the features or the functions as stations: «Code connections» has modules. */
const FEATURES_AND_CALLS: readonly MapTheme[] = ['feature-tree', 'classic'];

// «Code calls» is a metro map of the code since S71b: its signs have the look of the signs of «Feature tree».
const LEGEND_SIGNS: readonly LegendSign[] = [
  {
    kind: 'metro-line',
    sample: '1 main',
    meaning: 'A line: a function that the entry calls, with its calls. Its branches keep its color.',
    themes: CLASSIC,
  },
  {
    kind: 'metro-station',
    sample: '○ load',
    meaning: 'A station: a function that its line or its branch calls.',
    themes: CLASSIC,
  },
  {
    kind: 'metro-interchange',
    sample: '3 calls ▸',
    meaning: 'An interchange: the function makes 3 calls. Click it or press Enter to open or close its branch.',
    themes: CLASSIC,
  },
  {
    kind: 'metro-app-line',
    sample: '━ log',
    meaning: 'The line without a number: the functions that the entry calls, without calls of their own.',
    themes: CLASSIC,
  },
  {
    kind: 'metro-station',
    sample: '◆ login',
    meaning: 'The station of a feature: the function where the feature starts. Point to it to see the feature.',
    themes: CLASSIC,
  },
  {
    kind: 'metro-line',
    sample: '1 Account',
    meaning: 'A line: a feature with actions. Its branches keep its color.',
    themes: FEATURE_TREE,
  },
  {
    kind: 'metro-station',
    sample: '○ Log in',
    meaning: 'A station: a feature that does one job.',
    themes: FEATURE_TREE,
  },
  {
    kind: 'metro-interchange',
    sample: '4 actions ▸',
    meaning: 'An interchange: the feature has 4 actions. Click it or press Enter to open or close its branch.',
    themes: FEATURE_TREE,
  },
  {
    kind: 'metro-app-line',
    sample: '━ Reports',
    meaning: 'The line without a number: the features without actions.',
    themes: FEATURE_TREE,
  },
  {
    kind: 'tag-new',
    sample: '● New',
    meaning: 'A new feature. The mark stays until you click «Mark as viewed».',
    themes: FEATURE_TREE,
  },
  {
    kind: 'tag-changed',
    sample: '● Changed',
    meaning: 'The code of this feature changed in a commit. The mark stays until you click «Mark as viewed».',
    themes: FEATURE_TREE,
  },
  {
    kind: 'tag-new',
    sample: '● New',
    meaning: 'This function is new since you last viewed its feature. The mark stays until you click «Mark as viewed».',
    themes: CLASSIC,
  },
  {
    kind: 'tag-changed',
    sample: '● Changed',
    meaning:
      'This function changed since you last viewed its feature. The mark stays until you click «Mark as viewed».',
    themes: CLASSIC,
  },
  {
    kind: 'tag-edited',
    sample: '✎ Edited',
    meaning:
      'A file of this feature has changes that are not in a commit yet. The station pulses in amber. A file that is in no feature marks the features of its folder, or «Not reached». The switch «Live changes» hides this sign.',
    isLiveChange: true,
    themes: FEATURES_AND_CALLS,
  },
  {
    kind: 'searched',
    sample: '🔍 rg findFeature',
    meaning:
      'Claude Code or Codex searches in the files of this feature. The violet light pulses for the real time of the search, then the files with a match fade in 10 s. The switch «Live changes» hides this sign.',
    isLiveChange: true,
    themes: FEATURES_AND_CALLS,
  },
  {
    kind: 'read',
    sample: '📖 src/log.ts',
    meaning:
      'Claude Code or Codex reads a file of this feature. The turquoise light pulses for the real time of the read, then it fades in 10 s. The switch «Live changes» hides this sign.',
    isLiveChange: true,
    themes: FEATURES_AND_CALLS,
  },
  {
    kind: 'tag-stale',
    sample: '⚠ Old description',
    meaning: 'The code changed after the description. Run antatlas-viz name to write a new one.',
    themes: FEATURES_AND_CALLS,
  },
  {
    kind: 'tag-tests',
    sample: `${TEST_SIGN} 4 tests`,
    meaning: '4 test files call functions of this feature or of the features below it. Each file counts one time.',
    themes: FEATURE_TREE,
  },
  {
    kind: 'tag-tests',
    sample: `${TEST_SIGN} 2 tests`,
    meaning: '2 test files call this function itself.',
    themes: CLASSIC,
  },
  {
    kind: 'metro-station',
    sample: 'login · repeat',
    meaning: 'This function runs here too. Click it to go to its first place on the map, with its calls.',
    themes: CLASSIC,
  },
  {
    kind: 'metro-station',
    sample: 'login · recursion',
    meaning: 'This function starts itself again. Click it to go to its first place on the map.',
    themes: CLASSIC,
  },
  {
    kind: 'unreached-card',
    sample: 'Not reached',
    meaning:
      'Functions that the app does not call: for example migrations or unused code. Click the card or press Enter to show them in «Code calls».',
    themes: FEATURE_TREE,
  },
  {
    kind: 'unreached-card',
    sample: 'Not reached',
    meaning: 'Functions that the app does not call: for example migrations or unused code.',
    themes: CLASSIC,
  },
  {
    kind: 'selected',
    sample: 'selected',
    meaning: 'The selected feature and the path to it from the top.',
    themes: FEATURES_AND_CALLS,
  },
  {
    kind: 'connection-entry',
    sample: 'bin',
    meaning: 'The band «Entry» at the top: the module of the entry file.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'connection-feature',
    sample: 'orders',
    meaning:
      'The band «Features» in the middle: a module of the code. Click it or press Enter to show its files. Point to it to see its features and its calls.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'connection-shared',
    sample: 'contract',
    meaning:
      'The band «Shared code» at the bottom: a module that two or more modules call, and that calls only shared code.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'connection-mark',
    sample: '▶ orders',
    meaning: 'The entry calls this module. The map does not draw the pipes from the entry: point to it for the count.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'connection-pipe',
    sample: '━ 3 ━',
    meaning: 'A blue pipe: a feature calls another feature 3 times. More calls make a wider pipe.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'connection-quiet',
    sample: '─',
    meaning: 'A thin grey pipe: a call to the shared code. Point to a module to see its counts.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'connection-in',
    sample: '━ in',
    meaning: 'On focus of a module: a pipe in, from a module that calls it.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'connection-out',
    sample: '━ out',
    meaning: 'On focus of a module: a pipe out, to a module that it calls.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'connection-cycle',
    sample: '╌ 2 ╌',
    meaning:
      'A dashed pipe: a cycle. The called module also calls the caller module, directly or through other modules.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'connection-outside',
    sample: 'billing',
    meaning: 'A dashed grey box: a module outside the opened module, in the band of its role.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'in-feature',
    sample: 'module',
    meaning: 'A module of the selected feature: it holds code of the feature.',
    themes: CODE_CONNECTIONS,
  },
  {
    kind: 'in-feature',
    sample: 'save',
    meaning: 'A function of the selected feature: its own calls and the calls of its sub-features.',
    themes: CLASSIC,
  },
  {
    kind: 'shared',
    sample: 'format',
    meaning: 'Code that the selected feature also uses. Another branch shows it; a «repeat» station leads to it.',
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
