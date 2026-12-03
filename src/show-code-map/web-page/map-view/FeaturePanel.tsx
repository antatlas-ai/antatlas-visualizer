import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { formatTests, TEST_SIGN } from './add-feature-tests.ts';
import { canShowChanges, describeChangeMark } from './describe-feature-changes.ts';
import { describeModuleReason, type ModuleReason } from './explain-feature-modules.ts';
import { type FeatureListItem, formatFeaturePath } from './list-features.ts';

interface Props {
  /** The selected feature, with its modules in two lists (`splitFeatureModules`). */
  feature: FeatureListItem;
  /** The map has tests: the panel tells also that a feature has none. */
  hasTests: boolean;
  /** The number of the test files that call the functions of each file (`countFileTests`, S49). */
  testCountByFile: ReadonlyMap<string, number>;
  /** Why each module is in the feature (`explainFeatureModules`, S51). */
  moduleReasons?: ReadonlyMap<string, ModuleReason> | undefined;
  /** The «Mark as viewed» button of a new or changed feature: the user reviewed it. */
  onReview: () => void;
  /**
   * The «Show the changes» button of a changed feature (S54): it opens and closes the panel «Changes». Absent: a map
   * in memory, which has no marks.
   */
  onChangesToggle?: (() => void) | undefined;
  /** The panel «Changes» of this feature is open: the button is «Hide the changes». */
  isChangesOpen?: boolean | undefined;
  /** The «Close» button: the page clears the selected feature. */
  onClose: () => void;
  /** The «Show the code» button of a theme of the features: the page shows «Classic» with this feature (S29b). */
  onShowCode?: (() => void) | undefined;
  isReviewing: boolean;
  /** Why the mark of the feature stays after a click on «Mark as viewed». */
  reviewError?: string | undefined;
}

