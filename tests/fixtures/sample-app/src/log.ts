const lines: string[] = [];

export function log(line: string): void {
  lines.push(line);
}

export function report(name: string, size: number): void {
  log(`${name}: ${size}`);
}
