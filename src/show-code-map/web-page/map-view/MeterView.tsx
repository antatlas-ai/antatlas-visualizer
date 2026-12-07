import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import {
  findMeterFieldProblem,
  type MeterFieldProblem,
  type MeterFields,
  requestAgentWorkReport,
  toLocalDateTimeField,
  toMeterDates,
} from './request-agent-work-report.ts';

interface Props {
  /** True when the panel shows: its title gets the focus. The panel stays mounted when it is closed. */
  isOpen: boolean;
  onClose: () => void;
}

/** One run of the meter on this page: its period, its time and its report or problem. */
interface MeterRun {
  id: number;
  startedAt: Date;
  period: string;
  state: { kind: 'running' } | { kind: 'done'; report: string; seconds: number } | { kind: 'failed'; message: string };
}

/** The milliseconds of 7 days. */
const SEVEN_DAYS_MILLISECONDS = 7 * 24 * 60 * 60 * 1000;

/** The start of the current day, in the local time of the browser. */
function findStartOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

/** The fields of the panel: the label and the hint under the field. */
const FIELDS: { name: keyof MeterFields; label: string; hint: string }[] = [
  { name: 'since', label: 'Since', hint: 'Empty: no limit.' },
  { name: 'until', label: 'Until', hint: 'Empty: no limit.' },
  {
    name: 'compare',
    label: 'Compare at (optional)',
    hint: 'The report shows the numbers before and after this time.',
  },
];

