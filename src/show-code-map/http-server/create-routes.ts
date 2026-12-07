import { serveStatic } from '@hono/node-server/serve-static';
import { type Context, Hono } from 'hono';
import { type SSEStreamingApi, streamSSE } from 'hono/streaming';
import { z } from 'zod';
import { AGENT_SEARCH_EVENT } from '../../code-map-contract/agent-search-event-schema.ts';
import type { CodeMap } from '../../code-map-contract/code-map-schema.ts';
import { CommitIdSchema, type FeatureChanges } from '../../code-map-contract/feature-changes-schema.ts';
import type { MapUpdateStatus } from '../../code-map-contract/map-update-status-schema.ts';
import { TASK_CARDS_EVENT, type TaskCardDecision } from '../../code-map-contract/task-card-record-schema.ts';
import { hostGuard } from './host-guard.ts';
import { originGuard } from './origin-guard.ts';
import { type AgentSearchFeed, queueAgentSearches } from './share-agent-searches.ts';
import { type CodeChangeFeed, queueCodeChanges } from './share-code-changes.ts';
import { queueTaskCards, type TaskCardFeed } from './share-task-cards.ts';

export interface RouteDependencies {
  /** Gives the map of the repo: the stored map, or a map that the engine builds in memory. */
  loadMap: () => CodeMap | Promise<CodeMap>;
  /** Tells whether the stored map needs an update, and whether the update can start now. */
  loadMapStatus: () => MapUpdateStatus | Promise<MapUpdateStatus>;
  /**
   * Builds and stores the map, and names the new features. Gives the status when the update cannot
   * start now. `namingProblem` tells why a new feature has no name: the map is stored all the same.
   */
  updateMap: () => Promise<
    { isUpdated: true; map: CodeMap; namingProblem?: string } | { isUpdated: false; status: MapUpdateStatus }
  >;
  /**
   * Removes the mark `change` of a feature from the stored map: the user reviewed it. `commit` and
   * `entries` tell the map that the page shows. `problem` tells why the mark stays.
   */
  reviewFeature: (request: FeatureReviewRequest) => ReviewResult | Promise<ReviewResult>;
  /**
   * Removes the mark `change` of each feature of `featureIds` from the stored map in one write: the
   * user reviewed all of the marked features that the page shows (S33). `commit` and `entries` tell
   * the map that the page shows.
   */
  reviewAllFeatures: (request: AllFeaturesReviewRequest) => ReviewResult | Promise<ReviewResult>;
  /**
   * Gives the changed lines of a new or changed feature since the last view of the user (S50).
   * `commit` and `entries` tell the map that the page shows. `isMapChanged`: the page shows another map.
   */
  readFeatureChanges: (request: FeatureChangesRequest) => FeatureChangesResult | Promise<FeatureChangesResult>;
  /**
   * Gives the card of a feature for a coding agent (S62d): the button «Copy for the agent» of the panel. `commit` and
   * `entries` tell the map that the page shows. `isMapChanged`: the page shows another map.
   */
  readFeatureCard: (request: FeatureCardRequest) => FeatureCardResult | Promise<FeatureCardResult>;
  /** The changes of the code that the observer tells: `GET /api/map/events` gives them to each open page. */
  codeChanges: CodeChangeFeed;
  /** The searches of the agents in the repo: `GET /api/agent-searches/events` gives them to each open page (S31). */
  agentSearches: AgentSearchFeed;
  /** The records of the hook before a prompt: `GET /api/task-cards/events` gives them to each open page (S68d). */
  taskCards: TaskCardFeed;
  /**
   * Gives the card of a typed task, as `context --task` gives it (S68d): the panel «Task cards» → «Preview». The entry
   * point gives it: the server does not import the feature that makes the card.
   */
  previewTaskCard: (task: string) => Promise<TaskCardDecision>;
  /**
   * Gives the report of the meter for a period, as `meter` prints it: the panel «Meter». The times are in
   * milliseconds. The entry point gives it: the server does not import the meter.
   */
  measureAgentWork: (period: AgentWorkPeriod) => string | Promise<string>;
  /** The built page (dist/web). Absent in dev, where Vite serves the page. */
  webFolder?: string;
}

