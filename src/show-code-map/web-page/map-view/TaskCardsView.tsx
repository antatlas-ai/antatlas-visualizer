import { type FormEvent, useEffect, useId, useState } from 'react';
import type { TaskCardDecision, TaskCardRecord } from '../../../code-map-contract/task-card-record-schema.ts';
import {
  describeCardSize,
  describeRecordAgent,
  describeRecordTime,
  describeSelectionWay,
  findFirstPromptLine,
} from './describe-task-card.ts';
import { listenToTaskCards } from './listen-to-task-cards.ts';
import { requestTaskCardPreview } from './request-task-card-preview.ts';

interface Props {
  /** True for a feature that the map of the page has: a click on it selects it. */
  isFeatureOnMap: (featureId: string) => boolean;
  /** A click on a feature of a card selects it on the map. */
  onFeatureSelect: (featureId: string) => void;
  onClose: () => void;
}

type Tab = 'sent' | 'preview';

type SentLoad = { kind: 'loading' } | { kind: 'loaded'; records: TaskCardRecord[] } | { kind: 'disconnected' };

type PreviewState =
  | { kind: 'idle' }
  | { kind: 'selecting' }
  | { kind: 'done'; decision: TaskCardDecision }
  | { kind: 'failed'; message: string };

// The panel «Task cards» (S68d): the button «Task cards» of the header opens it in the place of the panel «Changes».
// «Sent» shows the cards that the hook before each prompt gave to the agent, live. «Preview» shows the card of a typed
// task, the same as `context --task` gives.
export function TaskCardsView({ isFeatureOnMap, onFeatureSelect, onClose }: Props) {
  const titleId = useId();
  const [tab, setTab] = useState<Tab>('sent');
  return (
    <aside className="feature-changes-view task-cards-view" aria-labelledby={titleId}>
      <div className="feature-changes-view__header">
        <h2 id={titleId} className="feature-changes-view__title">
          Task cards
        </h2>
        <button type="button" className="page-button" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="task-cards-view__tabs" role="tablist" aria-label="Task cards">
        {(['sent', 'preview'] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            className="page-button task-cards-view__tab"
            onClick={() => setTab(name)}
          >
            {name === 'sent' ? 'Sent' : 'Preview'}
          </button>
        ))}
      </div>
      {/* «Sent» stays mounted: its connection and its open records stay when the user looks at «Preview». */}
      <div role="tabpanel" hidden={tab !== 'sent'}>
        <SentCards isFeatureOnMap={isFeatureOnMap} onFeatureSelect={onFeatureSelect} />
      </div>
      <div role="tabpanel" hidden={tab !== 'preview'}>
        <CardPreview isFeatureOnMap={isFeatureOnMap} onFeatureSelect={onFeatureSelect} />
      </div>
    </aside>
  );
}

type FeatureLinks = Pick<Props, 'isFeatureOnMap' | 'onFeatureSelect'>;

