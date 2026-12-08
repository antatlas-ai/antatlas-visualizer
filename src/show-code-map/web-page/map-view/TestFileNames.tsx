import { TEST_SIGN } from './add-feature-tests.ts';

/** The most test files that a tooltip or a row names; the panel of the feature has all of them. */
export const MAX_TEST_NAMES = 5;

interface Props {
  names: readonly string[] | undefined;
  className: string;
}

// The names of the test files of a function of «Code calls» (S73): in the tooltip of its station, and in its row of
// the list of a narrow screen. The tag `☑ N tests` tells their number; a screen reader reads the names after it.
export function TestFileNames({ names = [], className }: Props) {
  if (names.length === 0) return null;
  const otherCount = names.length - MAX_TEST_NAMES;
  return (
    <span className={`test-file-names ${className}`}>
      <span className="visually-hidden">The test files: </span>
      {names.slice(0, MAX_TEST_NAMES).map((name) => (
        <span key={name} className="test-file-names__name">
          <span aria-hidden="true">{TEST_SIGN} </span>
          {name}
        </span>
      ))}
      {otherCount > 0 && <span>and {otherCount} more</span>}
    </span>
  );
}