/** The map that the page shows: its commit and its entry files. */
const ShownMapRequestSchema = z.object({
  commit: z.string().min(1),
  entries: z.array(z.string().min(1)).min(1),
});
/** The body of `POST /api/features/review`: the feature that the user reviewed, in the map of this commit and entry files. */
const FeatureReviewRequestSchema = ShownMapRequestSchema.extend({ featureId: z.string().min(1) });
export type FeatureReviewRequest = z.infer<typeof FeatureReviewRequestSchema>;
/** The body of `POST /api/features/review-all`: the features that the page shows with a mark, in the map of this commit and entry files. */
const AllFeaturesReviewRequestSchema = ShownMapRequestSchema.extend({
  featureIds: z.array(z.string().min(1)).min(1),
});
export type AllFeaturesReviewRequest = z.infer<typeof AllFeaturesReviewRequestSchema>;
/** The query of `GET /api/features/changes`: a feature of the map of this commit and entry files (S50). */
const FeatureChangesRequestSchema = ShownMapRequestSchema.extend({
  commit: CommitIdSchema,
  featureId: z.string().min(1),
});
export type FeatureChangesRequest = z.infer<typeof FeatureChangesRequestSchema>;
/** The query of `GET /api/features/card`: the same as the query of `GET /api/features/changes` (S62d). */
export type FeatureCardRequest = FeatureChangesRequest;
/** The answer of the two routes to a query that `FeatureChangesRequestSchema` refuses. */
const SHOWN_FEATURE_QUERY_ERROR = 'Give "featureId", a commit id and "entries".';
type ReviewResult = { isReviewed: true } | { isReviewed: false; problem: string };
type FeatureChangesResult = { changes: FeatureChanges } | { problem: string; isMapChanged: boolean };
type FeatureCardResult = { text: string } | { problem: string; isMapChanged: boolean };
/** The longest text of a task in the preview: the hook gets the prompts of a user, not files. */
const MAX_PREVIEW_TASK_LENGTH = 20_000;
/** The body of `POST /api/task-card/preview` (S68d): the text of a task. */
const TaskCardPreviewRequestSchema = z.object({ task: z.string().min(1).max(MAX_PREVIEW_TASK_LENGTH) });

/** The period of the meter: each time in milliseconds, or absent for no limit. */
export interface AgentWorkPeriod {
  since?: number;
  until?: number;
  compare?: number;
}
/** A date of the body of `POST /api/meter`: a text that `Date.parse` reads. */
const MeterDateSchema = z
  .string()
  .max(64)
  .refine((text) => !Number.isNaN(Date.parse(text)), 'not a date')
  .transform((text) => Date.parse(text))
  .optional();
/** The body of `POST /api/meter`: the dates of the period, each optional. */
const MeterRequestSchema = z.object({ since: MeterDateSchema, until: MeterDateSchema, compare: MeterDateSchema });

