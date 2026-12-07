import { Highlight, type Token, themes } from 'prism-react-renderer';
import { useEffect, useId, useState } from 'react';
import type {
  DiffLine,
  DiffPart,
  FeatureChangeGroup,
  FeatureChanges,
  FileChangeState,
} from '../../../code-map-contract/feature-changes-schema.ts';
import {
  countDiffLines,
  cutDiffParts,
  describeChangeRange,
  describeChangesProblem,
  describeFunctionName,
  describeLastChange,
  describeLineCounts,
  describePartHead,
  FILE_STATE_TAGS,
  findCodeLanguage,
  listChangedModules,
  numberDiffLines,
  SHOWN_LINE_LIMIT,
} from './describe-feature-changes.ts';
import type { AffectedFeature } from './find-affected-features.ts';
import { type FeatureListItem, formatFeaturePath } from './list-features.ts';
import { requestFeatureChanges } from './request-feature-changes.ts';
import type { ShownMap } from './request-feature-review.ts';
import { useMediaQuery } from './use-media-query.ts';

interface Props {
  /** The selected feature. */
  feature: FeatureListItem;
  /** The map that the page shows: the server finds the feature in it. */
  shownMap: ShownMap;
  /** The ids of the marked features of the map: a review changes them, and the panel loads the changes again. */
  marksKey: string;
  /** The features that call the changed functions of the groups (`findAffectedFeatures`). */
  findAffected: (groups: readonly FeatureChangeGroup[]) => AffectedFeature[];
  /** A click on an affected feature selects it. */
  onFeatureSelect: (featureId: string) => void;
  onClose: () => void;
}

type ChangesLoad =
  | { kind: 'loading' }
  | { kind: 'loaded'; changes: FeatureChanges }
  | { kind: 'failed'; message: string };

const LINE_SIGNS: Readonly<Record<DiffLine['kind'], string>> = { added: '+', removed: '−', context: ' ' };

