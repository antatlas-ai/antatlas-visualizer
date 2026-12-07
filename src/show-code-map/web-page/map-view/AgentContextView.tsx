import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import type { AgentContext, AgentHookKind } from '../../../code-map-contract/agent-context-schema.ts';
import {
  countHooksOn,
  describeHookTime,
  describeRepoCardDelivery,
  describeSettingsFile,
  describeTextLimit,
  describeTextSize,
  findHookStatus,
  measureTextBytes,
  SETUP_MATCHERS,
} from './describe-agent-context.ts';
import { listenToCodeChanges } from './listen-to-code-changes.ts';
import { requestAgentContext } from './request-agent-context.ts';
import { requestFeatureCard } from './request-feature-card.ts';
import type { ShownMap } from './request-feature-review.ts';

/** The feature whose card «Copy for the agent» gives, or why the panel shows no card. */
export type FeatureCardSource =
  | { kind: 'feature'; request: ShownMap & { featureId: string } }
  | { kind: 'no-selection' }
  | { kind: 'no-commit' };

interface Props {
  featureCardSource: FeatureCardSource;
  onClose: () => void;
}

type ContextLoad =
  | { kind: 'loading' }
  | { kind: 'loaded'; context: AgentContext; updatedAt: Date; isLastUpdateFailed: boolean }
  | { kind: 'failed'; message: string };

type FeatureCardLoad = { kind: 'loading' } | { kind: 'loaded'; text: string } | { kind: 'failed'; message: string };

/** The limits of the texts, in bytes: the card of the repo (S67a), the card of a feature (S62b), a report (S57b). */
const REPO_CARD_LIMIT = 4096;
const FEATURE_CARD_LIMIT = 8192;
const REPORT_LIMIT = 2048;

/** The form of a text that a hook gives to the agent. */
function HookForm({ event }: { event: string }) {
  return (
    <>
      Claude Code adds the text to the context of the agent (<code>additionalContext</code> of the hook{' '}
      <code>{event}</code>).
    </>
  );
}

function toMessage(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/\.$/, '');
}

