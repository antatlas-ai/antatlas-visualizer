import { z } from 'zod';
import { findSearchCommands, isExpandedWord } from '../agent-tool-calls/find-search-commands.ts';

// The adapter on the hook `PostToolUse` of Claude Code after a search (S63a): the names that the agent searched for.
// The format of the input is not a contract of this feature: the schema checks it, and the tests use real inputs
// (`tests/support/claude-code-hook-payloads.ts`). The output of the hook is `writeClaudeCodeHookOutput` of the hook
// of the edits.

/** The names that one search call of Claude Code searched for. */
export interface ClaudeCodeSearch {
  /** The patterns of the searches that are plain identifiers, each name one time, in the order of the command. */
  names: string[];
}

/**
 * True when the absolute path is inside the repo. The entry point gives it: it knows the real path of the repo. The
 * adapter joins a relative path of a command to its folder with `/`: the check must resolve `..` and the links.
 */
export type RepoPathCheck = (absolutePath: string) => boolean;

/** A plain identifier of JavaScript and TypeScript: the name of a function, not a text or a regular expression. */
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/**
 * The fields of the input that the hook uses. A failed call has a text as `tool_response`: the schema refuses it.
 * The fields of `tool_response` are not used: the hook reads only the call.
 */
const SearchHookInputSchema = z.discriminatedUnion('tool_name', [
  z.object({
    hook_event_name: z.literal('PostToolUse'),
    tool_name: z.literal('Bash'),
    cwd: z.string().startsWith('/'),
    tool_input: z.object({ command: z.string() }),
    tool_response: z.object({}),
  }),
  z.object({
    hook_event_name: z.literal('PostToolUse'),
    tool_name: z.literal('Grep'),
    cwd: z.string().startsWith('/'),
    tool_input: z.object({ pattern: z.string(), path: z.string().min(1).optional() }),
    tool_response: z.object({}),
  }),
]);

/** A search: its pattern, the absolute folder where it runs, and the paths that it names. */
interface SearchPlace {
  pattern?: string | undefined;
  folder: string;
  paths: readonly string[];
}

/**
 * The searched names of the input of the hook `PostToolUse`. `Bash`: the searches of `findSearchCommands`, not the
 * reads; `Grep`: `tool_input.pattern` in `tool_input.path` or in `cwd`. A name is the pattern of a search that is a
 * plain identifier, and the folder and each path of the search are in the repo (`isInRepo`). `undefined`: no such
 * name, another event or tool, or a failed call. `git log`, `git diff`, a read, a text and a regular expression give
 * no name.
 */
export function readClaudeCodeSearch(payload: unknown, isInRepo: RepoPathCheck): ClaudeCodeSearch | undefined {
  const parsed = SearchHookInputSchema.safeParse(payload);
  if (!parsed.success) return undefined;
  const input = parsed.data;
  const searches: SearchPlace[] =
    input.tool_name === 'Bash'
      ? findSearchCommands(input.tool_input.command, input.cwd).filter((search) => search.isRead === undefined)
      : [
          {
            pattern: input.tool_input.pattern,
            folder: input.cwd,
            paths: input.tool_input.path ? [input.tool_input.path] : [],
          },
        ];
  const names = new Set<string>();
  for (const { pattern, folder, paths } of searches) {
    if (pattern === undefined || !IDENTIFIER.test(pattern)) continue;
    const places = [folder, ...paths.map((path) => joinPath(folder, path))];
    if (places.every((place) => place !== undefined && isInRepo(place))) names.add(pattern);
  }
  return names.size === 0 ? undefined : { names: [...names] };
}

/**
 * The absolute path of a path of a command: an absolute path stays, a relative path gets the folder before it.
 * `undefined`: the shell changes the path (`~/src`, `$folder`), and its value is not known.
 */
function joinPath(folder: string, path: string): string | undefined {
  if (isExpandedWord(path)) return undefined;
  return path.startsWith('/') ? path : `${folder}/${path}`;
}
