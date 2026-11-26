export interface Config {
  name: string;
}

export function loadConfig(): Config {
  return { name: readName() };
}

function readName(): string {
  return JSON.parse('"sample"');
}
