import { basename, resolve } from 'node:path';
import { SEARCH_SUMMARY_LENGTH } from '../code-map-contract/agent-search-event-schema.ts';

// The search commands in the shell command of an agent: `cd src && rg -n "a|b" lib | head`, and the
// commands that read a file: `sed -n '1,20p' a.ts` (S39b). The
// reader knows the quotes, the escapes, the redirections and the here-documents of the shell. It
// does not run the command and does not expand a variable or a glob.

/** One search or one read of an agent: a program of a shell command, or a tool of the agent. */
export interface SearchCommand {
  /** The program or the tool: `grep`, `rg`, `git grep`, `find`, `Grep`, `Glob`, `cat`, `Read` and more. */
  program: string;
  /** The pattern of the search. Absent: the command has no pattern (`rg --files src`). */
  pattern?: string | undefined;
  /** The paths that the command names, as the command writes them. */
  paths: readonly string[];
  /** The absolute folder where the command runs: the folder of the agent, after each `cd`. */
  folder: string;
  /** The command only reads the files of `paths` (S39b). Absent: a search. */
  isRead?: true;
}

/** The options of a search program that tell where its pattern is. */
interface SearchOptions {
  /** The letters of the short options that take a value: the rest of the word, or the next word. */
  valueLetters: string;
  /** The names of the long options that take a value, also as the next word (`--glob '*.ts'`). */
  valueNames: readonly string[];
  /** The letter and the names of the options whose value is the pattern (`-e PATTERN`). */
  patternLetter?: string;
  patternNames?: readonly string[];
  /** The options after which no word is the pattern: each word is a path (`rg --files`, `grep -f FILE`). */
  noPatternLetters?: string;
  noPatternNames?: readonly string[];
  /** The program has no pattern: each word is a path (`cat FILE`). */
  hasNoPattern?: true;
}

const GREP_OPTIONS: SearchOptions = {
  valueLetters: 'fABCmdD',
  valueNames: [
    'file',
    'max-count',
    'after-context',
    'before-context',
    'include',
    'exclude',
    'exclude-dir',
    'exclude-from',
    'label',
    'directories',
    'devices',
    'binary-files',
  ],
  patternLetter: 'e',
  patternNames: ['regexp'],
  noPatternLetters: 'f',
  noPatternNames: ['file'],
};

const RIPGREP_OPTIONS: SearchOptions = {
  valueLetters: 'fABCmgtTMjErd',
  valueNames: [
    'file',
    'glob',
    'iglob',
    'type',
    'type-not',
    'type-add',
    'type-clear',
    'max-count',
    'max-depth',
    'max-columns',
    'max-filesize',
    'replace',
    'after-context',
    'before-context',
    'context',
    'threads',
    'encoding',
    'sort',
    'sortr',
    'ignore-file',
    'pre',
    'pre-glob',
    'colors',
    'color',
    'path-separator',
    'context-separator',
    'field-match-separator',
    'field-context-separator',
    'engine',
    'dfa-size-limit',
    'regex-size-limit',
  ],
  patternLetter: 'e',
  patternNames: ['regexp'],
  noPatternLetters: 'f',
  noPatternNames: ['file', 'files', 'type-list'],
};

const SILVER_SEARCHER_OPTIONS: SearchOptions = {
  valueLetters: 'ABCmG',
  valueNames: ['after', 'before', 'context', 'max-count', 'file-search-regex', 'ignore', 'ignore-dir', 'depth'],
  // `ag -g PATTERN` finds the files whose names match.
  patternLetter: 'g',
};

const ACK_OPTIONS: SearchOptions = {
  valueLetters: 'ABCm',
  valueNames: ['after-context', 'before-context', 'context', 'max-count', 'type', 'ignore-dir', 'ignore-file'],
  patternLetter: 'g',
  patternNames: ['match'],
};

const FD_OPTIONS: SearchOptions = {
  valueLetters: 'edEtxXjcS',
  valueNames: [
    'extension',
    'max-depth',
    'min-depth',
    'exact-depth',
    'exclude',
    'type',
    'exec',
    'exec-batch',
    'color',
    'size',
    'changed-within',
    'changed-before',
    'owner',
    'threads',
    'base-directory',
    'path-separator',
    'search-path',
    'ignore-file',
    'max-results',
    'format',
    'batch-size',
  ],
};

