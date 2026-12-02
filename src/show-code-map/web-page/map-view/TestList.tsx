import { useId, useMemo, useRef } from 'react';
import type { TestFile, TestType, TreeNode } from '../../../code-map-contract/code-map-schema.ts';
import { findTestedFeatures, formatTestTypeCounts } from './find-tested-features.ts';
import { type FeatureListItem, formatFeaturePath } from './list-features.ts';

interface Props {
  /** The tree of the map: the tests point to its nodes. */
  root: TreeNode;
  features: readonly FeatureListItem[];
  tests: readonly TestFile[];
  /** A click on a feature of the list: the page shows it on the map, as after a search. */
  onFeatureSelect: (feature: FeatureListItem) => void;
}

// The button «Tests · N» of the header, and the dialog with the features that have tests, the types of
// the tests and the test files (S42b). The code of the tests is not on the map (S41): the list is its
// only place. The dialog of the browser closes with Escape and gives the focus back to the button.
export function TestList({ root, features, tests, onFeatureSelect }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { testedFeatures, otherTests } = useMemo(
    () => findTestedFeatures(root, features, tests),
    [root, features, tests],
  );
  if (tests.length === 0) return null;
  const onFeatureClick = (feature: FeatureListItem): void => {
    dialog.current?.close();
    onFeatureSelect(feature);
  };
  return (
    <>
      <button
        type="button"
        className="page-button"
        title="Show the features that have tests"
        onClick={() => dialog.current?.showModal()}
      >
        Tests · {tests.length}
      </button>
      <dialog ref={dialog} className="test-list" aria-labelledby={titleId}>
        <div className="test-list__header">
          <div>
            <h2 id={titleId} className="test-list__title">
              Tests
            </h2>
            <p className="test-list__summary">
              {formatTestTypeCounts(tests)} · {testedFeatures.length}{' '}
              {testedFeatures.length === 1 ? 'feature has tests' : 'features have tests'}
            </p>
          </div>
          <button type="button" className="page-button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        <ul className="test-list__features">
          {testedFeatures.map(({ feature, types, tests: featureTests }) => (
            <li key={feature.id} className="test-list__feature">
              <button type="button" className="test-list__path" onClick={() => onFeatureClick(feature)}>
                {formatFeaturePath(feature)}
              </button>
              <TestTypeTags types={types} />
              <TestFileNames tests={featureTests} areTypesShown={types.length > 1} />
            </li>
          ))}
          {otherTests.length > 0 && (
            <li className="test-list__feature">
              <span className="test-list__path">No feature</span>
              <TestFileNames tests={otherTests} areTypesShown />
            </li>
          )}
        </ul>
      </dialog>
    </>
  );
}

function TestTypeTags({ types }: { types: readonly TestType[] }) {
  return (
    <span className="test-list__types">
      {types.map((type) => (
        <span key={type} className="test-list__type">
          {type}
        </span>
      ))}
    </span>
  );
}

/** The test files of a line. A line with tests of one type tells it one time: its types are above. */
function TestFileNames({ tests, areTypesShown }: { tests: readonly TestFile[]; areTypesShown: boolean }) {
  return (
    <ul className="test-list__files">
      {tests.map(({ file, type }) => (
        <li key={file}>
          {file}
          {areTypesShown && ` · ${type}`}
        </li>
      ))}
    </ul>
  );
}
