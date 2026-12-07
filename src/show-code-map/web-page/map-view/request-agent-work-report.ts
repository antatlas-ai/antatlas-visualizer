import { z } from 'zod';

// The request of the panel «Meter»: the report of the meter for a period, from the server.

/** The dates of the period, as the page has them: a text that `Date.parse` reads, or absent for no limit. */
export interface MeterDates {
  since?: string;
  until?: string;
  compare?: string;
}

/** The fields of the panel: the values of the fields `datetime-local`, or `''` for no limit. */
export type MeterFields = { since: string; until: string; compare: string };

/** A problem of the fields: the field to correct and the message under it. */
export interface MeterFieldProblem {
  field: keyof MeterFields;
  message: string;
}

const MeterReportSchema = z.object({ report: z.string() });

/** The report of the meter for the dates. A problem of the server becomes an error with its message. */
export async function requestAgentWorkReport(dates: MeterDates, signal?: AbortSignal): Promise<string> {
  const response = await fetch('/api/meter', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(dates),
    signal,
  });
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = (body as { error?: unknown } | null | undefined)?.error;
    throw new Error(typeof error === 'string' ? error : `POST /api/meter → ${response.status}`);
  }
  const report = MeterReportSchema.safeParse(body);
  if (!report.success) throw new Error('The server gave a report of another shape.');
  return report.data.report;
}

/** The time of a field in milliseconds, or `undefined` for an empty field. A wrong value gives `NaN`. */
function readFieldTime(value: string): number | undefined {
  return value.trim() === '' ? undefined : new Date(value).getTime();
}

/**
 * The first problem of the fields, or `undefined`: a wrong date, «Until» not after «Since», or «Compare at» out of
 * the period. The panel does not start the meter with a problem.
 */
export function findMeterFieldProblem(fields: MeterFields): MeterFieldProblem | undefined {
  const since = readFieldTime(fields.since);
  const until = readFieldTime(fields.until);
  const compare = readFieldTime(fields.compare);
  for (const [field, time] of [
    ['since', since],
    ['until', until],
    ['compare', compare],
  ] as const) {
    if (time !== undefined && Number.isNaN(time)) return { field, message: 'This is not a date.' };
  }
  if (since !== undefined && until !== undefined && until <= since) {
    return { field: 'until', message: '"Until" must be after "Since".' };
  }
  if (
    compare !== undefined &&
    ((since !== undefined && compare <= since) || (until !== undefined && compare >= until))
  ) {
    return { field: 'compare', message: '"Compare at" must be between "Since" and "Until".' };
  }
  return undefined;
}

/**
 * The dates of a field `datetime-local` («2026-12-07T17:00») in the local time of the browser, as ISO texts. An
 * empty field gives no date.
 */
export function toMeterDates(fields: MeterFields): MeterDates {
  const dates: MeterDates = {};
  for (const name of ['since', 'until', 'compare'] as const) {
    const value = fields[name].trim();
    if (value === '') continue;
    const time = new Date(value);
    dates[name] = Number.isNaN(time.getTime()) ? value : time.toISOString();
  }
  return dates;
}

/** The value of a field `datetime-local` for a time: the local date and time to the minute. */
export function toLocalDateTimeField(time: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}T${pad(time.getHours())}:${pad(time.getMinutes())}`;
}
