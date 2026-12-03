import { useEffect, useId, useRef, useState } from 'react';
import type { DiffLine, FeatureChanges, FileChange } from '../../../code-map-contract/feature-changes-schema.ts';
import {
  countDiffLines,
  cutDiffParts,
  describeChangeRange,
  describeChangesProblem,
  describeLastChange,
  describeLineCounts,
  describePartHead,
  FILE_STATE_TAGS,
  listKeyedDiffLines,
  SHOWN_LINE_LIMIT,
} from './describe-feature-changes.ts';
import { describeModuleReason, type ModuleReason } from './explain-feature-modules.ts';
import { type FeatureListItem, formatFeaturePath } from './list-features.ts';
import { requestFeatureChanges } from './request-feature-changes.ts';
import type { ShownMap } from './request-feature-review.ts';

interface Props {
  /** A new or changed feature with the list of its changed files. */
  feature: FeatureListItem;
  /** Why each module is in the feature (S51): each changed file tells it. */
  moduleReasons?: ReadonlyMap<string, ModuleReason> | undefined;
  /** The map that the page shows: the server finds the feature in it. */
  shownMap: ShownMap;
  /** The «Mark as viewed» button at the bottom of the dialog: the same review as the button of the panel. */
  onReview: () => void;
  isReviewing: boolean;
}

type ChangesLoad =
  | { kind: 'loading' }
  | { kind: 'loaded'; changes: FeatureChanges }
  | { kind: 'failed'; message: string };

const LINE_SIGNS: Readonly<Record<DiffLine['kind'], string>> = { added: '+', removed: '−', context: ' ' };

