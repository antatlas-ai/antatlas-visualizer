import type { Agent } from '../../../code-map-contract/agent-search-event-schema.ts';
import { describeSearchResult, type ShownSearch } from './find-search-lights.ts';

const AGENT_NAMES: Readonly<Record<Agent, string>> = { 'claude-code': 'Claude Code', codex: 'Codex' };

interface Props {
  /** The last search with a light. Absent: the line is not on the page. */
  search: ShownSearch | undefined;
}

// The line at the top of the map that tells the last search of an agent: the agent, the search,
// the number of the files with a match and the real time of the search (S31b). It is on the map,
// not in the header: the header keeps its height (S29a). On a narrow screen, only the search gets
// shorter: the result stays. A read tells only its files (S39b).
export function AgentSearchStatus({ search }: Props) {
  if (!search) return null;
  if (search.isRead) {
    return (
      <p className="agent-search-status agent-search-status--read">
        <span aria-hidden="true">📖</span>
        <span>{AGENT_NAMES[search.agent]}:</span>
        <span>reads</span>
        <code className="agent-search-status__summary">{search.summary}</code>
      </p>
    );
  }
  return (
    <p className="agent-search-status">
      <span aria-hidden="true">🔍</span>
      <span>{AGENT_NAMES[search.agent]}:</span>
      <code className="agent-search-status__summary">{search.summary}</code>
      <span>{describeSearchResult(search)}</span>
    </p>
  );
}