// The panel «Meter»: the command `meter` on the board. The presets and the fields set the period; only «Run the
// meter» starts a run. The panel shows that the meter runs, then its report. The runs of this page stay in the list,
// the newest first.
export function MeterView({ isOpen, onClose }: Props) {
  const titleId = useId();
  const fieldId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const [fields, setFields] = useState<MeterFields>({
    since: toLocalDateTimeField(findStartOfToday()),
    until: '',
    compare: '',
  });
  const [problem, setProblem] = useState<MeterFieldProblem | undefined>();
  const [runs, setRuns] = useState<MeterRun[]>([]);
  const nextRunId = useRef(1);
  const isRunning = runs[0]?.state.kind === 'running';

  useEffect(() => {
    if (isOpen) title.current?.focus();
  }, [isOpen]);

  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (isRunning) return;
    const fieldProblem = findMeterFieldProblem(fields);
    setProblem(fieldProblem);
    if (fieldProblem !== undefined) {
      document.getElementById(`${fieldId}-${fieldProblem.field}`)?.focus();
      return;
    }
    const id = nextRunId.current++;
    const startedAt = new Date();
    setRuns((previous) => [{ id, startedAt, period: describePeriod(fields), state: { kind: 'running' } }, ...previous]);
    const setState = (state: MeterRun['state']) =>
      setRuns((previous) => previous.map((run) => (run.id === id ? { ...run, state } : run)));
    requestAgentWorkReport(toMeterDates(fields))
      .then((report) => setState({ kind: 'done', report, seconds: (Date.now() - startedAt.getTime()) / 1000 }))
      .catch((error: unknown) =>
        setState({ kind: 'failed', message: error instanceof Error ? error.message : String(error) }),
      );
  };
  const setPreset = (since: Date | undefined): void => {
    setFields({ since: since === undefined ? '' : toLocalDateTimeField(since), until: '', compare: '' });
    setProblem(undefined);
  };

  return (
    <aside className="feature-changes-view" aria-labelledby={titleId}>
      <div className="feature-changes-view__header">
        <h2 id={titleId} ref={title} tabIndex={-1} className="feature-changes-view__title">
          Meter
        </h2>
        <button type="button" className="page-button" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="task-cards-view__meta">
        The work and the cost of Claude Code in this repo, from its session logs: the searches, the edits, the hook
        reports and the cards. The same report as <code>antatlas-viz meter</code>.
      </p>
      <form className="meter-view__form" onSubmit={onSubmit} noValidate>
        <fieldset className="meter-view__presets">
          <legend className="task-cards-view__label">Period</legend>
          <button type="button" className="page-button" onClick={() => setPreset(findStartOfToday())}>
            Today
          </button>
          <button
            type="button"
            className="page-button"
            onClick={() => setPreset(new Date(Date.now() - SEVEN_DAYS_MILLISECONDS))}
          >
            Last 7 days
          </button>
          <button type="button" className="page-button" onClick={() => setPreset(undefined)}>
            All of the logs
          </button>
        </fieldset>
        <div className="meter-view__fields">
          {FIELDS.map(({ name, label, hint }) => {
            const inputId = `${fieldId}-${name}`;
            const fieldProblem = problem?.field === name ? problem : undefined;
            return (
              <div key={name} className="meter-view__field">
                <label className="task-cards-view__label" htmlFor={inputId}>
                  {label}
                </label>
                <input
                  id={inputId}
                  className="task-cards-view__field meter-view__input"
                  type="datetime-local"
                  value={fields[name]}
                  aria-invalid={fieldProblem !== undefined}
                  aria-describedby={`${inputId}-hint${fieldProblem ? ` ${inputId}-problem` : ''}`}
                  onChange={(event) => {
                    setFields((previous) => ({ ...previous, [name]: event.target.value }));
                    setProblem(undefined);
                  }}
                />
                <span id={`${inputId}-hint`} className="meter-view__hint">
                  {hint}
                </span>
                {fieldProblem && (
                  <span id={`${inputId}-problem`} className="feature-changes-view__problem meter-view__hint">
                    {fieldProblem.message}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <button type="submit" className="page-button page-button--primary" disabled={isRunning}>
          {isRunning ? 'The meter runs…' : 'Run the meter'}
        </button>
      </form>
      {runs.length === 0 && (
        <p className="feature-changes-view__none">No run yet. Select a period and run the meter.</p>
      )}
      <ul className="task-cards-view__records">
        {runs.map((run, index) => (
          <MeterRunItem key={run.id} run={run} isOpenAtStart={index === 0} />
        ))}
      </ul>
    </aside>
  );
}

function MeterRunItem({ run, isOpenAtStart }: { run: MeterRun; isOpenAtStart: boolean }) {
  const [isOpen, setIsOpen] = useState(isOpenAtStart);
  const seconds = useRunSeconds(run);
  const status =
    run.state.kind === 'running'
      ? `runs… ${seconds} s`
      : run.state.kind === 'done'
        ? `done in ${run.state.seconds.toFixed(1)} s`
        : 'failed';
  return (
    <li className="task-cards-view__record">
      <button
        type="button"
        className="task-cards-view__record-head"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((previous) => !previous)}
      >
        <span className="task-cards-view__time">{run.startedAt.toLocaleTimeString('en-GB')}</span>
        <span className="task-cards-view__prompt">{run.period}</span>
        <span className="task-cards-view__agent" role={run.state.kind === 'running' ? 'status' : undefined}>
          {status}
        </span>
      </button>
      {isOpen && run.state.kind === 'done' && (
        <pre className="task-cards-view__text agent-context-view__text">{run.state.report}</pre>
      )}
      {run.state.kind === 'failed' && (
        <p className="feature-changes-view__problem">The meter cannot run: {run.state.message}</p>
      )}
    </li>
  );
}

/** The seconds since the start of a run that runs: the panel shows that the meter works. */
function useRunSeconds(run: MeterRun): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (run.state.kind !== 'running') return;
    const timer = setInterval(() => setSeconds(Math.round((Date.now() - run.startedAt.getTime()) / 1000)), 500);
    return () => clearInterval(timer);
  }, [run.state.kind, run.startedAt]);
  return seconds;
}

/** The period of a run in words: «since 2026-12-07 00:00 · compare at 2026-12-07 17:00». */
function describePeriod(fields: MeterFields): string {
  const parts = [
    fields.since && `since ${fields.since.replace('T', ' ')}`,
    fields.until && `until ${fields.until.replace('T', ' ')}`,
    fields.compare && `compare at ${fields.compare.replace('T', ' ')}`,
  ].filter(Boolean);
  return parts.length === 0 ? 'all of the logs' : parts.join(' · ');
}