// The button «Show the changes» of the panel, and the dialog with the changed lines of each changed file of the
// feature since the last view of the user (S50). The user reads them before «Mark as viewed». The dialog loads the
// changes when it opens, and again for a map at another commit. One file is open; with more files, each file is
// closed first. The dialog of the browser closes with Escape and gives the focus back to the button.
export function FeatureChangesDialog({ feature, moduleReasons, shownMap, onReview, isReviewing }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const changesBody = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<ChangesLoad>({ kind: 'loading' });
  const [openFiles, setOpenFiles] = useState<ReadonlySet<string>>(new Set());
  const [fullFiles, setFullFiles] = useState<ReadonlySet<string>>(new Set());
  const { commit } = shownMap;
  const entries = shownMap.entries.join('\n');

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` only starts the load again («Try again»).
  useEffect(() => {
    if (!isOpen) return;
    const request = new AbortController();
    setLoad({ kind: 'loading' });
    requestFeatureChanges({ featureId: feature.id, commit, entries: entries.split('\n') }, request.signal)
      .then((changes) => {
        setLoad({ kind: 'loaded', changes });
        if (changes.files.length === 1) setOpenFiles(new Set(changes.files.map(({ file }) => file)));
      })
      .catch((error: unknown) => {
        if (request.signal.aborted) return;
        setLoad({ kind: 'failed', message: error instanceof Error ? error.message : String(error) });
      });
    return () => request.abort();
  }, [isOpen, feature.id, commit, entries, attempt]);

  const onOpen = (): void => {
    setOpenFiles(new Set());
    setFullFiles(new Set());
    setIsOpen(true);
    dialog.current?.showModal();
  };
  const onFileToggle = (file: string): void => setOpenFiles((previous) => toggleItem(previous, file));
  // «Try again» goes away during the load: the focus goes to the body of the dialog, with its status.
  const onRetry = (): void => {
    setAttempt((count) => count + 1);
    changesBody.current?.focus({ preventScroll: true });
  };
  const onReviewInDialog = (): void => {
    dialog.current?.close();
    onReview();
  };

  return (
    <>
      <button type="button" className="page-button" aria-haspopup="dialog" onClick={onOpen}>
        Show the changes
      </button>
      {/* The panel is a live region: the lines of the dialog are not read aloud. Only its status is. */}
      <dialog
        ref={dialog}
        className="feature-changes"
        aria-labelledby={titleId}
        aria-live="off"
        onClose={() => setIsOpen(false)}
      >
        <div className="feature-changes__header">
          <h2 id={titleId} className="feature-changes__title">
            Changes in {formatFeaturePath(feature)}
          </h2>
          <button type="button" className="page-button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        <div ref={changesBody} className="feature-changes__body" tabIndex={-1} aria-busy={load.kind === 'loading'}>
          {load.kind === 'loading' && <p role="status">Loading the changes…</p>}
          {load.kind === 'failed' && (
            <p role="status" className="feature-changes__problem">
              The changes cannot be loaded: {load.message.replace(/\.$/, '')}.{' '}
              <button type="button" className="page-button" onClick={onRetry}>
                Try again
              </button>
            </p>
          )}
          {load.kind === 'loaded' && (
            <ChangedFiles
              changes={load.changes}
              moduleReasons={moduleReasons}
              openFiles={openFiles}
              fullFiles={fullFiles}
              onFileToggle={onFileToggle}
              onShowAll={(file) => setFullFiles((previous) => new Set(previous).add(file))}
            />
          )}
        </div>
        <div className="feature-changes__footer">
          <button type="button" className="page-button" onClick={onReviewInDialog} disabled={isReviewing}>
            {isReviewing ? 'Saving…' : 'Mark as viewed'}
          </button>
        </div>
      </dialog>
    </>
  );
}

interface ChangedFilesProps {
  changes: FeatureChanges;
  moduleReasons: ReadonlyMap<string, ModuleReason> | undefined;
  openFiles: ReadonlySet<string>;
  fullFiles: ReadonlySet<string>;
  onFileToggle: (file: string) => void;
  onShowAll: (file: string) => void;
}

/** The range of the commits or the problem, then a line for each changed file. */
function ChangedFiles({ changes, moduleReasons, openFiles, fullFiles, onFileToggle, onShowAll }: ChangedFilesProps) {
  const range = describeChangeRange(changes);
  const problem = describeChangesProblem(changes);
  return (
    <>
      {range && <p className="feature-changes__range">{range}</p>}
      {problem && (
        <p role="status" className="feature-changes__problem">
          {problem}
        </p>
      )}
      <ul className="feature-changes__files">
        {changes.files.map((fileChange) => (
          <ChangedFile
            key={fileChange.file}
            fileChange={fileChange}
            reason={moduleReasons?.get(fileChange.file)}
            isOpen={openFiles.has(fileChange.file)}
            isFull={fullFiles.has(fileChange.file)}
            onToggle={() => onFileToggle(fileChange.file)}
            onShowAll={() => onShowAll(fileChange.file)}
          />
        ))}
      </ul>
    </>
  );
}

interface ChangedFileProps {
  fileChange: FileChange;
  /** Why the file is in the feature (S51). Absent: the feature does not have the file now. */
  reason: ModuleReason | undefined;
  isOpen: boolean;
  isFull: boolean;
  onToggle: () => void;
  onShowAll: () => void;
}

/**
 * A changed file: its path, its tag and its counts. A click on the path opens its parts. «Show all N lines» goes away
 * after its click: the focus goes to the path of the file and stays in the dialog, and the view does not move.
 */
function ChangedFile({ fileChange, reason, isOpen, isFull, onToggle, onShowAll }: ChangedFileProps) {
  const { file, state, diff } = fileChange;
  const lastChange = describeLastChange(fileChange);
  const toggleButton = useRef<HTMLButtonElement>(null);
  const onShowAllClick = (): void => {
    onShowAll();
    toggleButton.current?.focus({ preventScroll: true });
  };
  const hasLines = diff !== undefined && diff.parts.length > 0;
  const counts = diff && describeLineCounts(diff);
  const lineCount = diff ? countDiffLines(diff.parts) : 0;
  const parts = diff && (isFull ? diff.parts : cutDiffParts(diff.parts, SHOWN_LINE_LIMIT));
  return (
    <li className="feature-changes__file">
      <div className="feature-changes__file-head">
        {hasLines ? (
          <button
            ref={toggleButton}
            type="button"
            className="feature-changes__toggle"
            aria-expanded={isOpen}
            onClick={onToggle}
          >
            <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span> {file}
          </button>
        ) : (
          <span className="feature-changes__path">{file}</span>
        )}
        {state !== 'unchanged' && (
          <span className={`feature-changes__tag feature-changes__tag--${state}`}>{FILE_STATE_TAGS[state]}</span>
        )}
        {counts && state !== 'unchanged' && (
          <span className="feature-changes__counts">
            <span aria-hidden="true">{counts.text}</span>
            <span className="visually-hidden">{counts.label}</span>
          </span>
        )}
      </div>
      {reason && <p className="feature-changes__reason">In this feature — {describeModuleReason(reason)}</p>}
      {lastChange && <p className="feature-changes__last-change">{lastChange}</p>}
      {state === 'unchanged' && (
        <p className="feature-changes__same">No difference now: the file is the same as at your last view.</p>
      )}
      {isOpen && parts && (
        <div className="feature-changes__parts">
          {parts.map((part) => (
            <div key={`${part.oldLine}-${part.newLine}`} className="feature-changes__part">
              <p className="feature-changes__part-head">{describePartHead(part)}</p>
              <div className="feature-changes__lines">
                {listKeyedDiffLines(part).map(({ key, line }) => (
                  <ChangedLine key={key} line={line} />
                ))}
              </div>
            </div>
          ))}
          {!isFull && lineCount > SHOWN_LINE_LIMIT && (
            <button type="button" className="page-button" onClick={onShowAllClick}>
              Show all {lineCount} lines
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/** A line of a part: `ins` for an added line, `del` for a removed line, with a visible sign. */
function ChangedLine({ line: { kind, text } }: { line: DiffLine }) {
  const content = (
    <>
      <span className="feature-changes__sign">{LINE_SIGNS[kind]}</span>
      {text}
    </>
  );
  const className = `feature-changes__line feature-changes__line--${kind}`;
  if (kind === 'added') return <ins className={className}>{content}</ins>;
  if (kind === 'removed') return <del className={className}>{content}</del>;
  return <span className={className}>{content}</span>;
}

/** The set with the item added, or without it when it has the item. */
function toggleItem(items: ReadonlySet<string>, item: string): ReadonlySet<string> {
  const toggled = new Set(items);
  if (!toggled.delete(item)) toggled.add(item);
  return toggled;
}
