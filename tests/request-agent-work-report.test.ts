import { describe, expect, it } from 'vitest';
import {
  findMeterFieldProblem,
  toMeterDates,
} from '../src/show-code-map/web-page/map-view/request-agent-work-report.ts';

// The fields of the panel «Meter»: the check before a run, and the dates that go to the server.

describe('findMeterFieldProblem', () => {
  it('accepts empty fields and a correct period with a compare time in it', () => {
    expect(findMeterFieldProblem({ since: '', until: '', compare: '' })).toBeUndefined();
    expect(
      findMeterFieldProblem({ since: '2026-12-01T00:00', until: '2026-12-10T00:00', compare: '2026-12-05T00:00' }),
    ).toBeUndefined();
  });

  it('refuses «Until» that is not after «Since»', () => {
    expect(findMeterFieldProblem({ since: '2026-12-10T00:00', until: '2026-12-01T00:00', compare: '' })).toEqual({
      field: 'until',
      message: '"Until" must be after "Since".',
    });
  });

  it('refuses «Compare at» out of the period', () => {
    expect(findMeterFieldProblem({ since: '2026-12-05T00:00', until: '', compare: '2026-12-01T00:00' })?.field).toBe(
      'compare',
    );
  });
});

describe('toMeterDates', () => {
  it('gives no date for an empty field', () => {
    expect(toMeterDates({ since: '', until: '', compare: '' })).toEqual({});
  });
});
