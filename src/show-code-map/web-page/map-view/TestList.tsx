import { type KeyboardEvent, useEffect, useId, useRef } from 'react';
import type { TestType } from '../../../code-map-contract/code-map-schema.ts';
import { formatTestTypeCounts, TEST_TYPES, type TestedFunction } from './add-feature-tests.ts';
import { type CoveredFunctionCount, formatCoveredFunctionCount } from './count-covered-functions.ts';
import { formatCoverage, listCoveredNodes, type TestCoverage } from './find-test-coverage.ts';
import { type FeatureListItem, formatFeaturePath } from './list-features.ts';

interface Props {
  coverages: readonly TestCoverage<FeatureListItem>[];
  /** The numbers of the percent of the header (S44). */
  coveredFunctionCount: CoveredFunctionCount;
  /** The file of the selected test: its row is open. */
  selectedFile: string | undefined;
  /** A new number moves the keyboard focus to the row of the selected test: the panel selected it. */
  focusKey: number;
  /** «Classic» shows the code: a function of a test is a button. The other themes have «Show the code». */
  isClassic: boolean;
  /** A click on a row. A click on the row of the selected test gives no file: it clears the test. */
  onTestSelect: (file: string | undefined) => void;
  /** A click on a feature of the selected test: the map moves to it, and the test stays selected. */
  onFeatureShow: (feature: FeatureListItem) => void;
  onFunctionShow: (nodeId: string) => void;
  onShowCode: () => void;
  onClose: () => void;
}

const GROUP_NAMES: Readonly<Record<TestType, string>> = { unit: 'Unit', integration: 'Integration', e2e: 'E2e' };

