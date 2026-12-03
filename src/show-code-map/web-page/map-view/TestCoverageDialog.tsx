import { Fragment, useId, useRef, useState } from 'react';
import type { TestType } from '../../../code-map-contract/code-map-schema.ts';
import { CoverageMeter } from './CoverageMeter.tsx';
import {
  computeCoveragePercent,
  formatCoveragePercent,
  formatCoveredFunctionCount,
  type TestCoverage,
} from './count-covered-functions.ts';

interface Props {
  coverage: TestCoverage;
}

const TYPE_NAMES: Readonly<Record<TestType, string>> = { unit: 'Unit', integration: 'Integration', e2e: 'E2e' };

// The button «Test coverage · 64%» of the header, with the meter of the cards (S48), and the dialog with a line for
// each type of the tests (S45).
// The total is above the table: a last row reads as a sum, and a function can run in more than one type. A line
// opens the list of its test files (S46): each list is closed when the dialog opens. The dialog of the browser
// closes with Escape and gives the focus back to the button.
export function TestCoverageDialog({ coverage: { total, types } }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [openTypes, setOpenTypes] = useState<readonly TestType[]>([]);
  const onTypeToggle = (type: TestType): void =>
    setOpenTypes((previous) =>
      previous.includes(type) ? previous.filter((openType) => openType !== type) : [...previous, type],
    );
  return (
    <>
      <button
        type="button"
        className="page-button test-coverage__open"
        title="The functions that run in a test, estimated from the code: no test runs for it. Show the types of the tests."
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        Test coverage · <CoverageMeter percent={computeCoveragePercent(total)} /> {formatCoveragePercent(total)}
      </button>
      <dialog ref={dialog} className="test-coverage" aria-labelledby={titleId} onClose={() => setOpenTypes([])}>
        <div className="test-coverage__header">
          <h2 id={titleId} className="test-coverage__title">
            Test coverage
          </h2>
          <button type="button" className="page-button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        <p className="test-coverage__total">
          <strong>{formatCoveragePercent(total)} covered</strong> · {formatCoveredFunctionCount(total)}{' '}
          {total.functionCount === 1 ? 'function' : 'functions'}
        </p>
        <table className="test-coverage__types">
          <thead>
            <tr>
              <th scope="col">Type</th>
              <th scope="col">Tests</th>
              <th scope="col">Functions</th>
              <th scope="col">Coverage</th>
            </tr>
          </thead>
          <tbody>
            {types.map((typeCoverage) => {
              const { type, tests } = typeCoverage;
              const isOpen = openTypes.includes(type);
              return (
                <Fragment key={type}>
                  <tr className="test-coverage__type">
                    <th scope="row">
                      <button
                        type="button"
                        className="test-coverage__toggle"
                        aria-expanded={isOpen}
                        onClick={() => onTypeToggle(type)}
                      >
                        <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span> {TYPE_NAMES[type]}
                      </button>
                    </th>
                    <td>{tests.length}</td>
                    <td>{formatCoveredFunctionCount(typeCoverage)}</td>
                    <td>{formatCoveragePercent(typeCoverage)}</td>
                  </tr>
                  {isOpen && (
                    <tr>
                      <td colSpan={4} className="test-coverage__files">
                        <ul>
                          {tests.map(({ file, name }) => (
                            <li key={file} title={file}>
                              {name}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        <p className="test-coverage__note">One function can run in more than one type. Estimated from the code.</p>
      </dialog>
    </>
  );
}