export function createRoutes(dependencies: RouteDependencies): Hono {
  const app = new Hono();
  // The page starts an update itself. Two pages, or a page that the user opens again during an
  // update, must not run two updates at the same time: a request gets the result of the running one.
  const mapUpdate = shareRunningCall(dependencies.updateMap);
  app.use('*', hostGuard);
  app.get('/api/map', (context) => respond(context, 'cannot build the map', dependencies.loadMap));
  // During an update, a page that opens gets the map before the namer: the status tells it to
  // wait for the update.
  app.get('/api/map/status', (context) =>
    respond(context, 'cannot read the status of the map', async () => {
      const status = await dependencies.loadMapStatus();
      return mapUpdate.isRunning() ? { ...status, isUpdating: true } : status;
    }),
  );
  // The page starts the update when the stored map is old: the update writes
  // `.antatlas/map.json` into the repo. The namer can take a minute: the answer comes after it.
  app.post('/api/map/build', originGuard, (context) =>
    respond(context, 'cannot update the map', async () => {
      // A page can ask after the end of the update that its status told: a current map needs no
      // new build.
      if (!mapUpdate.isRunning()) {
        const status = await dependencies.loadMapStatus();
        if (status.reasons.length === 0) return { map: await dependencies.loadMap() };
      }
      const result = await mapUpdate.run();
      if (result.isUpdated) return { map: result.map, namingProblem: result.namingProblem };
      return context.json({ error: 'The map cannot be stored now.', status: result.status }, 409);
    }),
  );
  // The page gets each change of the code at once (server-sent events), and checks the stored map.
  // The server does not start the update itself: the page decides (S22).
  app.get('/api/map/events', (context) =>
    streamEvents(context, (stream) =>
      dependencies.codeChanges.subscribe({
        onCodeChange: queueCodeChanges((event) => stream.writeSSE({ event, data: '' })),
        // The server stops: the stream ends at once, also when the page does not read.
        onEnd: () => stream.abort(),
      }),
    ),
  );
  // The page gets each search of an agent in the repo at once: its start, then its end (S31).
  app.get('/api/agent-searches/events', (context) =>
    streamEvents(context, (stream) =>
      dependencies.agentSearches.subscribe({
        onAgentSearch: queueAgentSearches((event) =>
          stream.writeSSE({ event: AGENT_SEARCH_EVENT, data: JSON.stringify(event) }),
        ),
        onEnd: () => stream.abort(),
      }),
    ),
  );
  // The panel «Task cards» → «Sent» (S68d): the newest records at the connection, then after each change of the file.
  app.get('/api/task-cards/events', (context) =>
    streamEvents(context, (stream) =>
      dependencies.taskCards.subscribe({
        onTaskCards: queueTaskCards((records) =>
          stream.writeSSE({ event: TASK_CARDS_EVENT, data: JSON.stringify(records) }),
        ),
        onEnd: () => stream.abort(),
      }),
    ),
  );
  // The panel «Task cards» → «Preview» (S68d): the card of a typed task. The model can run: it costs money, so only a
  // POST of the page of this server starts it.
  app.post('/api/task-card/preview', originGuard, (context) =>
    respond(context, 'cannot make the card of the task', async () => {
      const body: unknown = await context.req.json().catch(() => undefined);
      const request = TaskCardPreviewRequestSchema.safeParse(body);
      if (!request.success) {
        return context.json({ error: `Give "task": a text of 1 to ${MAX_PREVIEW_TASK_LENGTH} characters.` }, 400);
      }
      return dependencies.previewTaskCard(request.data.task);
    }),
  );
  // The panel «Meter»: the report of the meter for a period. It reads all of the session logs, so only a POST of the
  // page of this server starts it.
  app.post('/api/meter', originGuard, (context) =>
    respond(context, 'cannot measure the work of the agents', async () => {
      const body: unknown = await context.req.json().catch(() => undefined);
      const request = MeterRequestSchema.safeParse(body ?? {});
      if (!request.success) return context.json({ error: 'Give "since", "until" and "compare" as dates.' }, 400);
      const { since, until, compare } = request.data;
      const period: AgentWorkPeriod = {
        ...(since === undefined ? {} : { since }),
        ...(until === undefined ? {} : { until }),
        ...(compare === undefined ? {} : { compare }),
      };
      return { report: await dependencies.measureAgentWork(period) };
    }),
  );
  // The «Viewed» button of the page: the review writes `.antatlas/map.json` into the repo.
  app.post('/api/features/review', originGuard, (context) =>
    respond(context, 'cannot mark the feature as reviewed', async () => {
      const body: unknown = await context.req.json().catch(() => undefined);
      const request = FeatureReviewRequestSchema.safeParse(body);
      if (!request.success) return context.json({ error: 'Give "commit", "entries" and "featureId".' }, 400);
      const result = await dependencies.reviewFeature(request.data);
      if (result.isReviewed) return { isReviewed: true };
      return context.json({ error: result.problem }, 409);
    }),
  );
  // The «Mark all as viewed» button of the page (S33): one write of `.antatlas/map.json`.
  app.post('/api/features/review-all', originGuard, (context) =>
    respond(context, 'cannot mark the features as reviewed', async () => {
      const body: unknown = await context.req.json().catch(() => undefined);
      const request = AllFeaturesReviewRequestSchema.safeParse(body);
      if (!request.success) return context.json({ error: 'Give "commit", "entries" and "featureIds".' }, 400);
      const result = await dependencies.reviewAllFeatures(request.data);
      if (result.isReviewed) return { isReviewed: true };
      return context.json({ error: result.problem }, 409);
    }),
  );
  // The «Show the changes» button of the panel (S50): git reads the changed lines, and the map does
  // not change. A commit goes to git: only a commit id passes, never an option such as `--output=x`.
  app.get('/api/features/changes', (context) =>
    respond(context, 'cannot read the changes of the feature', async () => {
      const request = readShownFeatureQuery(context);
      if (!request.success) return context.json({ error: SHOWN_FEATURE_QUERY_ERROR }, 400);
      const result = await dependencies.readFeatureChanges(request.data);
      if ('changes' in result) return result.changes;
      return context.json({ error: result.problem }, result.isMapChanged ? 409 : 404);
    }),
  );
  // The «Copy for the agent» button of the panel (S62d): the card in plain text, without a line end at the end. The
  // user pastes it into the prompt of the agent. Git reads the diff of the working tree: only a commit id passes.
  app.get('/api/features/card', (context) =>
    respond(context, 'cannot make the card of the feature', async () => {
      const request = readShownFeatureQuery(context);
      if (!request.success) return context.json({ error: SHOWN_FEATURE_QUERY_ERROR }, 400);
      const result = await dependencies.readFeatureCard(request.data);
      if ('text' in result) return context.body(result.text, 200, { 'content-type': 'text/plain; charset=utf-8' });
      return context.json({ error: result.problem }, result.isMapChanged ? 409 : 404);
    }),
  );
  if (dependencies.webFolder) {
    // The browser asks for the page again at each load: after an update of the tool, a reload gets the new page,
    // not an old page that cannot read the new answers of the server (fix of S53). The names of the built scripts
    // change with their code. The header goes on the answer after the static files give it.
    app.use('/*', async (context, next) => {
      await next();
      if (context.res.headers.get('content-type')?.startsWith('text/html')) {
        context.res.headers.set('Cache-Control', 'no-cache');
      }
    });
    app.use('/*', serveStatic({ root: dependencies.webFolder }));
  }
  return app;
}