const GIT_GREP_OPTIONS: SearchOptions = {
  valueLetters: 'fABCm',
  valueNames: ['file', 'max-count', 'after-context', 'before-context', 'context', 'max-depth', 'threads'],
  patternLetter: 'e',
  patternNames: ['regexp'],
  noPatternLetters: 'f',
  noPatternNames: ['file'],
};

/** The search programs and the options of each. `find` has an order of its own. */
const SEARCH_PROGRAMS: Readonly<Record<string, SearchOptions>> = {
  grep: GREP_OPTIONS,
  egrep: GREP_OPTIONS,
  fgrep: GREP_OPTIONS,
  rg: RIPGREP_OPTIONS,
  ag: SILVER_SEARCHER_OPTIONS,
  ack: ACK_OPTIONS,
  fd: FD_OPTIONS,
  fdfind: FD_OPTIONS,
};

/** The programs that read the files that they name, and their options. */
const READ_PROGRAMS: Readonly<Record<string, SearchOptions>> = {
  cat: { valueLetters: '', valueNames: [], hasNoPattern: true },
  head: { valueLetters: 'nc', valueNames: ['lines', 'bytes'], hasNoPattern: true },
  tail: { valueLetters: 'ncbs', valueNames: ['lines', 'bytes', 'sleep-interval', 'pid'], hasNoPattern: true },
};

/** `sed` takes its script first, as a pattern. */
const SED_OPTIONS: SearchOptions = {
  valueLetters: 'f',
  valueNames: ['file', 'line-length'],
  patternLetter: 'e',
  patternNames: ['expression'],
  noPatternLetters: 'f',
  noPatternNames: ['file'],
};
/** Only `sed -n` reads lines of a file; with `-i`, it writes the file. */
const SED_QUIET_OPTION = /^(?:-[Ersuz]*n|--quiet$|--silent$)/;
const SED_WRITE_OPTION = /^(?:-[nErsuz]*[iI]|--in-place)/;

/**
 * The search programs that read the output of a pipe when the command names no path: `… | grep x`
 * filters a text, and searches no file.
 */
const PIPE_FILTER_PROGRAMS = new Set(['grep', 'egrep', 'fgrep', 'rg', 'ag', 'ack']);

/** The words before a program that do not change it: `env A=1 rg`, `time grep`, `xargs grep`. */
const COMMAND_PREFIXES = new Set(['command', 'time', 'env', 'nice', 'nohup', 'xargs']);
/** The options of `xargs` that take a value as the next word. */
const XARGS_VALUE_OPTIONS = new Set(['-I', '-n', '-P', '-L', '-d', '-E', '-s', '-a']);
/** A redirection of the output of a command into a file: `> b.ts`, `>>b.ts`, `&> log`; not `2> log` or `>&2`. */
const OUTPUT_FILE_REDIRECTION = /^(?:1|&)?>>?(?!&)/;
/** A redirection without its target: the next word is the target (`> out.txt`, `2>> log`). */
const REDIRECTION_WITHOUT_TARGET = /^(?:[0-9]*[<>]+|&>>?)$/;
/** A variable assignment before a program: `LC_ALL=C grep`. */
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;
/**
 * A word that the shell changes before the program gets it: a variable, a command or the home
 * folder (`$dir`, `` `pwd` ``, `~/src`). The reader does not know its value.
 */