// The panel «Agent context» (S67b): what AntAtlas sends to the coding agent in this repo, in which form and when. The
// header button «Agent context» opens it at the right of the map, in the frame of the panel «Changes». While it is
// open, each change of the code and of the stored map loads the context again: the card of the repo shows the
// uncommitted files of now.
export function AgentContextView({ featureCardSource, onClose }: Props) {
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const [version, setVersion] = useState(0);
  const [load, setLoad] = useState<ContextLoad>({ kind: 'loading' });
  const [featureCard, setFeatureCard] = useState<FeatureCardLoad>({ kind: 'loading' });

  useEffect(() => title.current?.focus(), []);

  useEffect(
    () =>
      listenToCodeChanges({
        onConnect: () => {},
        onCodeChange: () => setVersion((count) => count + 1),
        onMapChange: () => setVersion((count) => count + 1),
      }),
    [],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: `version` only starts the load again.
  useEffect(() => {
    const request = new AbortController();
    requestAgentContext(request.signal)
      .then((context) => setLoad({ kind: 'loaded', context, updatedAt: new Date(), isLastUpdateFailed: false }))
      .catch((error: unknown) => {
        if (request.signal.aborted) return;
        // A failed live update keeps the texts of the last load.
        setLoad((previous) =>
          previous.kind === 'loaded'
            ? { ...previous, isLastUpdateFailed: true }
            : { kind: 'failed', message: toMessage(error) },
        );
      });
    return () => request.abort();
  }, [version]);

  const cardRequest = featureCardSource.kind === 'feature' ? featureCardSource.request : undefined;
  const cardKey = cardRequest && [cardRequest.featureId, cardRequest.commit, ...cardRequest.entries].join('\n');
  const shownCardKey = useRef<string | undefined>(undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `cardKey` tells the request, and `version` loads it again.
  useEffect(() => {
    if (!cardRequest) return;
    // Another feature: the card of the last feature goes away. A live update keeps the card until the new text comes.
    if (shownCardKey.current !== cardKey) setFeatureCard({ kind: 'loading' });
    shownCardKey.current = cardKey;
    let isCurrent = true;
    requestFeatureCard(cardRequest)
      .then((text) => isCurrent && setFeatureCard({ kind: 'loaded', text }))
      .catch((error: unknown) => isCurrent && setFeatureCard({ kind: 'failed', message: toMessage(error) }));
    return () => {
      isCurrent = false;
    };
  }, [cardKey, version]);

  return (
    <aside className="feature-changes-view agent-context-view" aria-labelledby={titleId}>
      <div className="feature-changes-view__header">
        <h2 id={titleId} ref={title} tabIndex={-1} className="feature-changes-view__title">
          What AntAtlas sends to the agent
        </h2>
        <button type="button" className="page-button" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="feature-changes-view__body" aria-busy={load.kind === 'loading'}>
        {load.kind === 'loading' && <p role="status">Loading the agent context…</p>}
        {load.kind === 'failed' && (
          <p role="status" className="feature-changes-view__problem">
            The agent context did not load: {load.message}.{' '}
            <button type="button" className="page-button" onClick={() => setVersion((count) => count + 1)}>
              Try again
            </button>
          </p>
        )}
        {load.kind === 'loaded' && (
          <LoadedContext
            context={load.context}
            updatedAt={load.updatedAt}
            isLastUpdateFailed={load.isLastUpdateFailed}
            featureCardSource={featureCardSource}
            featureCard={featureCard}
          />
        )}
        <p className="feature-changes-view__note">
          Only Claude Code runs these hooks. Codex gets only a copied feature card.
        </p>
      </div>
    </aside>
  );
}

interface LoadedContextProps {
  context: AgentContext;
  updatedAt: Date;
  isLastUpdateFailed: boolean;
  featureCardSource: FeatureCardSource;
  featureCard: FeatureCardLoad;
}

/** The status line and the four blocks: one for each send of AntAtlas to the agent. */
function LoadedContext({ context, updatedAt, isLastUpdateFailed, featureCardSource, featureCard }: LoadedContextProps) {
  const { repoCard } = context;
  const hasNoMap = 'problem' in repoCard && repoCard.problem === 'no-map';
  return (
    <>
      <p className="agent-context-view__status">
        Hooks on in this repo: {countHooksOn(context)} of 3 ·{' '}
        <span aria-live="polite">
          Updated at {updatedAt.toLocaleTimeString()}
          {isLastUpdateFailed && ' · Not current: the last update failed.'}
        </span>
      </p>
      <ContextBlock
        heading="At the start of a session"
        when={describeHookTime('session-hook', findHookMatcher(context, 'session-hook'))}
        form={<HookForm event="SessionStart" />}
        hook={<HookStatusText context={context} kind="session-hook" />}
        size={'text' in repoCard ? describeTextSize(measureTextBytes(repoCard.text), REPO_CARD_LIMIT) : undefined}
      >
        {'text' in repoCard ? (
          <>
            <CardText label="Text of the repo card" text={repoCard.text} />
            <p className="feature-changes-view__note">
              {describeRepoCardDelivery(findHookStatus(context, 'session-hook').state)}
            </p>
          </>
        ) : repoCard.problem === 'no-map' ? (
          <p className="feature-changes-view__note">
            The agent gets no repo card now: the repo has no stored map. Store the map with{' '}
            <code className="agent-context-view__command">{context.buildCommand}</code>
          </p>
        ) : (
          <p className="feature-changes-view__note">The agent gets no repo card now: git cannot read the repo.</p>
        )}
      </ContextBlock>
      <ContextBlock
        heading='On "Copy for the agent"'
        when='When you click "Copy for the agent" in the panel of a feature.'
        form="You paste it into the prompt of the agent (Claude Code or Codex)."
        hook="No hook."
        size={
          featureCardSource.kind === 'feature' && featureCard.kind === 'loaded'
            ? describeTextSize(measureTextBytes(featureCard.text), FEATURE_CARD_LIMIT)
            : undefined
        }
      >
        <FeatureCardText source={featureCardSource} card={featureCard} />
      </ContextBlock>
      <ContextBlock
        heading="After an edit of a function"
        when={describeHookTime('edit-hook', findHookMatcher(context, 'edit-hook'))}
        form={<HookForm event="PostToolUse" />}
        hook={<HookStatusText context={context} kind="edit-hook" />}
        size={describeTextLimit(REPORT_LIMIT)}
      >
        <p className="feature-changes-view__note">
          The text depends on the edit. It starts with "The impact of the edit of &lt;file&gt; &lt;lines&gt;", and it
          has {describeTextLimit(REPORT_LIMIT)}.{hasNoMap && ' It needs a stored map too.'}
        </p>
      </ContextBlock>
      <ContextBlock
        heading="After a search for a function name"
        when={describeHookTime('search-hook', findHookMatcher(context, 'search-hook'))}
        form={<HookForm event="PostToolUse" />}
        hook={<HookStatusText context={context} kind="search-hook" />}
        size={describeTextLimit(REPORT_LIMIT)}
      >
        <p className="feature-changes-view__note">
          The text depends on the search. It starts with "The functions of the map with the searched name", and it has{' '}
          {describeTextLimit(REPORT_LIMIT)}.{hasNoMap && ' It needs a stored map too.'}
        </p>
      </ContextBlock>
    </>
  );
}

/** The matcher of the first installed hook of the kind, else the matcher that `setup` writes. */
function findHookMatcher(context: AgentContext, kind: AgentHookKind): string | undefined {
  const hook = context.hooks.find((installed) => installed.kind === kind);
  return hook ? hook.matcher : SETUP_MATCHERS[kind];
}

interface ContextBlockProps {
  heading: string;
  when: string;
  form: ReactNode;
  hook: ReactNode;
  /** Absent: the panel has no text of this send now. */
  size: string | undefined;
  children: ReactNode;
}

function ContextBlock({ heading, when, form, hook, size, children }: ContextBlockProps) {
  return (
    <section className="feature-changes-view__section agent-context-view__block">
      <h3 className="feature-changes-view__heading">{heading}</h3>
      <dl className="agent-context-view__facts">
        <dt>When</dt>
        <dd>{when}</dd>
        <dt>Form</dt>
        <dd>{form}</dd>
        <dt>Hook</dt>
        <dd>{hook}</dd>
        <dt>Size</dt>
        <dd>{size ?? '—'}</dd>
      </dl>
      {children}
    </section>
  );
}

/** «On» with the settings file, «Off» with the command `setup`, or a settings file that the server cannot read. */
function HookStatusText({ context, kind }: { context: AgentContext; kind: AgentHookKind }) {
  const status = findHookStatus(context, kind);
  if (status.state === 'on') {
    const files = [...new Set(status.hooks.map(({ settingsFile }) => settingsFile))];
    return <>{files.map((file) => `On · ${describeSettingsFile(file)}`).join('; ')}</>;
  }
  if (status.state === 'unknown') {
    return (
      <>
        {status.problems.map(({ settingsFile, problem }) => (
          <span key={settingsFile} className="agent-context-view__line">
            Cannot read {settingsFile}: {problem.replace(/\.$/, '')}. AntAtlas does not know if the hook is on.
          </span>
        ))}
      </>
    );
  }
  return (
    <>
      <span className="agent-context-view__line">Off in this repo: the agent does not get it. Add the hooks with</span>
      <code className="agent-context-view__command">{context.setupCommand}</code>
    </>
  );
}

function FeatureCardText({ source, card }: { source: FeatureCardSource; card: FeatureCardLoad }) {
  if (source.kind === 'no-commit') {
    return <p className="feature-changes-view__note">This map is not stored, so "Copy for the agent" is off.</p>;
  }
  if (source.kind === 'no-selection') {
    return <p className="feature-changes-view__note">Select a feature on the map to see its card.</p>;
  }
  if (card.kind === 'loading') return <p className="feature-changes-view__note">Loading the feature card…</p>;
  if (card.kind === 'failed') {
    return <p className="feature-changes-view__problem">The feature card did not load: {card.message}.</p>;
  }
  return <CardText label="Text of the feature card" text={card.text} />;
}

/** The exact text of a card, with its own scroll. */
function CardText({ label, text }: { label: string; text: string }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the text scrolls, and the keyboard must reach it.
    <section className="agent-context-view__text" tabIndex={0} aria-label={label}>
      <pre>{text}</pre>
    </section>
  );
}