/** Reads the query of a feature of the map that the page shows: `featureId`, `commit` and each `entries`. */
function readShownFeatureQuery(context: Context) {
  return FeatureChangesRequestSchema.safeParse({
    featureId: context.req.query('featureId'),
    commit: context.req.query('commit'),
    entries: context.req.queries('entries') ?? [],
  });
}

/**
 * A stream of server-sent events for one page. `subscribe` connects the page to a feed and gives the
 * function that disconnects it. The stream stays open until the page disconnects, or until the feed
 * ends it.
 */
function streamEvents(context: Context, subscribe: (stream: SSEStreamingApi) => () => void): Response {
  return streamSSE(context, async (stream) => {
    let unsubscribe = (): void => {};
    await new Promise<void>((resolve) => {
      // The page disconnects: the page closes, reloads, or loses the network.
      stream.onAbort(resolve);
      // A comment line: the page gets the headers at once, and its `open` event tells that it listens.
      void stream.write(': connected\n\n');
      unsubscribe = subscribe(stream);
    });
    unsubscribe();
  });
}

/**
 * The call runs one time at a time: a call during a run gets the promise of that run. The next
 * call after the end of the run starts a new run.
 */
function shareRunningCall<Result>(call: () => Promise<Result>): {
  run: () => Promise<Result>;
  isRunning: () => boolean;
} {
  let runningCall: Promise<Result> | undefined;
  return {
    run: () => {
      runningCall ??= call().finally(() => {
        runningCall = undefined;
      });
      return runningCall;
    },
    isRunning: () => runningCall !== undefined,
  };
}

/** Gives the value as JSON, or the message of the error with the status 500. */
async function respond(context: Context, problem: string, load: () => unknown): Promise<Response> {
  try {
    const value = await load();
    return value instanceof Response ? value : context.json(value);
  } catch (error) {
    // The page shows this message. The server log keeps the full error.
    console.error(`antatlas-viz: ${problem}:`, error);
    return context.json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
}
