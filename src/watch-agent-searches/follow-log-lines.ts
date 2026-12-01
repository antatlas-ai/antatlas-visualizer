import { closeSync, existsSync, openSync, readdirSync, readSync, statSync, watch } from 'node:fs';
import { join } from 'node:path';

// The new lines of the logs in a folder, live. The system tells each write to a file (`fs.watch`):
// the reader does no periodic work. A log of a session is a `.jsonl` file that the agent only
// appends to.

/** The extension of a log file. The other files of the folder do not count. */
const LOG_EXTENSION = '.jsonl';
const NEW_LINE = 0x0a;

/** A log file and the part of it that the reader has: the next byte, and the bytes of a partial line. */
interface LogFileState {
  offset: number;
  partialLine: Buffer;
}

export interface LogFollow {
  /** Stops the reader: no line comes after it. */
  close: () => void;
}

/**
 * Gives each new full line of each log file of the folder and of its subfolders. The lines that the
 * files have at the start are old: the reader skips them. A new file is read from its first byte. A
 * partial line waits for the rest of it. A folder that does not exist gives no line. A folder or a
 * subfolder that the reader cannot read is an error.
 */
export function followLogLines(folder: string, onLogLine: (line: string) => void): LogFollow {
  if (!existsSync(folder)) return { close: () => {} };
  const files = new Map<string, LogFileState>();
  let isClosed = false;

  /** The new full lines of the file. */
  const readNewLines = (file: string): string[] => {
    const { size } = statSync(file);
    const state = files.get(file) ?? { offset: 0, partialLine: Buffer.alloc(0) };
    files.set(file, state);
    // A smaller file is a new file with the same name.
    if (size < state.offset) Object.assign(state, { offset: 0, partialLine: Buffer.alloc(0) });
    if (size === state.offset) return [];
    const newBytes = readBytes(file, state.offset, size - state.offset);
    state.offset += newBytes.length;
    const bytes = Buffer.concat([state.partialLine, newBytes]);
    // A line ends only at a new line: the bytes of a character can come in two writes.
    const lastNewLine = bytes.lastIndexOf(NEW_LINE);
    state.partialLine = bytes.subarray(lastNewLine + 1);
    return bytes.subarray(0, Math.max(lastNewLine, 0)).toString('utf8').split('\n').filter(Boolean);
  };

  // `persistent: false`: the reader alone does not keep the process open.
  const watcher = watch(folder, { recursive: true, persistent: false }, (_event, name) => {
    if (isClosed || name === null || !name.endsWith(LOG_EXTENSION)) return;
    const file = join(folder, name);
    let lines: string[];
    try {
      lines = readNewLines(file);
    } catch {
      // The agent removed the log between the event and the read.
      files.delete(file);
      return;
    }
    for (const line of lines) if (!isClosed) onLogLine(line);
  });
  watcher.on('error', (error) => {
    console.error(`antatlas-viz: cannot watch the agent logs in ${folder}: ${error.message}`);
    watcher.close();
  });
  // After the start of the watch: a line that comes during the listing is in the size, or in an
  // event of the system after it.
  try {
    for (const name of readdirSync(folder, { recursive: true, encoding: 'utf8' })) {
      if (!name.endsWith(LOG_EXTENSION)) continue;
      const file = join(folder, name);
      const stats = statSync(file, { throwIfNoEntry: false });
      if (stats) files.set(file, { offset: stats.size, partialLine: Buffer.alloc(0) });
    }
  } catch (error) {
    // A subfolder that the reader cannot read stops the listing. The caller then gets no `close`:
    // stop the watch here.
    watcher.close();
    throw error;
  }
  return {
    close: () => {
      isClosed = true;
      watcher.close();
    },
  };
}

/** The bytes of the file from `offset`: fewer when the file is now shorter. */
function readBytes(file: string, offset: number, length: number): Buffer {
  const descriptor = openSync(file, 'r');
  try {
    const bytes = Buffer.alloc(length);
    return bytes.subarray(0, readSync(descriptor, bytes, 0, length, offset));
  } finally {
    closeSync(descriptor);
  }
}
