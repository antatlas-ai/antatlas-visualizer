import { CODE_CHANGE_EVENTS } from '../../../code-map-contract/code-change-events.ts';

export interface CodeChangeListeners {
  /** The connection opens: the first time, and again after the browser connects again (for example, after a restart of the server). */
  onConnect: () => void;
  /** A project file, the feature file, `HEAD` or a branch changed. */
  onCodeChange: () => void;
  /** The stored map changed. */
  onMapChange: () => void;
}

/**
 * Listens to `GET /api/map/events` of the server. The browser connects again by itself when the
 * connection breaks. Gives the function that stops the listening.
 */
export function listenToCodeChanges(listeners: CodeChangeListeners): () => void {
  const source = new EventSource('/api/map/events');
  source.addEventListener('open', listeners.onConnect);
  source.addEventListener(CODE_CHANGE_EVENTS.codeChange, listeners.onCodeChange);
  source.addEventListener(CODE_CHANGE_EVENTS.mapChange, listeners.onMapChange);
  return () => source.close();
}
