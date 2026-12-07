import { useEffect, useId, useRef, useState } from 'react';
import type { TaskCardRecord } from '../../../code-map-contract/task-card-record-schema.ts';
import {
  describeCardPosition,
  describeCardReceiver,
  describeCardSize,
  describeRecordTime,
  describeSelectionWay,
  findFirstPromptLine,
  findSentCards,
} from './describe-task-card.ts';
import { FeatureNameLinks } from './FeatureNameLinks.tsx';
import { listenToTaskCards } from './listen-to-task-cards.ts';

interface Props {
  /** True for a feature that the map of the page has: a click on it selects it. */
  isFeatureOnMap: (featureId: string) => boolean;
  /** A click on a feature of the card selects it on the map. */
  onFeatureSelect: (featureId: string) => void;
  onClose: () => void;
}

type Load = { kind: 'loading' } | { kind: 'loaded'; records: TaskCardRecord[] } | { kind: 'disconnected' };

// The panel «Agent context»: the full text of the card that the hook gave to the agent, open at once. It shows the
// newest card. While the user reads a card, a new card does not replace it: a line tells that a new card came, and
// «Show the new card» shows it. «Older» and «Newer» show the other cards that were sent.
export function AgentContextView({ isFeatureOnMap, onFeatureSelect, onClose }: Props) {
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  // The key of the shown card. Absent: the panel shows the newest card that the page had when it opened.
  const [shownKey, setShownKey] = useState<string | undefined>();
  useEffect(() => {
    title.current?.focus();
  }, []);
  useEffect(
    () =>
      listenToTaskCards({
        onTaskCards: (records) => setLoad({ kind: 'loaded', records }),
        onDisconnect: () => setLoad((previous) => (previous.kind === 'loaded' ? previous : { kind: 'disconnected' })),
      }),
    [],
  );
  return (
    <aside className="feature-changes-view" aria-labelledby={titleId}>
      <div className="feature-changes-view__header">
        <h2 id={titleId} ref={title} tabIndex={-1} className="feature-changes-view__title">
          Agent context
        </h2>
        <button type="button" className="page-button" onClick={onClose}>
          Close
        </button>
      </div>
      <AgentContextBody
        load={load}
        shownKey={shownKey}
        onShownKeyChange={setShownKey}
        isFeatureOnMap={isFeatureOnMap}
        onFeatureSelect={onFeatureSelect}
      />
    </aside>
  );
}

function AgentContextBody({
  load,
  shownKey,
  onShownKeyChange,
  isFeatureOnMap,
  onFeatureSelect,
}: Omit<Props, 'onClose'> & {
  load: Load;
  shownKey: string | undefined;
  onShownKeyChange: (key: string) => void;
}) {
  const cards = load.kind === 'loaded' ? findSentCards(load.records) : [];
  const newestKey = cards[0]?.key;
  // The first card that the panel shows: it stays until the user selects another card.
  useEffect(() => {
    if (shownKey === undefined && newestKey !== undefined) onShownKeyChange(newestKey);
  }, [shownKey, newestKey, onShownKeyChange]);

  if (load.kind === 'loading') return <p role="status">Loading the context…</p>;
  if (load.kind === 'disconnected') {
    return (
      <p role="status" className="feature-changes-view__problem">
        The context cannot be loaded. Check that antatlas-viz runs.
      </p>
    );
  }
  const newest = load.records[0];
  const lastPromptWithoutCard =
    newest !== undefined && 'reason' in newest ? (
      <p className="task-cards-view__meta">
        The last prompt «{findFirstPromptLine(newest.prompt)}» got no card: {newest.reason}
      </p>
    ) : undefined;
  if (cards.length === 0) {
    return (
      <>
        {lastPromptWithoutCard}
        <p className="feature-changes-view__none">
          No context was sent. The hook <code>prompt-hook</code> sends a card before each prompt in a Claude Code
          session of this repo (<code>antatlas-viz setup</code>).
        </p>
      </>
    );
  }
  const foundIndex = cards.findIndex((card) => card.key === (shownKey ?? newestKey));
  const index = Math.max(foundIndex, 0);
  const card = cards[index];
  if (card === undefined) return null;
  const { record } = card;
  const newCard = index > 0 ? cards[0] : undefined;
  const way = describeSelectionWay(record);
  const showCard = (nextIndex: number): void => {
    const next = cards[nextIndex];
    if (next !== undefined) onShownKeyChange(next.key);
  };
  return (
    <>
      <div aria-live="polite">
        {newCard && (
          <p className="agent-context-view__new">
            A new card came at {describeRecordTime(newCard.record.time, new Date())}.{' '}
            <button type="button" className="page-button" onClick={() => showCard(0)}>
              Show the new card
            </button>
          </p>
        )}
      </div>
      {index === 0 && lastPromptWithoutCard}
      <div className="agent-context-view__navigation">
        <button
          type="button"
          className="page-button"
          disabled={index >= cards.length - 1}
          onClick={() => showCard(index + 1)}
        >
          Older
        </button>
        <span className="agent-context-view__position">{describeCardPosition(index, cards.length)}</span>
        <button type="button" className="page-button" disabled={index === 0} onClick={() => showCard(index - 1)}>
          Newer
        </button>
      </div>
      <dl className="agent-context-view__facts">
        <dt>Sent</dt>
        <dd>
          {describeRecordTime(record.time, new Date())} to {describeCardReceiver(record)}
        </dd>
        <dt>Task</dt>
        <dd>{findFirstPromptLine(record.prompt)}</dd>
        <dt>Features</dt>
        <dd>
          <FeatureNameLinks
            features={record.features}
            isFeatureOnMap={isFeatureOnMap}
            onFeatureSelect={onFeatureSelect}
          />
          {way && ` · ${way}`}
        </dd>
        <dt>Size</dt>
        <dd>{describeCardSize(record.bytes)}</dd>
      </dl>
      <p className="task-cards-view__label">The text that the agent got</p>
      <pre className="task-cards-view__text agent-context-view__text">{record.text}</pre>
    </>
  );
}
