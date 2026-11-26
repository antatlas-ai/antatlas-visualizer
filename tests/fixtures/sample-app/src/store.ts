import { log } from './log.ts';

export interface Sink {
  write(items: number[]): void;
}

export class Store {
  private readonly name: string;
  private readonly items: number[] = [];
  private readonly sink: Sink;

  constructor(name: string) {
    this.name = name;
    this.sink = createSink();
  }

  save(items: number[]): void {
    this.items.push(...items);
    this.sink.write(this.items);
    log(`${this.name}: saved`);
  }

  size(): number {
    return this.items.length;
  }
}

function createSink(): Sink {
  return { write: (items) => log(`${items.length} items`) };
}