// The list of the tests next to the map (S43b): a column at the right, below the map on a narrow screen.
// The code of the tests is not on the map (S41). A selected test marks on the map the features and the
// functions that it calls, and its row lists them. The list is before the map in the page: the next Tab
// after the button «Test coverage» goes into it.
export function TestList({
  coverages,
  coveredFunctionCount,
  selectedFile,
  focusKey,
  isClassic,
  onTestSelect,
  onFeatureShow,
  onFunctionShow,
  onShowCode,
  onClose,
}: Props) {
  const titleId = useId();
  const listElement = useRef<HTMLElement>(null);
  const lastFocusKey = useRef(0);
  // The row of a new selected test is in the view: the row of the earlier test closes above it.
  useEffect(() => {
    if (selectedFile === undefined) return;
    const row = listElement.current?.querySelector<HTMLElement>('[aria-expanded="true"]');
    // All of the open row when it fits, and always its button.
    row?.closest('li')?.scrollIntoView({ block: 'nearest' });
    row?.scrollIntoView({ block: 'nearest' });
    if (focusKey === lastFocusKey.current) return;
    lastFocusKey.current = focusKey;
    row?.focus({ preventScroll: true });
  }, [selectedFile, focusKey]);
  // Escape clears the test, and its row closes: the focus goes from a link of the row to its button.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.key !== 'Escape' || !(event.target instanceof Element)) return;
    event.target.closest('.test-list__row--selected')?.querySelector<HTMLElement>('[aria-expanded]')?.focus();
  };
  const testedCount = new Set(coverages.flatMap(({ features }) => features.map(({ feature }) => feature.id))).size;
  return (
    <aside ref={listElement} className="test-list" aria-labelledby={titleId} onKeyDown={onKeyDown}>
      <div className="test-list__header">
        <div>
          <h2 id={titleId} className="test-list__title">
            Tests
          </h2>
          <p className="test-list__summary">{formatCoveredFunctionCount(coveredFunctionCount)}</p>
          <p className="test-list__summary">
            {formatTestTypeCounts(coverages.map(({ test }) => test))} · {testedCount}{' '}
            {testedCount === 1 ? 'feature has tests' : 'features have tests'}
          </p>
        </div>
        <button type="button" className="page-button" onClick={onClose}>
          Close
        </button>
      </div>
      {TEST_TYPES.map((type) => {
        const group = coverages.filter(({ test }) => test.type === type);
        if (group.length === 0) return null;
        return (
          <section key={type}>
            <h3 className="test-list__group">
              {GROUP_NAMES[type]} · {group.length}
            </h3>
            <ul className="test-list__rows">
              {group.map((coverage) => {
                const { file } = coverage.test;
                const isSelected = file === selectedFile;
                return (
                  <li key={file} className={`test-list__row${isSelected ? ' test-list__row--selected' : ''}`}>
                    <TestRow
                      coverage={coverage}
                      isSelected={isSelected}
                      onClick={() => onTestSelect(isSelected ? undefined : file)}
                    />
                    {isSelected && (
                      <CoveredParts
                        coverage={coverage}
                        isClassic={isClassic}
                        onFeatureShow={onFeatureShow}
                        onFunctionShow={onFunctionShow}
                        onShowCode={onShowCode}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </aside>
  );
}

interface TestRowProps {
  coverage: TestCoverage<FeatureListItem>;
  isSelected: boolean;
  onClick: () => void;
}

/** The row of a test. A test that calls no function of the map has nothing to open. */
function TestRow({ coverage, isSelected, onClick }: TestRowProps) {
  const { file } = coverage.test;
  const nameStart = file.lastIndexOf('/') + 1;
  const text = (
    <>
      <span className="test-list__name">{file.slice(nameStart)}</span>
      <span className="test-list__note">{file.slice(0, nameStart)}</span>
      <span className="test-list__note">{formatCoverage(coverage)}</span>
    </>
  );
  if (listCoveredNodes(coverage).length === 0) return <div className="test-list__test">{text}</div>;
  return (
    <button
      type="button"
      className="test-list__test test-list__test--button"
      aria-expanded={isSelected}
      onClick={onClick}
    >
      {text}
    </button>
  );
}

type CoveredPartsProps = Pick<Props, 'isClassic' | 'onFeatureShow' | 'onFunctionShow' | 'onShowCode'> & {
  coverage: TestCoverage<FeatureListItem>;
};

/** The features that the selected test covers, and the functions that it calls in each one. */
function CoveredParts({ coverage, isClassic, onFeatureShow, onFunctionShow, onShowCode }: CoveredPartsProps) {
  const { features, otherFunctions } = coverage;
  return (
    <>
      <ul className="test-list__parts">
        {features.map(({ feature, functions }) => (
          <li key={feature.id}>
            <button type="button" className="test-list__link" onClick={() => onFeatureShow(feature)}>
              {formatFeaturePath(feature)}
            </button>
            <CoveredFunctions functions={functions} isClassic={isClassic} onFunctionShow={onFunctionShow} />
          </li>
        ))}
        {otherFunctions.length > 0 && (
          <li>
            <span className="test-list__no-feature">No feature</span>
            <CoveredFunctions functions={otherFunctions} isClassic={isClassic} onFunctionShow={onFunctionShow} />
          </li>
        )}
      </ul>
      {!isClassic && (
        <button type="button" className="page-button test-list__show-code" onClick={onShowCode}>
          Show the code
        </button>
      )}
    </>
  );
}

interface CoveredFunctionsProps extends Pick<Props, 'isClassic' | 'onFunctionShow'> {
  functions: readonly TestedFunction[];
}

function CoveredFunctions({ functions, isClassic, onFunctionShow }: CoveredFunctionsProps) {
  return (
    <ul className="test-list__functions">
      {functions.map(({ id, name }) => (
        <li key={id}>
          {isClassic ? (
            <button
              type="button"
              className="test-list__link test-list__link--function"
              onClick={() => onFunctionShow(id)}
            >
              {name}
            </button>
          ) : (
            name
          )}
        </li>
      ))}
    </ul>
  );
}
