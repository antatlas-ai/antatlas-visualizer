import { readMap } from '../../shared/map-contract.ts';

export function serveCommand(): void {
  console.log(`serve ${readMap('{"name":"served"}').name}`);
}