// The panel of the selected feature, in the corner of the map (at the bottom on a narrow screen):
// its name, what it does, the number of the files (the modules) that only this feature includes, the
// number of the other files that it uses (S47), with the number of the tests of each file (S49), and the node at its top. A feature without a
// description tells the command that writes one, and an old description tells it too. A click on a number shows the list of the files. A new or changed feature has the
// «Mark as viewed» button: the user reviewed it. A changed feature has the «Show the changes» button: it opens the panel
// «Changes» with the changed code (S53, S54). A feature whose modules have uncommitted changes
// lists the edited files, and tells the files that are in no feature (S39a): the map does not show these
// changes before the commit. «Close» and
// Escape close the panel (S29a).
export function FeaturePanel({
  feature,
  hasTests,
  testCountByFile,
  moduleReasons,
  onReview,
  onChangesToggle,
  isChangesOpen = false,
  onClose,
  onShowCode,
  isReviewing,
  reviewError,
}: Props) {
  const { ownModules = [], otherModules = [] } = feature;
  const panelElement = usePanelHeight();
  // The panel keeps the open state of each list: a feature without the list does not close it (qa of S47).
  const [openLists, setOpenLists] = useState({ own: false, other: false });
  const onListToggle = (list: keyof typeof openLists, isOpen: boolean): void =>
    setOpenLists((previous) => (previous[list] === isOpen ? previous : { ...previous, [list]: isOpen }));
  return (
    <section ref={panelElement} className="feature-panel" aria-label="The selected feature" aria-live="polite">
      <div className="feature-panel__header">
        <h2 className="feature-panel__name">{formatFeaturePath(feature)}</h2>
        <button type="button" className="page-button feature-panel__close" onClick={onClose}>
          Close
        </button>
      </div>
      {feature.change && (
        <div className={`feature-panel__change change-mark--${feature.change}`}>
          <p className="feature-panel__change-text">● {describeChangeMark(feature)}</p>
          <div className="feature-panel__change-buttons">
            {onChangesToggle && canShowChanges(feature) && (
              <button type="button" className="page-button" aria-expanded={isChangesOpen} onClick={onChangesToggle}>
                {isChangesOpen ? 'Hide the changes' : 'Show the changes'}
              </button>
            )}
            <button type="button" className="page-button" onClick={onReview} disabled={isReviewing}>
              {isReviewing ? 'Saving…' : 'Mark as viewed'}
            </button>
          </div>
        </div>
      )}
      {reviewError !== undefined && <p className="feature-panel__review-error">{reviewError}</p>}
      {feature.editedFiles && (
        <div className="feature-panel__edited change-mark--edited">
          <span>✎ Edited now, not in a commit:</span>
          <ul>
            {feature.editedFiles.map((file) => (
              <li key={file}>
                {file}
                {feature.outsideFiles?.includes(file) && ' — in no feature'}
              </li>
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
      {hasTests && <PanelTests feature={feature} />}
      {ownModules.length === 0 && <p className="feature-panel__no-modules">No file is only in this feature.</p>}
      {ownModules.length > 0 && (
        <PanelModules
          title={`${formatFiles(ownModules.length)} only in this feature`}
          modules={ownModules}
          testCountByFile={testCountByFile}
          moduleReasons={moduleReasons}
          isOpen={openLists.own}
          onToggle={(isOpen) => onListToggle('own', isOpen)}
        />
      )}
      {otherModules.length > 0 && (
        <PanelModules
          title={`${formatFiles(otherModules.length, 'other ')} that it uses`}
          modules={otherModules}
          testCountByFile={testCountByFile}
          moduleReasons={moduleReasons}
          isOpen={openLists.other}
          onToggle={(isOpen) => onListToggle('other', isOpen)}
        />
      )}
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

interface PanelModulesProps {
  title: string;
  modules: readonly string[];
  testCountByFile: ReadonlyMap<string, number>;
  moduleReasons: ReadonlyMap<string, ModuleReason> | undefined;
  isOpen: boolean;
  /** The user opened or closed the list. */
  onToggle: (isOpen: boolean) => void;
}

/**
 * A list of files, closed first: a click on its title opens it. A file with tests tells their number (S49), and
 * each file tells why it is in the feature (S51).
 */
function PanelModules({ title, modules, testCountByFile, moduleReasons, isOpen, onToggle }: PanelModulesProps) {
  return (
    <details className="feature-panel__modules" open={isOpen} onToggle={(event) => onToggle(event.currentTarget.open)}>
      <summary>{title}</summary>
      <ul>
        {modules.map((file) => {
          const testCount = testCountByFile.get(file);
          const reason = moduleReasons?.get(file);
          return (
            <li key={file}>
              {file}
              {testCount !== undefined && (
                <span className="feature-panel__file-tests">
                  {' '}
                  · {TEST_SIGN} {formatTests(testCount)}
                </span>
              )}
              {reason && <span className="feature-panel__file-reason">{describeModuleReason(reason)}</span>}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/** «1 file», «3 files», «3 other files». */
function formatFiles(count: number, kind = ''): string {
  return `${count} ${kind}${count === 1 ? 'file' : 'files'}`;
}

/** The test files that call the functions of the feature, and these functions (S43a). */
function PanelTests({ feature: { tests = [], testCountBelow } }: Pick<Props, 'feature'>) {
  return (
    <div className="feature-panel__tests">
      <h3 className="feature-panel__tests-title">Tests</h3>
      {tests.length === 0 && <p>No test calls the functions of this feature.</p>}
      {tests.length > 0 && (
        <ul>
          {tests.map(({ file, name, type, functions }) => (
            <li key={file}>
              <span className="feature-panel__test-name" title={file}>
                {name} · {type}
              </span>
              <span className="feature-panel__test-functions">
                calls {functions.map((testedFunction) => testedFunction.name).join(', ')}
              </span>
            </li>
          ))}
        </ul>
      )}
      {testCountBelow !== undefined && <p>{formatTests(testCountBelow)} in the features below it.</p>}
    </div>
  );
}

// Gives the height of the panel to the styles as `--panel-height`: on a narrow screen, the panel is at
// the bottom, and the lists keep this space below their last line (qa of S37). The layout effect sets
// it before a list scrolls to the selected feature.
function usePanelHeight(): RefObject<HTMLElement | null> {
  const panelElement = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const panel = panelElement.current;
    if (!panel) return;
    const pageStyle = document.documentElement.style;
    const setPanelHeight = (): void => pageStyle.setProperty('--panel-height', `${panel.offsetHeight}px`);
    setPanelHeight();
    const observer = new ResizeObserver(setPanelHeight);
    observer.observe(panel);
    return () => {
      observer.disconnect();
      pageStyle.removeProperty('--panel-height');
    };
  }, []);
  return panelElement;
}
