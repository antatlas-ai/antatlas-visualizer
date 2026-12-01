// The contract that the server and the page share.
export interface CodeMap {
  name: string;
}

export function readMap(text: string): CodeMap {
  return checkMap(JSON.parse(text));
}

function checkMap(value: { name?: unknown }): CodeMap {
  return { name: typeof value.name === 'string' ? value.name : 'unknown' };
}