// The panel «Changes» (S53): «Show the changes» of a changed feature opens it (S54). It shows which modules of the
// feature and of the features below it changed since the last view, and the changed code of each changed function, as the diff
// of an editor: the old and the new line numbers, the added lines in green with «+», the removed lines in red
// with «−», and the colors of the code. Below the code: the features that call the changed functions.
export function FeatureChangesView({ feature, shownMap, marksKey, findAffected, onFeatureSelect, onClose }: Props) {
  const titleId = useId();
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<ChangesLoad>({ kind: 'loading' });
  const { commit } = shownMap;
  const entries = shownMap.entries.join('\n');

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` and `marksKey` only start the load again.
  useEffect(() => {
    const request = new AbortController();
    setLoad({ kind: 'loading' });
    requestFeatureChanges({ featureId: feature.id, commit, entries: entries.split('\n') }, request.signal)
      .then((changes) => {
        if (!request.signal.aborted) setLoad({ kind: 'loaded', changes });
      })
      .catch((error: unknown) => {
        if (request.signal.aborted) return;
        setLoad({ kind: 'failed', message: error instanceof Error ? error.message : String(error) });
      });
    return () => request.abort();
  }, [feature.id, commit, entries, attempt, marksKey]);

  return (
    <aside className="feature-changes-view" aria-labelledby={titleId}>
      <div className="feature-changes-view__header">
        <h2 id={titleId} className="feature-changes-view__title">
          Changes in {formatFeaturePath(feature)}
        </h2>
        <button type="button" className="page-button" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="feature-changes-view__body" aria-busy={load.kind === 'loading'}>
        {load.kind === 'loading' && <p role="status">Loading the changes…</p>}
        {load.kind === 'failed' && (
          <p role="status" className="feature-changes-view__problem">
            The changes cannot be loaded: {load.message.replace(/\.$/, '')}.{' '}
            <button type="button" className="page-button" onClick={() => setAttempt((count) => count + 1)}>
              Try again
            </button>
          </p>
        )}
        {load.kind === 'loaded' && load.changes.groups.length === 0 && (
          <p className="feature-changes-view__none">No change since your last view.</p>
        )}
        {load.kind === 'loaded' && load.changes.groups.length > 0 && (
          <LoadedChanges
            changes={load.changes}
            selectedId={feature.id}
            affected={findAffected(load.changes.groups)}
            onFeatureSelect={onFeatureSelect}
          />
        )}
      </div>
    </aside>
  );
}

interface LoadedChangesProps {
  changes: FeatureChanges;
  selectedId: string;
  affected: readonly AffectedFeature[];
  onFeatureSelect: (featureId: string) => void;
}

/** «Changed modules», the changed code of each group, and «Affected». */
function LoadedChanges({ changes, selectedId, affected, onFeatureSelect }: LoadedChangesProps) {
  const { groups, commit } = changes;
  const hasOtherFeatures = groups.some(({ featureId }) => featureId !== selectedId);
  return (
    <>
      <section className="feature-changes-view__section">
        <h3 className="feature-changes-view__heading">Changed modules</h3>
        <ul className="feature-changes-view__modules">
          {listChangedModules(groups).map(({ file, functions }) => (
            <li key={file}>
              <code>{file}</code>
              {functions.length > 0 && (
                <span className="feature-changes-view__module-functions">
                  {' — '}
                  {functions
                    .map(({ name, featureName }) => (hasOtherFeatures ? `${name} (${featureName})` : name))
                    .join(', ')}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
      {groups.map((group) => (
        <ChangeGroup key={group.featureId} group={group} commit={commit} isNamed={hasOtherFeatures} />
      ))}
      {affected.length > 0 && (
        <section className="feature-changes-view__section">
          <h3 className="feature-changes-view__heading">Affected</h3>
          <p className="feature-changes-view__note">These features call the changed functions.</p>
          <ul className="feature-changes-view__affected">
            {affected.map(({ featureId, featureName, calls }) => (
              <li key={featureId}>
                <button type="button" className="feature-changes-view__link" onClick={() => onFeatureSelect(featureId)}>
                  {featureName}
                </button>
                <span className="feature-changes-view__calls">
                  {' — calls '}
                  {calls.map(({ name, callerFile }) => `${name}() in ${callerFile}`).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** The changes of one marked feature: its name when the panel shows more than one feature, then its changed code. */
function ChangeGroup({ group, commit, isNamed }: { group: FeatureChangeGroup; commit: string; isNamed: boolean }) {
  const range = describeChangeRange(group, commit);
  const problem = describeChangesProblem(group);
  return (
    <section className="feature-changes-view__section">
      {isNamed && (
        <h3 className="feature-changes-view__heading">
          {group.featureName} · {group.change === 'new' ? 'new feature' : 'changed'}
        </h3>
      )}
      {range && <p className="feature-changes-view__note">{range}</p>}
      {problem && <p className="feature-changes-view__problem">{problem}</p>}
      {group.functions.map((change) => (
        <ChangedCode
          key={`${change.file}:${change.line}`}
          title={describeFunctionName(change)}
          file={change.file}
          state={change.state}
          counts={change}
          parts={change.parts}
          lastChange={describeLastChange(change)}
        />
      ))}
      {group.files.map((change) => (
        <ChangedCode
          key={change.file}
          file={change.file}
          state={change.state}
          counts={change.diff}
          parts={change.diff?.parts ?? []}
          lastChange={describeLastChange(change)}
        />
      ))}
    </section>
  );
}

interface ChangedCodeProps {
  /** The name of the changed function. Absent: a file of a mark of the rule by file. */
  title?: string | undefined;
  file: string;
  state: FileChangeState;
  counts: { addedLineCount: number; removedLineCount: number } | undefined;
  parts: readonly DiffPart[];
  lastChange: string | undefined;
}

/** A changed function, or a changed file: its head, then its lines as the diff of an editor. */
function ChangedCode({ title, file, state, counts, parts, lastChange }: ChangedCodeProps) {
  const [isFull, setIsFull] = useState(false);
  const lineCount = countDiffLines(parts);
  const lineCounts = counts && describeLineCounts({ ...counts, parts: [] });
  return (
    <article className="feature-changes-view__code">
      <h4 className="feature-changes-view__code-head">
        <code>{file}</code>
        {title && <span> · {title}</span>}
        {state !== 'unchanged' && (
          <span className={`feature-changes__tag feature-changes__tag--${state}`}>{FILE_STATE_TAGS[state]}</span>
        )}
        {lineCounts && state !== 'unchanged' && (
          <span className="feature-changes__counts">
            <span aria-hidden="true">{lineCounts.text}</span>
            <span className="visually-hidden">{lineCounts.label}</span>
          </span>
        )}
      </h4>
      {lastChange && <p className="feature-changes-view__note">{lastChange}</p>}
      {state === 'unchanged' && (
        <p className="feature-changes-view__note">No difference now: the code is the same as at your last view.</p>
      )}
      {/* For example, the last commit of the file when git does not know the commit of the last view (qa of S53). */}
      {state !== 'unchanged' && parts.length === 0 && (
        <p className="feature-changes-view__note">Git shows no changed line of this {title ? 'function' : 'file'}.</p>
      )}
      {(isFull ? parts : cutDiffParts(parts, SHOWN_LINE_LIMIT)).map((part) => (
        <CodeDiff key={`${part.oldLine}-${part.newLine}`} part={part} file={file} />
      ))}
      {!isFull && lineCount > SHOWN_LINE_LIMIT && (
        <button type="button" className="page-button" onClick={() => setIsFull(true)}>
          Show all {lineCount} lines
        </button>
      )}
    </article>
  );
}

/** A part as the diff of an editor: the old and the new line numbers, the sign and the code with its colors. */
function CodeDiff({ part, file }: { part: DiffPart; file: string }) {
  const isDark = useMediaQuery('(prefers-color-scheme: dark)');
  const code = part.lines.map(({ text }) => text).join('\n');
  return (
    <div className="code-diff">
      <p className="code-diff__head">{describePartHead(part)}</p>
      <Highlight theme={isDark ? themes.vsDark : themes.vsLight} code={code} language={findCodeLanguage(file)}>
        {({ tokens, getTokenProps }) => (
          <table className="code-diff__lines">
            <tbody>
              {numberDiffLines(part).map(({ key, line, oldNumber, newNumber }, index) => {
                const content = <CodeTokens tokens={tokens[index] ?? []} getTokenProps={getTokenProps} />;
                return (
                  <tr key={key} className={`code-diff__line code-diff__line--${line.kind}`}>
                    <td className="code-diff__number" aria-hidden="true">
                      {oldNumber}
                    </td>
                    <td className="code-diff__number" aria-hidden="true">
                      {newNumber}
                    </td>
                    <td className="code-diff__sign">{LINE_SIGNS[line.kind]}</td>
                    <td className="code-diff__text">
                      {line.kind === 'added' && <ins>{content}</ins>}
                      {line.kind === 'removed' && <del>{content}</del>}
                      {line.kind === 'context' && content}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Highlight>
    </div>
  );
}

interface CodeTokensProps {
  tokens: readonly Token[];
  getTokenProps: (input: { token: Token }) => { className: string; style?: object; children: string };
}

/** The tokens of one line with the colors of the theme. A token has the key of its place in the line. */
function CodeTokens({ tokens, getTokenProps }: CodeTokensProps) {
  let offset = 0;
  const keyed = tokens.map((token) => {
    const key = offset;
    offset += token.content.length;
    return { key, token };
  });
  return keyed.map(({ key, token }) => <span key={key} {...getTokenProps({ token })} />);
}
