// ◆ Make the card of the repo (S67a): what a coding agent must know about the repo at the start of a session. This
// file is the only entrance of the feature. It reads only the map: the entry point gives the date of the commit and
// the uncommitted files from git. Only the adapter on the hook of Claude Code imports `zod`.

export {
  type ClaudeCodeSessionStart,
  readClaudeCodeSessionStart,
  type SessionStartSource,
  writeSessionStartOutput,
} from './claude-code-session-hook.ts';
export {
  makeRepoCard,
  quoteShellWord,
  REPO_CARD_MARK,
  type RepoCardMap,
  type RepoCardRequest,
} from './make-repo-card.ts';