const EXPANDED_WORD = /^~|[$`]/;

/** True when the shell changes the word before the program gets it: its value is not known. */
export function isExpandedWord(word: string): boolean {
  return EXPANDED_WORD.test(word);
}

/**
 * A here-document redirection, after the tokenizer removed the quotes: `<<EOF`, `<<-EOF`, `2<<EOF`.
 * The group is the end word; empty when the end word is the next word (`<< EOF`). A here-string
 * (`<<<`) is not one.
 */
const HERE_DOCUMENT = /^[0-9]*<<(?!<)-?(.*)$/s;

/** A word of the shell. A redirection is a word of its own: `2>&1`, `>`, `>/dev/null`. */
interface ShellWord {
  text: string;
  isRedirection: boolean;
}

/** A part of a shell command: a program with its words. */
interface ShellPart {
  words: ShellWord[];
  /** True when the part reads the output of the part before it (`|`). */
  isPipeInput: boolean;
  /** The brackets of the subshells between the part before it and this part, in their order: `)(`. */
  bracketsBefore: string;
}

/**
 * The search commands and the reads of a shell command, in their order. A `cd` changes the folder of the next
 * parts, but not after the end of its subshell `( … )`. `folder` is the absolute folder where the
 * agent runs the command.
 */
export function findSearchCommands(command: string, folder: string): SearchCommand[] {
  const searches: SearchCommand[] = [];
  /** `undefined`: the parts run in a folder that the reader does not know, and are not searches of it. */
  let currentFolder: string | undefined = folder;
  const outerFolders: (string | undefined)[] = [];
  for (const part of splitShellCommand(command)) {
    for (const bracket of part.bracketsBefore) {
      if (bracket === '(') outerFolders.push(currentFolder);
      // A `)` without its `(` (the end of a pattern of `case`) does not change the folder.
      else if (outerFolders.length > 0) currentFolder = outerFolders.pop();
    }
    const words = removeRedirections(part.words);
    const programIndex = findProgramIndex(words);
    const programWord = words[programIndex];
    if (programWord === undefined || currentFolder === undefined) continue;
    const program = basename(programWord);
    const args = words.slice(programIndex + 1);
    if (program === 'cd') {
      const target = args[0];
      const isKnownTarget = target !== undefined && target !== '-' && !isExpandedWord(target);
      currentFolder = isKnownTarget ? resolve(currentFolder, target) : undefined;
      continue;
    }
    const search = readSearchCommand(program, args, currentFolder) ?? readReadCommand(program, args, currentFolder);
    // `… | head` and `cat <<EOF` read a text, not a file. `cat a.ts > b.ts` writes a file (qa of S39b).
    const isWrite = part.words.some((word) => word.isRedirection && OUTPUT_FILE_REDIRECTION.test(word.text));
    if (search?.isRead && (search.paths.length === 0 || isWrite)) continue;
    const isXargsInput = words.slice(0, programIndex).includes('xargs');
    const isTextFilter = part.isPipeInput && !isXargsInput && PIPE_FILTER_PROGRAMS.has(program);
    if (search && !(isTextFilter && search.paths.length === 0)) searches.push(search);
  }
  return searches;
}

/** A short text of the searches: the program and the pattern, `SEARCH_SUMMARY_LENGTH` characters or fewer. */
export function summarizeSearch(commands: readonly SearchCommand[]): string {
  return cutSummary(
    commands
      .map((command) => [command.program, command.pattern ?? command.paths.join(' ')].filter(Boolean).join(' '))
      .join(' · ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

/** A short text of a read: its files, `SEARCH_SUMMARY_LENGTH` characters or fewer. */
export function summarizeRead(files: readonly string[]): string {
  return cutSummary(files.join(', '));
}

function cutSummary(text: string): string {
  return text.length <= SEARCH_SUMMARY_LENGTH ? text : `${text.slice(0, SEARCH_SUMMARY_LENGTH - 1)}…`;
}

/** The search of a program that runs in `folder`; `undefined` when the program is not a search. */
function readSearchCommand(program: string, args: readonly string[], folder: string): SearchCommand | undefined {
  if (program === 'find') return { program, ...readFindArguments(args), folder };
  if (program === 'git') return readGitGrepCommand(args, folder);
  const options = SEARCH_PROGRAMS[program];
  return options && { program, ...readPatternAndPaths(args, options), folder };
}

/** The read of a program that runs in `folder`; `undefined` when the program does not read the files that it names. */
function readReadCommand(program: string, args: readonly string[], folder: string): SearchCommand | undefined {
  if (program === 'sed') {
    const isRead =
      args.some((word) => SED_QUIET_OPTION.test(word)) && !args.some((word) => SED_WRITE_OPTION.test(word));
    return isRead ? { program, ...readPatternAndPaths(args, SED_OPTIONS), folder, isRead } : undefined;
  }
  const options = READ_PROGRAMS[program];
  return options && { program, ...readPatternAndPaths(args, options), folder, isRead: true };
}

/** `git [-C folder] [-c name=value] grep …`; `undefined` for another subcommand of git. */
function readGitGrepCommand(args: readonly string[], folder: string): SearchCommand | undefined {
  let gitFolder = folder;
  for (let index = 0; index < args.length; index++) {
    const word = args[index] as string;
    if (word === '-C') gitFolder = resolve(gitFolder, args[++index] ?? '.');
    else if (word === '-c') index++;
    else if (!word.startsWith('-')) {
      return word === 'grep'
        ? { program: 'git grep', ...readPatternAndPaths(args.slice(index + 1), GIT_GREP_OPTIONS), folder: gitFolder }
        : undefined;
    }
  }
  return undefined;
}

/** The pattern and the paths of a program that takes the pattern first, then the paths. */
function readPatternAndPaths(
  args: readonly string[],
  options: SearchOptions,
): { pattern?: string | undefined; paths: string[] } {
  const positionalWords: string[] = [];
  let pattern: string | undefined;
  let hasNoPositionalPattern = options.hasNoPattern === true;
  let isOptionEnd = false;
  for (let index = 0; index < args.length; index++) {
    const word = args[index] as string;
    if (isOptionEnd || word === '-' || !word.startsWith('-')) {
      positionalWords.push(word);
    } else if (word === '--') {
      isOptionEnd = true;
    } else if (word.startsWith('--')) {
      const [name = '', ...valueParts] = word.slice(2).split('=');
      const isPatternOption = options.patternNames?.includes(name) === true;
      const takesValue = isPatternOption || options.valueNames.includes(name);
      const value = valueParts.length > 0 ? valueParts.join('=') : takesValue ? args[++index] : undefined;
      if (isPatternOption) pattern ??= value;
      if (isPatternOption || options.noPatternNames?.includes(name)) hasNoPositionalPattern = true;
    } else {
      // A group of short options: `-rn`, `-A3`, `-e PATTERN`.
      for (let letterIndex = 1; letterIndex < word.length; letterIndex++) {
        const letter = word[letterIndex] as string;
        if (options.noPatternLetters?.includes(letter)) hasNoPositionalPattern = true;
        const isPatternOption = letter === options.patternLetter;
        if (!isPatternOption && !options.valueLetters.includes(letter)) continue;
        const value = letterIndex + 1 < word.length ? word.slice(letterIndex + 1) : args[++index];
        if (isPatternOption) {
          pattern ??= value;
          hasNoPositionalPattern = true;
        }
        break;
      }
    }
  }
  if (!hasNoPositionalPattern) pattern = positionalWords.shift();
  return { pattern, paths: positionalWords };
}

/** The tests of `find` that name the files: the first one is the pattern. */
const FIND_NAME_TESTS = new Set([
  '-name',
  '-iname',
  '-path',
  '-ipath',
  '-wholename',
  '-iwholename',
  '-regex',
  '-iregex',
]);

/** `find [-H|-L|-P] [path…] [expression]`: the paths come before the first word of the expression. */
function readFindArguments(args: readonly string[]): { pattern?: string | undefined; paths: string[] } {
  let index = 0;
  while (index < args.length && ['-H', '-L', '-P'].includes(args[index] as string)) index++;
  const paths: string[] = [];
  for (; index < args.length; index++) {
    const word = args[index] as string;
    if (word.startsWith('-') || word === '(' || word === '!' || word === ')') break;
    paths.push(word);
  }
  let pattern: string | undefined;
  for (; index < args.length && pattern === undefined; index++) {
    if (FIND_NAME_TESTS.has(args[index] as string)) pattern = args[index + 1];
  }
  return { pattern, paths };
}

/** The index of the program in the words: after the assignments and the prefixes (`env`, `xargs -0`). */
function findProgramIndex(words: readonly string[]): number {
  let index = 0;
  while (index < words.length) {
    const word = words[index] as string;
    if (ASSIGNMENT.test(word)) {
      index++;
    } else if (COMMAND_PREFIXES.has(word)) {
      index++;
      // The options of the prefix: `xargs -0 -n 1 grep`, `env -i`.
      while (index < words.length && (words[index] as string).startsWith('-')) {
        if (XARGS_VALUE_OPTIONS.has(words[index] as string)) index++;
        index++;
      }
    } else {
      return index;
    }
  }
  return index;
}

/** The words without the redirections and their targets. */
function removeRedirections(words: readonly ShellWord[]): string[] {
  const kept: string[] = [];
  for (let index = 0; index < words.length; index++) {
    const word = words[index] as ShellWord;
    if (!word.isRedirection) kept.push(word.text);
    else if (REDIRECTION_WITHOUT_TARGET.test(word.text)) index++;
  }
  return kept;
}

/**
 * The index of the last character of the here-documents that start after the new line at
 * `newLineIndex`. Each here-document ends at a line with its end word.
 */
function skipHereDocuments(command: string, newLineIndex: number, endWords: readonly string[]): number {
  let lineStart = newLineIndex + 1;
  for (const endWord of endWords) {
    while (lineStart < command.length) {
      const newLine = command.indexOf('\n', lineStart);
      const lineEnd = newLine === -1 ? command.length : newLine;
      const line = command.slice(lineStart, lineEnd);
      lineStart = lineEnd + 1;
      if (line.trim() === endWord) break;
    }
  }
  return lineStart - 1;
}

/**
 * The parts of a shell command, each as its words. A part ends at `&&`, `||`, `;`, `|`, `&`, a new
 * line or a bracket, but not inside the quotes or after an escape. A comment ends at the new line.
 * The lines of a here-document are text, not commands: only a `<<` outside the quotes starts one.
 */
function splitShellCommand(command: string): ShellPart[] {
  const parts: ShellPart[] = [];
  let words: ShellWord[] = [];
  let isPipeInput = false;
  let bracketsBefore = '';
  let text = '';
  let hasWord = false;
  let isRedirection = false;
  let quote: "'" | '"' | undefined;
  /** The end words of the here-documents of the current line. */
  const hereDocumentEndWords: string[] = [];
  let isHereDocumentEndWordNext = false;
  const endWord = (): void => {
    if (hasWord) {
      if (isHereDocumentEndWordNext) hereDocumentEndWords.push(text);
      const hereDocument = isRedirection ? HERE_DOCUMENT.exec(text) : null;
      isHereDocumentEndWordNext = hereDocument?.[1] === '';
      if (hereDocument?.[1]) hereDocumentEndWords.push(hereDocument[1]);
      words.push({ text, isRedirection });
    }
    text = '';
    hasWord = false;
    isRedirection = false;
  };
  /** Ends the part. `isNextPipeInput`: the separator is a pipe. An empty part (`|&`, `| (`) keeps the pipe. */
  const endPart = (isNextPipeInput: boolean): void => {
    endWord();
    if (words.length > 0) {
      parts.push({ words, isPipeInput, bracketsBefore });
      bracketsBefore = '';
    }
    isPipeInput = words.length > 0 ? isNextPipeInput : isPipeInput || isNextPipeInput;
    words = [];
  };
  const startRedirection = (operator: string): void => {
    // `2>`: the number before the operator is a part of the redirection.
    if (hasWord && !/^[0-9]+$/.test(text)) endWord();
    text += operator;
    hasWord = true;
    isRedirection = true;
  };
  for (let index = 0; index < command.length; index++) {
    const character = command[index] as string;
    const next = command[index + 1];
    if (quote === "'") {
      if (character === "'") quote = undefined;
      else text += character;
    } else if (quote === '"') {
      if (character === '"') quote = undefined;
      else if (character === '\\' && next !== undefined && '"\\$`'.includes(next)) text += command[++index];
      else text += character;
    } else if (character === '\\') {
      // An escaped character is a part of the word. A backslash at the end of a line joins the lines.
      if (next !== undefined && next !== '\n') {
        text += next;
        hasWord = true;
      }
      index++;
    } else if (character === "'" || character === '"') {
      quote = character;
      hasWord = true;
    } else if (character === '#' && !hasWord) {
      while (index + 1 < command.length && command[index + 1] !== '\n') index++;
    } else if (character === ' ' || character === '\t') {
      endWord();
    } else if (character === '>' || character === '<') {
      let operator = character;
      while (command[index + 1] === '>' || command[index + 1] === '<' || command[index + 1] === '&') {
        operator += command[++index];
      }
      startRedirection(operator);
    } else if (character === '&' && next === '>') {
      index++;
      let operator = '&>';
      if (command[index + 1] === '>') operator += command[++index];
      endWord();
      startRedirection(operator);
    } else if (character === '\n') {
      endPart(false);
      index = skipHereDocuments(command, index, hereDocumentEndWords.splice(0));
    } else if (character === '(' || character === ')') {
      endPart(false);
      bracketsBefore += character;
    } else if ('&|;'.includes(character)) {
      const isDoubleSeparator = (character === '&' || character === '|') && next === character;
      endPart(character === '|' && !isDoubleSeparator);
      if (isDoubleSeparator) index++;
    } else {
      text += character;
      hasWord = true;
    }
  }
  endPart(false);
  return parts;
}
