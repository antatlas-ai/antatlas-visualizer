/**
 * The meter of the test coverage (S48): a small bar, filled to the percent, in the color of its text. An empty bar
 * tells that no test runs the code. The text next to it tells the number: a screen reader does not read the meter.
 */
export function CoverageMeter({ percent }: { percent: number }) {
  return (
    <span className="coverage-meter" aria-hidden="true">
      <span className="coverage-meter__fill" style={{ width: `${percent}%` }} />
    </span>
  );
}