/** The records of `task-cards.jsonl`, the newest first. A new record comes with no reload. */
function SentCards({ isFeatureOnMap, onFeatureSelect }: FeatureLinks) {
  const [load, setLoad] = useState<SentLoad>({ kind: 'loading' });
  const [openKey, setOpenKey] = useState<string | undefined>();
  useEffect(
    () =>
      listenToTaskCards({
        onTaskCards: (records) => setLoad({ kind: 'loaded', records }),
        // The records that the page has stay: the browser connects again and gets the records again.
        onDisconnect: () => setLoad((previous) => (previous.kind === 'loaded' ? previous : { kind: 'disconnected' })),
      }),
    [],
  );
  if (load.kind === 'loading') return <p role="status">Loading the task cards…</p>;
  if (load.kind === 'disconnected') {
    return (
      <p role="status" className="feature-changes-view__problem">
        The task cards cannot be loaded. Check that antatlas-viz runs.
      </p>
    );
  }
  if (load.records.length === 0) {
    return (
      <p className="feature-changes-view__none">
        No card was sent. The hook <code>prompt-hook</code> writes a record for each prompt in a Claude Code session of
        this repo (<code>antatlas-viz setup</code>).
      </p>
    );
  }
  const now = new Date();
  return (
    <ul className="task-cards-view__records">
      {load.records.map((record) => {
        const key = `${record.time}-${record.sessionId}`;
        const isOpen = openKey === key;
        const agent = describeRecordAgent(record);
        return (
          <li key={key} className="task-cards-view__record">
            <button
              type="button"
              className="task-cards-view__record-head"
              aria-expanded={isOpen}
              onClick={() => setOpenKey(isOpen ? undefined : key)}
            >
              <span className="task-cards-view__time">{describeRecordTime(record.time, now)}</span>
              {agent !== undefined && <span className="task-cards-view__agent">{agent}</span>}
              <span className="task-cards-view__prompt">{findFirstPromptLine(record.prompt)}</span>
            </button>
            <DecisionSummary decision={record} isFeatureOnMap={isFeatureOnMap} onFeatureSelect={onFeatureSelect} />
            {isOpen && (
              <div className="task-cards-view__full">
                <p className="task-cards-view__label">Prompt (the first 200 characters)</p>
                <pre className="task-cards-view__text">{record.prompt}</pre>
                {'text' in record && (
                  <>
                    <p className="task-cards-view__label">Card</p>
                    <pre className="task-cards-view__text">{record.text}</pre>
                  </>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A field for the text of a task, and the card that the agent gets for it. */
function CardPreview({ isFeatureOnMap, onFeatureSelect }: FeatureLinks) {
  const fieldId = useId();
  const [task, setTask] = useState('');
  const [preview, setPreview] = useState<PreviewState>({ kind: 'idle' });
  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (preview.kind === 'selecting' || task.trim() === '') return;
    setPreview({ kind: 'selecting' });
    requestTaskCardPreview(task)
      .then((decision) => setPreview({ kind: 'done', decision }))
      .catch((error: unknown) =>
        setPreview({ kind: 'failed', message: error instanceof Error ? error.message : String(error) }),
      );
  };
  return (
    <form className="task-cards-view__preview" onSubmit={onSubmit}>
      <label htmlFor={fieldId} className="task-cards-view__label">
        The text of a task
      </label>
      <textarea
        id={fieldId}
        className="task-cards-view__field"
        rows={4}
        value={task}
        onChange={(event) => setTask(event.target.value)}
        placeholder="For example: show the callers of a function in the panel of a feature"
      />
      <button
        type="submit"
        className="page-button"
        disabled={preview.kind === 'selecting' || task.trim() === ''}
        aria-describedby={`${fieldId}-status`}
      >
        Show the card
      </button>
      <div id={`${fieldId}-status`} aria-live="polite">
        {preview.kind === 'selecting' && <p role="status">Selecting…</p>}
        {preview.kind === 'failed' && (
          <p className="feature-changes-view__problem">The card cannot be made: {preview.message}</p>
        )}
      </div>
      {preview.kind === 'done' && (
        <div className="task-cards-view__record">
          <DecisionSummary
            decision={preview.decision}
            isFeatureOnMap={isFeatureOnMap}
            onFeatureSelect={onFeatureSelect}
          />
          {'text' in preview.decision && <pre className="task-cards-view__text">{preview.decision.text}</pre>}
        </div>
      )}
    </form>
  );
}

/** The features, the size and the way of a card, or «No card» and its reason. */
function DecisionSummary({ decision, isFeatureOnMap, onFeatureSelect }: FeatureLinks & { decision: TaskCardDecision }) {
  const way = describeSelectionWay(decision);
  if ('reason' in decision) {
    return (
      <p className="task-cards-view__meta">
        <strong>No card</strong>: {decision.reason}
        {way && ` · ${way}`}
      </p>
    );
  }
  return (
    <p className="task-cards-view__meta">
      <FeatureNameLinks
        features={decision.features}
        isFeatureOnMap={isFeatureOnMap}
        onFeatureSelect={onFeatureSelect}
      />
      {` · ${describeCardSize(decision.bytes)}`}
      {way && ` · ${way}`}
    </p>
  );
}

/** The names of the features of a card: a feature of the map of the page is a link that selects it on the map. */
export function FeatureNameLinks({
  features,
  isFeatureOnMap,
  onFeatureSelect,
}: FeatureLinks & { features: { id: string; name: string }[] }) {
  return features.map((feature, index) => (
    <span key={feature.id}>
      {index > 0 && ', '}
      {isFeatureOnMap(feature.id) ? (
        <button
          type="button"
          className="feature-changes-view__link"
          onClick={() => onFeatureSelect(feature.id)}
          title="Select it on the map"
        >
          {feature.name}
        </button>
      ) : (
        <span title="This feature is not on the map of the page now">{feature.name}</span>
      )}
    </span>
  ));
}
